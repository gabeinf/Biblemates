-- "Today in your circle": one read of what members did in the last 14 days, and the one way a private verse note reaches the
-- circle. verse_notes stays private; circle_feed never reads it, nor highlights, reading time, missed days or who rests.

-- A note the writer chose to share: a copy, so editing the note later changes nothing here. The verse text is in the app.
create table if not exists public.circle_notes (
  id uuid primary key,
  circle_id uuid not null references public.circles on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  book_id text not null,
  chapter int not null,
  verses int[] not null check (cardinality(verses) between 1 and 200),
  body text not null check (char_length(body) between 1 and 280),
  created_at timestamptz not null default now()
);
create index if not exists circle_notes_recent on public.circle_notes (circle_id, created_at desc);
create table if not exists public.circle_note_reports (
  user_id uuid not null references auth.users on delete cascade,
  note_id uuid not null references public.circle_notes on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, note_id)
);
-- Read and written only through the functions below.
alter table public.circle_notes enable row level security;
alter table public.circle_note_reports enable row level security;
revoke all on public.circle_notes, public.circle_note_reports from anon, authenticated;

alter table public.activity drop constraint if exists activity_kind_check;
alter table public.activity add constraint activity_kind_check check (kind in (
  'joined', 'completed_reading', 'shared_reflection', 'prayer_request', 'encouraged', 'milestone', 'nudge', 'plan_completed',
  'shared_note', 'lit_day', 'repaired'
));

-- ---------------------------------------------------------------- the streak's two pieces of news
create or replace function public.circle_day_lit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  d date;
  who uuid;
begin
  select max(day) into d from streak_days where gid = new.gid and state = 'complete';
  if d is null or d < current_date - 2
    or exists (select 1 from activity where circle_id = new.circle_id and kind = 'lit_day' and meta ->> 'day' = d::text) then
    return null;
  end if;
  select s.user_id into who from studied_days s join circle_members m on m.user_id = s.user_id
   where m.circle_id = new.circle_id and s.day = d order by s.at desc, s.user_id limit 1;
  if who is not null then
    -- the row is readable by the circle: noon, never the clock time somebody studied
    insert into activity (circle_id, actor_id, kind, meta, created_at)
    values (new.circle_id, who, 'lit_day', jsonb_build_object('day', d, 'n', new.n), (d + time '12:00') at time zone 'UTC');
  end if;
  return null;
end $$;
drop trigger if exists circle_day_lit on public.streaks;
create trigger circle_day_lit after update on public.streaks
  for each row when (new.circle_id is not null and new.n > old.n) execute function public.circle_day_lit();

create or replace function public.circle_day_repaired() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into activity (circle_id, actor_id, kind)
  select circle_id, new.by_user, 'repaired' from streaks where gid = new.gid and circle_id is not null;
  return null;
end $$;
drop trigger if exists circle_day_repaired on public.streak_days;
create trigger circle_day_repaired after update on public.streak_days
  for each row when (old.state <> 'repaired' and new.state = 'repaired' and new.by_user is not null)
  execute function public.circle_day_repaired();

-- ---------------------------------------------------------------- sharing a note
-- p_id comes from the client, so a retry shares nothing twice. Errors: 'not allowed', 'bad post', 'too many posts'.
-- Only a person's first shared note of their day is pushed ('quiet' on the rest); the activity rows outlive a deleted note.
create or replace function public.share_circle_note(p_id uuid, p_book text, p_chapter int, p_verses int[], p_body text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  cid uuid := public.my_circle_id();
  txt text := regexp_replace(coalesce(p_body, ''), '^\s+|\s+$', '', 'g');
  quiet boolean;
begin
  if uid is null or cid is null then raise exception 'not allowed'; end if;
  if p_id is null or char_length(txt) not between 1 and 280
    or coalesce(cardinality(p_verses), 0) not between 1 and 200
    or exists (select 1 from unnest(p_verses) v where v is null or v not between 1 and 176)
    or not exists (select 1 from bible_books where book_id = p_book and p_chapter between 1 and chapters) then
    raise exception 'bad post';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('circle_note:' || uid, 0));
  if exists (select 1 from circle_notes where id = p_id) then return jsonb_build_object('shared', false); end if;
  if (select count(*) from activity where actor_id = uid and kind = 'shared_note' and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'too many posts';
  end if;
  quiet := exists (select 1 from activity where actor_id = uid and kind = 'shared_note'
                    and season_day(uid, created_at) = season_day(uid, now()));
  insert into circle_notes (id, circle_id, user_id, book_id, chapter, verses, body)
  values (p_id, cid, uid, p_book, p_chapter, p_verses, txt);
  insert into activity (circle_id, actor_id, kind, subject_id, meta)
  values (cid, uid, 'shared_note', p_id, jsonb_build_object('quiet', quiet));
  return jsonb_build_object('shared', true);
end $$;

create or replace function public.delete_circle_note(p_note uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r circle_notes;
begin
  if uid is null then raise exception 'not allowed'; end if;
  select * into r from circle_notes where id = p_note;
  if r.id is null then return jsonb_build_object('deleted', false); end if;
  if r.user_id <> uid or not public.is_circle_member(r.circle_id) then raise exception 'not allowed'; end if;
  delete from circle_notes where id = r.id;
  return jsonb_build_object('deleted', true);
end $$;

create or replace function public.report_circle_note(p_note uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r circle_notes;
begin
  if uid is null then raise exception 'not allowed'; end if;
  select * into r from circle_notes where id = p_note;
  if r.id is null or r.user_id = uid or not public.is_circle_member(r.circle_id) then raise exception 'not allowed'; end if;
  insert into circle_note_reports (user_id, note_id) values (uid, r.id) on conflict do nothing;
  return jsonb_build_object('reported', true);
end $$;

-- ---------------------------------------------------------------- the news
-- The last 14 days of my circle, newest first. Only people in it now, and only what they did since they came. Studying
-- ('studied', 'lit', and 'plan', which is finished by reading) is told by its day alone: when somebody studied is theirs.
create or replace function public.circle_feed() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  cid uuid := public.my_circle_id();
  oldest timestamptz := now() - interval '14 days';
begin
  if uid is null or cid is null then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'alone', (select count(*) < 2 from circle_members where circle_id = cid),
    'items', coalesce((
      with who as (
        select m.user_id, p.display_name as name, greatest(m.joined_at, oldest) as since
          from circle_members m left join profiles p on p.id = m.user_id where m.circle_id = cid
      ), news as (
        select 'studied' as kind, w.user_id, w.name, null::timestamptz as at, s.day, null::jsonb as extra
          from studied_days s join who w on w.user_id = s.user_id and s.at >= w.since
        union all
        select case a.kind when 'prayer_request' then case when a.meta ->> 'post' = 'praise' then 'praise' else 'prayer' end
                           when 'lit_day' then 'lit' when 'plan_completed' then 'plan' else a.kind end,
               w.user_id, w.name, case when a.kind not in ('lit_day', 'plan_completed') then a.created_at end,
               case a.kind when 'lit_day' then (a.meta ->> 'day')::date when 'plan_completed' then season_day(w.user_id, a.created_at)
                           else (a.created_at at time zone 'UTC')::date end,
               case when a.kind = 'lit_day' then jsonb_build_object('n', a.meta -> 'n') end
          from activity a join who w on w.user_id = a.actor_id
           and case when a.kind = 'lit_day' then (a.meta ->> 'day')::date >= season_day(w.user_id, w.since)
                    else a.created_at >= w.since end
         where a.circle_id = cid and a.kind in ('joined', 'plan_completed', 'prayer_request', 'lit_day', 'repaired')
           -- a post that was deleted, or that I reported, is no news
           and (a.kind <> 'prayer_request' or exists (
             select 1 from prayer_requests r where r.id = a.subject_id and r.circle_id = cid
                and not exists (select 1 from prayer_reports x where x.request_id = r.id and x.user_id = uid)))
        union all
        select 'note', w.user_id, w.name, n.created_at, (n.created_at at time zone 'UTC')::date,
               jsonb_build_object('noteId', n.id, 'book', n.book_id, 'chapter', n.chapter, 'verses', to_jsonb(n.verses), 'body', n.body)
          from circle_notes n join who w on w.user_id = n.user_id and n.created_at >= oldest
         where n.circle_id = cid
           and not exists (select 1 from circle_note_reports x where x.note_id = n.id and x.user_id = uid)
      )
      select jsonb_agg(jsonb_build_object('kind', kind, 'userId', user_id, 'name', name)
                       || case when at is null then jsonb_build_object('day', day) else jsonb_build_object('at', at) end
                       || coalesce(extra, '{}'::jsonb) order by day desc, at desc nulls last, user_id, kind)
        from (select * from news order by day desc, at desc nulls last limit 300) t
    ), '[]'::jsonb));
end $$;

revoke all on function public.circle_day_lit() from public, anon, authenticated;
revoke all on function public.circle_day_repaired() from public, anon, authenticated;
revoke all on function public.share_circle_note(uuid, text, int, int[], text) from public, anon;
revoke all on function public.delete_circle_note(uuid) from public, anon;
revoke all on function public.report_circle_note(uuid) from public, anon;
revoke all on function public.circle_feed() from public, anon;
grant execute on function public.share_circle_note(uuid, text, int, int[], text) to authenticated;
grant execute on function public.delete_circle_note(uuid) to authenticated;
grant execute on function public.report_circle_note(uuid) to authenticated;
grant execute on function public.circle_feed() to authenticated;
