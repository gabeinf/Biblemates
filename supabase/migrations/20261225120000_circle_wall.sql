-- Circle prayer wall and praise board: post, delete your own, mark answered, report (which hides it for you), list.
-- A praise stays what it was: a prayer_requests row with answered_at set, so circle_tonight and cheer_praise (and older
-- app versions) keep working. `kind` only records what the author chose. Older apps may still insert directly.

alter table public.prayer_requests add column if not exists kind text not null default 'prayer';
alter table public.prayer_requests drop constraint if exists prayer_requests_kind_check;
alter table public.prayer_requests add constraint prayer_requests_kind_check check (kind in ('prayer', 'praise'));

-- One row per reporter and post. Written only by report_circle_post; the team reads it with the service role.
create table if not exists public.prayer_reports (
  user_id uuid not null references auth.users on delete cascade,
  request_id uuid not null references public.prayer_requests on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, request_id)
);
alter table public.prayer_reports enable row level security;
drop policy if exists prayer_reports_read_own on public.prayer_reports;
create policy prayer_reports_read_own on public.prayer_reports for select using (user_id = auth.uid());

-- A post you reported is hidden from your direct reads too.
drop policy if exists bm_prayer_read on public.prayer_requests;
create policy bm_prayer_read on public.prayer_requests for select using (
  public.is_circle_member(circle_id)
  and not exists (select 1 from public.prayer_reports rp where rp.request_id = prayer_requests.id and rp.user_id = auth.uid())
);

-- An author cannot move a post into a circle they are not in (the wall shows posts in full).
drop policy if exists bm_prayer_update on public.prayer_requests;
create policy bm_prayer_update on public.prayer_requests for update using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_circle_member(circle_id));

-- At most 10 posts a day (rolling 24 hours) per person, whichever way they are written. It counts the activity rows,
-- which outlive a deleted post, so posting and deleting cannot push the circle without end.
create or replace function public.limit_prayer_posts() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or new.user_id <> auth.uid() then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('prayer_post:' || new.user_id, 0));
  if (select count(*) from activity
       where actor_id = new.user_id and kind = 'prayer_request' and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'too many posts';
  end if;
  return new;
end $$;
drop trigger if exists trg_limit_prayer_posts on public.prayer_requests;
create trigger trg_limit_prayer_posts before insert on public.prayer_requests
  for each row execute function public.limit_prayer_posts();

-- Same activity row (and so the same push) as before; a praise is marked so the push can say so.
create or replace function public.on_prayer_request() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into activity (circle_id, actor_id, kind, subject_id, meta)
  values (new.circle_id, new.user_id, 'prayer_request', new.id,
          case when new.kind = 'praise' then '{"post":"praise"}'::jsonb else '{}'::jsonb end);
  return new;
end $$;

-- p_id comes from the client, so a retry of the same post inserts nothing. Errors: 'not allowed', 'bad post',
-- 'too many posts'.
create or replace function public.post_circle_prayer(p_id uuid, p_kind text, p_body text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  cid uuid := public.my_circle_id();
  txt text := regexp_replace(coalesce(p_body, ''), '^\s+|\s+$', '', 'g');
begin
  if uid is null or cid is null then raise exception 'not allowed'; end if;
  if p_id is null or p_kind is null or p_kind not in ('prayer', 'praise') or char_length(txt) not between 1 and 280 then
    raise exception 'bad post';
  end if;
  if exists (select 1 from prayer_requests where id = p_id and user_id = uid) then
    return jsonb_build_object('inserted', false);
  end if;
  insert into prayer_requests (id, circle_id, user_id, body, kind, answered_at)
  values (p_id, cid, uid, txt, p_kind, case when p_kind = 'praise' then now() end);
  return jsonb_build_object('inserted', true);
end $$;

create or replace function public.delete_circle_post(p_post uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r prayer_requests;
begin
  if uid is null then raise exception 'not allowed'; end if;
  select * into r from prayer_requests where id = p_post;
  if r.id is null then return jsonb_build_object('deleted', false); end if;
  if r.user_id <> uid or not public.is_circle_member(r.circle_id) then raise exception 'not allowed'; end if;
  delete from prayer_requests where id = r.id;
  return jsonb_build_object('deleted', true);
end $$;

create or replace function public.answer_circle_post(p_post uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r prayer_requests;
begin
  if uid is null then raise exception 'not allowed'; end if;
  select * into r from prayer_requests where id = p_post;
  if r.id is null or r.user_id <> uid or not public.is_circle_member(r.circle_id) then raise exception 'not allowed'; end if;
  update prayer_requests set answered_at = now() where id = r.id and answered_at is null;
  return jsonb_build_object('answered', true);
end $$;

create or replace function public.report_circle_post(p_post uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r prayer_requests;
begin
  if uid is null then raise exception 'not allowed'; end if;
  select * into r from prayer_requests where id = p_post;
  if r.id is null or r.user_id = uid or not public.is_circle_member(r.circle_id) then raise exception 'not allowed'; end if;
  insert into prayer_reports (user_id, request_id) values (uid, r.id) on conflict do nothing;
  return jsonb_build_object('reported', true);
end $$;

-- Requests and praises of the last 14 days in my circle, newest first, without the ones I reported. `count` and `done`
-- are prayers for a request and cheers for a praise.
create or replace function public.circle_wall() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  cid uuid := public.my_circle_id();
begin
  if uid is null or cid is null then raise exception 'not allowed'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'board', b.board, 'body', r.body, 'userId', r.user_id, 'authorName', p.display_name,
      'count', (select count(*) from encouragements e where e.prayer_request_id = r.id and e.kind = b.reaction),
      'userIds', coalesce((select jsonb_agg(e.from_user order by e.created_at) from encouragements e
                           where e.prayer_request_id = r.id and e.kind = b.reaction), '[]'::jsonb),
      'done', exists (select 1 from encouragements e where e.prayer_request_id = r.id and e.kind = b.reaction and e.from_user = uid)
    ) order by coalesce(r.answered_at, r.created_at) desc, r.id)
    from prayer_requests r
    cross join lateral (select case when r.answered_at is null then 'prayer' else 'praise' end as board,
                               case when r.answered_at is null then 'praying' else 'heart' end as reaction) b
    left join profiles p on p.id = r.user_id
    where r.circle_id = cid and coalesce(r.answered_at, r.created_at) > now() - interval '14 days'
      and not exists (select 1 from prayer_reports rp where rp.request_id = r.id and rp.user_id = uid)
  ), '[]'::jsonb);
end $$;

-- As in ..._notifications_nudges.sql, but a post you reported is left out.
create or replace function public.circle_tonight(p_day date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  uid uuid := public.circle_caller(p_day);
  cid uuid := public.my_circle_id();
  run int := 0;
  d date;
  today_lit boolean;
begin
  if cid is null then raise exception 'not allowed'; end if;
  select exists (select 1 from circle_fire_lights where circle_id = cid and day = p_day) into today_lit;
  d := case when today_lit then p_day else p_day - 1 end;
  while exists (select 1 from circle_fire_lights where circle_id = cid and day = d) loop
    run := run + 1; d := d - 1;
  end loop;
  return jsonb_build_object(
    'circleId', cid,
    'memberCount', (select count(*) from circle_members where circle_id = cid),
    'streak', case when today_lit then run else run + 1 end,
    'members', coalesce((
      select jsonb_agg(m order by m.ord) from (
        select cm.user_id as "userId", p.display_name as "displayName", cm.joined_at as "joinedAt",
               (l.user_id is not null) as lit, l.lit_at as "litAt",
               exists (select 1 from circle_bleats b where b.from_user = uid and b.to_user = cm.user_id and b.day = p_day) as nudged,
               row_number() over (order by (cm.user_id <> uid), cm.joined_at, cm.user_id) as ord
        from circle_members cm
        left join profiles p on p.id = cm.user_id
        left join circle_fire_lights l on l.user_id = cm.user_id and l.day = p_day
        where cm.circle_id = cid
        order by ord limit 6
      ) m), '[]'::jsonb),
    'prayer', (
      select jsonb_build_object('id', r.id, 'body', r.body, 'userId', r.user_id, 'authorName', p.display_name,
        'prayedCount', (select count(*) from encouragements e where e.prayer_request_id = r.id and e.kind = 'praying'),
        'prayerUserIds', coalesce((select jsonb_agg(e.from_user order by e.created_at) from encouragements e
                                   where e.prayer_request_id = r.id and e.kind = 'praying'), '[]'::jsonb),
        'newCount', (select count(*) from prayer_requests r2
                     where r2.circle_id = cid and r2.user_id <> uid and r2.answered_at is null
                       and not exists (select 1 from prayer_reports rp where rp.request_id = r2.id and rp.user_id = uid)
                       and not exists (
                       select 1 from encouragements e2 where e2.prayer_request_id = r2.id and e2.from_user = uid and e2.kind = 'praying')))
      from prayer_requests r left join profiles p on p.id = r.user_id
      where r.circle_id = cid and r.user_id <> uid and r.answered_at is null
        and not exists (select 1 from prayer_reports rp where rp.request_id = r.id and rp.user_id = uid)
        and not exists (
        select 1 from encouragements e where e.prayer_request_id = r.id and e.from_user = uid and e.kind = 'praying')
      order by r.created_at desc limit 1),
    'praise', (
      select jsonb_build_object('id', r.id, 'body', r.body, 'userId', r.user_id, 'authorName', p.display_name,
        'cheerCount', (select count(*) from encouragements e where e.prayer_request_id = r.id and e.kind = 'heart'),
        'cheered', exists (select 1 from encouragements e where e.prayer_request_id = r.id and e.kind = 'heart' and e.from_user = uid))
      from prayer_requests r left join profiles p on p.id = r.user_id
      where r.circle_id = cid and r.user_id <> uid and r.answered_at is not null
        and not exists (select 1 from prayer_reports rp where rp.request_id = r.id and rp.user_id = uid)
      order by r.answered_at desc limit 1)
  );
end $$;

revoke all on function public.limit_prayer_posts() from public, anon, authenticated;
revoke all on function public.post_circle_prayer(uuid, text, text) from public, anon;
revoke all on function public.delete_circle_post(uuid) from public, anon;
revoke all on function public.answer_circle_post(uuid) from public, anon;
revoke all on function public.report_circle_post(uuid) from public, anon;
revoke all on function public.circle_wall() from public, anon;
grant execute on function public.post_circle_prayer(uuid, text, text) to authenticated;
grant execute on function public.delete_circle_post(uuid) to authenticated;
grant execute on function public.answer_circle_post(uuid) to authenticated;
grant execute on function public.report_circle_post(uuid) to authenticated;
grant execute on function public.circle_wall() to authenticated;
