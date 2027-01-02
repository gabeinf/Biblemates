-- Notifications that arrive.
--   * A friend's first light of their day, and the whole circle being in, are told to the circle ('lit', 'all_in').
--   * A prayer carries what was asked for, from a fixed list, and is told once per friend, person and day.
--   * A phone that changes hands takes its push token along.
--   * push_log keeps what became of every push (docs/push-check.md).
-- What builds from before this call keeps its name, its arguments and the shape of its answer.

alter table public.activity drop constraint if exists activity_kind_check;
alter table public.activity add constraint activity_kind_check check (kind in (
  'joined', 'completed_reading', 'shared_reflection', 'prayer_request', 'encouraged', 'milestone', 'nudge', 'plan_completed',
  'shared_note', 'lit_day', 'repaired', 'lit', 'all_in'
));

-- ---------------------------------------------------------------- what became of a push
-- Written by the edge functions only. `error` is Expo's reason, never the token. Kept for 14 days (functions/daily-reminder).
create table if not exists public.push_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  activity_id uuid,
  kind text not null,
  token text not null,
  ticket text,
  error text,
  created_at timestamptz not null default now(),
  -- when Expo's receipt was read: with no error by then, Apple or Google took the push
  checked_at timestamptz
);
create index if not exists push_log_waiting on public.push_log (created_at) where checked_at is null;
alter table public.push_log enable row level security;
revoke all on public.push_log from anon, authenticated;
grant select, insert, update, delete on public.push_log to service_role;

-- A token belongs to a phone. The row of whoever used the phone before (signed out offline) could not be changed by the next
-- player, so their token was refused and nothing reached them. It goes first, for older builds too.
create or replace function public.push_token_moves() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from push_tokens where token = new.token and user_id <> new.user_id;
  return new;
end $$;
revoke all on function public.push_token_moves() from public, anon, authenticated;
drop trigger if exists push_token_moves on public.push_tokens;
create trigger push_token_moves before insert on public.push_tokens for each row execute function public.push_token_moves();

-- ---------------------------------------------------------------- a flame is lit
-- Told once per person and day, since streak_on_record() comes here only for a new day, and not for a day before yesterday (finished
-- offline, sent late). Whoever completes the circle is told as "everyone is in" and not as one more flame.
-- shortcut: three flames a day for each circle and not one push for several; gather them when circles grow past six.
create or replace function public.tell_lit(p_user uuid, p_circle uuid, p_day date) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  news text;
begin
  if p_day < season_day(p_user, pasture_now()) - 1 then return; end if;
  -- everyone but those who rest; somebody who joined that day is waited for here
  if (select count(*) filter (where studied) >= 2 and not bool_or(not studied and (counted or since >= p_day)) from streak_day(p_circle, p_day))
     and not exists (select 1 from activity where circle_id = p_circle and kind = 'all_in' and meta ->> 'day' = p_day::text) then
    news := 'all_in';
  elsif (select count(*) from activity where circle_id = p_circle and kind = 'lit' and meta ->> 'day' = p_day::text) < 3 then
    news := 'lit';
  else
    return;
  end if;
  -- noon, as for 'lit_day': the circle can read the row, and when somebody studied is theirs
  insert into activity (circle_id, actor_id, kind, meta, created_at)
  values (p_circle, p_user, news, jsonb_build_object('day', p_day), (p_day + time '12:00') at time zone 'UTC');
end $$;
revoke all on function public.tell_lit(uuid, uuid, date) from public, anon, authenticated;

-- As in 20261225160000_shared_streak.sql, and it tells the circle.
create or replace function public.streak_on_record() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r jsonb := to_jsonb(new);
  d date := coalesce((r ->> 'day')::date, split_part(r ->> 'ref', ':', 2)::date,
    season_day(new.user_id, coalesce((r ->> 'completed_at')::timestamptz, pasture_now())));
  g uuid := streak_group(new.user_id);
begin
  insert into studied_days (user_id, day, at) values (new.user_id, d, pasture_now()) on conflict do nothing;
  if not found then return null; end if;
  if g <> new.user_id then
    insert into circle_fire_lights (user_id, circle_id, day) values (new.user_id, g, d) on conflict do nothing;
  end if;
  perform streak_of(new.user_id); -- locks the streak: of two who finish at once the second sees the first
  if g <> new.user_id then perform tell_lit(new.user_id, g, d); end if;
  return null;
end $$;

-- As in 20261112000000_v1_core.sql, but `quiet` when the same act lit the flame.
create or replace function public.on_day_completed() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cs record;
  members int;
  finished int;
begin
  select c.circle_id, c.study_id, s.total_days, s.title, d.title as day_title
    into cs
    from circle_studies c
    join studies s on s.id = c.study_id
    left join study_days d on d.study_id = c.study_id and d.day_number = new.day_number
   where c.id = new.circle_study_id;

  insert into activity (circle_id, actor_id, kind, subject_id, meta)
  values (cs.circle_id, new.user_id, 'completed_reading', new.circle_study_id,
          jsonb_build_object('day_number', new.day_number, 'day_title', cs.day_title,
            -- the same act has just lit their flame, and that is pushed
            'quiet', exists (select 1 from studied_days where user_id = new.user_id and at > pasture_now() - interval '10 minutes')));

  -- Group milestone: everyone in the circle has finished the final day.
  if new.day_number = cs.total_days then
    select count(*) into members from circle_members where circle_id = cs.circle_id;
    select count(*) into finished from day_completions
      where circle_study_id = new.circle_study_id and day_number = cs.total_days;
    if finished >= members then
      update circle_studies set status = 'completed' where id = new.circle_study_id;
      insert into activity (circle_id, actor_id, kind, subject_id, meta)
      values (cs.circle_id, new.user_id, 'milestone', new.circle_study_id,
              jsonb_build_object('type', 'study_completed', 'study_title', cs.title));
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- a prayer with a tag
alter table public.encouragements add column if not exists tag text
  check (tag in ('healing', 'strength', 'wisdom', 'guidance', 'peace', 'joy'));
-- The day the prayer was for, on the phone of whoever prayed. Null: the day it came in.
alter table public.encouragements add column if not exists day date;

create unique index if not exists activity_prayed_once on public.activity (actor_id, target_user_id, (meta ->> 'day'))
  where kind = 'encouraged' and meta ? 'day';

-- A prayer is told once per friend, person and day; a second one that day only adds its tag when the first had none. One for a day
-- before yesterday is news but no push (`quiet`).
create or replace function public.on_encouraged() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  today date := season_day(new.from_user, pasture_now());
  d date := coalesce(new.day, today);
begin
  insert into activity (circle_id, actor_id, target_user_id, kind, subject_id, meta)
  values (new.circle_id, new.from_user, new.to_user, 'encouraged', coalesce(new.reflection_id, new.prayer_request_id),
          jsonb_build_object('kind', new.kind) || case when new.kind = 'praying' then
            jsonb_strip_nulls(jsonb_build_object('day', d, 'tag', new.tag, 'quiet', case when d < today - 1 then true end)) else '{}' end)
  on conflict (actor_id, target_user_id, (meta ->> 'day')) where kind = 'encouraged' and meta ? 'day'
    do update set meta = excluded.meta || activity.meta;
  return new;
end $$;

-- As in 20261225130000_pasture_gifts.sql, with what was asked for. A tag that is not on the list is saved as none.
create or replace function public.complete_guided_session(p_day date, p_session text, p_ctx jsonb default '{}')
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := public.session_caller(p_day, p_session);
  goal text := case p_session when 'read' then 'read' when 'pray' then 'pray' when 'love' then 'love' end;
  paid int := 0;
  friend uuid;
  cid uuid;
  req uuid;
  ask text;
begin
  insert into guided_session_completions (user_id, session_id, day) values (uid, p_session, p_day) on conflict do nothing;
  if not found then return jsonb_build_object('inserted', false, 'seeds', 0); end if;
  delete from guided_session_progress where user_id = uid and session_id = p_session and day = p_day;

  if goal is not null then
    insert into daily_goal_completions (user_id, day, goal_key) values (uid, p_day, goal) on conflict do nothing;
    if found then paid := give_gift(uid, 'goal', 'goal:' || p_day || ':' || goal, '{"mixed": 1}')::int; end if;
  else
    paid := give_gift(uid, 'session', 'session:' || p_day || ':' || p_session, '{"mixed": 1}')::int;
  end if;

  if p_session in ('pray', 'qc') and jsonb_typeof(coalesce(p_ctx, '{}')) = 'object' then
    begin
      friend := (p_ctx ->> 'whoId')::uuid;
    exception when others then
      friend := null;
    end;
    cid := public.my_circle_id();
    if friend is not null and friend <> uid and cid is not null
       and exists (select 1 from circle_members where circle_id = cid and user_id = friend) then
      ask := lower(coalesce(p_ctx ->> 'askId', p_ctx ->> 'ask')); -- an older app sends the word it showed, like 'Peace'
      if ask <> all (array['healing', 'strength', 'wisdom', 'guidance', 'peace', 'joy']) then ask := null; end if;
      select id into req from prayer_requests
       where circle_id = cid and user_id = friend and answered_at is null order by created_at desc limit 1;
      insert into encouragements (circle_id, from_user, to_user, kind, prayer_request_id, tag, day)
      values (cid, uid, friend, 'praying', req, ask, p_day) on conflict do nothing;
      if not found then -- their request had my prayer before; today's is told all the same
        insert into encouragements (circle_id, from_user, to_user, kind, tag, day) values (cid, uid, friend, 'praying', ask, p_day);
      end if;
    end if;
  end if;
  return jsonb_build_object('inserted', true, 'seeds', paid);
end $$;

-- The example day (20261228120000_content_two_days.sql), while it still is as it came, asks with the same words. A planned session has
-- words without ids; the function above reads them too.
update public.content_daily set goals = jsonb_set(goals, '{pray,session,steps,1,opts}', '["Healing", "Strength", "Wisdom", "Guidance", "Peace", "Joy"]')
 where status = 'draft' and goals #> '{pray,session,steps,1,opts}' = '["Peace", "Strength", "Wisdom", "Joy"]';

-- As in 20261227150000_circle_activity.sql, with `mine`: who nudged me and who prayed for me, which only I am told. Beside `items`,
-- because builds from before this have no words for these two.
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
    ), '[]'::jsonb),
    'mine', coalesce((
      select jsonb_agg(jsonb_build_object('kind', case a.kind when 'nudge' then 'nudged' else 'prayed' end, 'userId', m.user_id,
                         'name', p.display_name, 'at', a.created_at) || jsonb_strip_nulls(jsonb_build_object('tag', a.meta -> 'tag'))
                       order by a.created_at desc)
        from activity a join circle_members m on m.user_id = a.actor_id and m.circle_id = cid left join profiles p on p.id = m.user_id
       where a.circle_id = cid and a.target_user_id = uid and a.created_at >= greatest(m.joined_at, oldest)
         and (a.kind = 'nudge' or (a.kind = 'encouraged' and a.meta ->> 'kind' = 'praying'))
    ), '[]'::jsonb));
end $$;
