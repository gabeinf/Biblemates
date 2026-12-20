-- Notifications, Circle nudges and plan-finished events.
--   * activity gets two kinds: 'nudge' (someone nudged you) and 'plan_completed' (someone finished a reading plan).
--     Both are written by triggers, so the existing push webhook on activity sends them.
--   * circle_tonight says which members the caller already nudged tonight, so "Nudge sent" survives a restart.
--   * Goal sessions (read, pray, love) replay for 7 days like the Today goals, so one finished offline is not refused.
-- Push delivery needs the manual setup in supabase/setup-notifications.sql (see docs/release.md).

alter table public.activity drop constraint if exists activity_kind_check;
alter table public.activity add constraint activity_kind_check check (kind in (
  'joined', 'completed_reading', 'shared_reflection', 'prayer_request', 'encouraged', 'milestone', 'nudge', 'plan_completed'
));

-- A nudge is one activity row aimed at the nudged member. bleat_circle_member inserts with "on conflict do nothing",
-- so a repeat tap inserts no bleat and therefore no second row.
create or replace function public.on_circle_bleat() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into activity (circle_id, actor_id, target_user_id, kind) values (new.circle_id, new.from_user, new.to_user, 'nudge');
  return new;
end $$;
drop trigger if exists trg_circle_bleat on public.circle_bleats;
create trigger trg_circle_bleat after insert on public.circle_bleats
  for each row execute function public.on_circle_bleat();

-- One row per user and plan, ever: the "finished a plan" event fires once even if the last day is replayed.
create table if not exists public.plan_completions (
  user_id uuid not null references auth.users on delete cascade,
  plan_id text not null,
  circle_id uuid references public.circles on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, plan_id)
);
alter table public.plan_completions enable row level security;
drop policy if exists plan_completions_read_own on public.plan_completions;
create policy plan_completions_read_own on public.plan_completions for select using (user_id = auth.uid());

create or replace function public.on_plan_completed() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.circle_id is not null then
    insert into activity (circle_id, actor_id, kind, meta) values (new.circle_id, new.user_id, 'plan_completed', jsonb_build_object('plan_id', new.plan_id));
  end if;
  return new;
end $$;
drop trigger if exists trg_plan_completed on public.plan_completions;
create trigger trg_plan_completed after insert on public.plan_completions
  for each row execute function public.on_plan_completed();

-- Records that the caller finished reading a chapter on their local day p_day, optionally as plan day p_plan_day.
-- Pays 15 seeds once per user, day and chapter and returns the seeds paid (0 on a repeat). A plan day is marked done
-- even when the chapter was already logged today (read from the Bible first, then opened from the plan).
-- Finishing the last day of a plan also writes plan_completions (the circle's push).
-- Errors: 'not allowed', 'bad day', 'bad chapter', 'bad plan day'. current_streak() counts reading_log days.
create or replace function public.complete_reading(p_day date, p_book text, p_chapter int, p_plan text default null, p_plan_day int default null)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  logged boolean;
begin
  if uid is null then raise exception 'not allowed'; end if;
  -- Two days back covers a reading finished offline over a weekend and replayed late; any wider and a reading could
  -- be back-dated to repair a streak without the paid freeze.
  if p_day is null or p_day < current_date - 2 or p_day > current_date + 1 then raise exception 'bad day'; end if;
  if p_chapter is null or p_chapter < 1 or not exists (select 1 from bible_books where book_id = p_book and chapters >= p_chapter) then
    raise exception 'bad chapter';
  end if;
  if p_plan is not null and not exists (
    select 1 from reading_plan_days where plan_id = p_plan and day_number = p_plan_day and book_id = p_book and chapter = p_chapter
  ) then raise exception 'bad plan day'; end if;

  insert into reading_log (user_id, day, book_id, chapter, plan_id, plan_day)
  values (uid, p_day, p_book, p_chapter, p_plan, p_plan_day) on conflict do nothing;
  logged := found;

  if p_plan is not null then
    update reading_log set plan_id = p_plan, plan_day = p_plan_day
     where user_id = uid and day = p_day and book_id = p_book and chapter = p_chapter and plan_id is null;
    insert into reading_plan_progress (user_id, plan_id, started_on, completed_days)
    values (uid, p_plan, p_day, array[p_plan_day])
    on conflict (user_id, plan_id) do update set completed_days =
      (select coalesce(array_agg(distinct x order by x), '{}') from unnest(reading_plan_progress.completed_days || p_plan_day) x);
    -- The last day of the plan: tell the circle once, ever (plan_completions' key makes a replay a no-op).
    if (select cardinality(completed_days) from reading_plan_progress where user_id = uid and plan_id = p_plan)
       = (select count(*) from reading_plan_days where plan_id = p_plan) then
      insert into plan_completions (user_id, plan_id, circle_id) values (uid, p_plan, public.my_circle_id()) on conflict do nothing;
    end if;
  end if;

  -- Pays for the first 20 chapters a day: far more than anyone reads, and a ceiling on what a modified client can mint.
  if not logged or (select count(*) from reading_log where user_id = uid and day = p_day) > 20 then return 0; end if;
  insert into seed_ledger (user_id, amount, reason, ref)
  values (uid, 15, 'study', 'read:' || p_day || ':' || p_book || ':' || p_chapter)
  on conflict (user_id, reason, ref) do nothing;
  return case when found then 15 else 0 end;
end $$;

-- Everything the Circle tab shows, in one round trip. p_day is the caller's local day.
--   members:   first six by joined_at with the caller first; lit = lit fire on p_day; litAt for the caller's own time;
--              nudged = the caller already nudged that member on p_day
--   streak:    "Day N together": consecutive days with at least one lit fire, ending today (or yesterday + 1 if
--              nobody has lit yet today). Minimum 1.
--   prayer:    newest open (not answered) request by someone else the caller has not prayed for, plus how many such
--   praise:    newest answered request by someone else, with its cheer count and whether the caller cheered it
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
                     where r2.circle_id = cid and r2.user_id <> uid and r2.answered_at is null and not exists (
                       select 1 from encouragements e2 where e2.prayer_request_id = r2.id and e2.from_user = uid and e2.kind = 'praying')))
      from prayer_requests r left join profiles p on p.id = r.user_id
      where r.circle_id = cid and r.user_id <> uid and r.answered_at is null and not exists (
        select 1 from encouragements e where e.prayer_request_id = r.id and e.from_user = uid and e.kind = 'praying')
      order by r.created_at desc limit 1),
    'praise', (
      select jsonb_build_object('id', r.id, 'body', r.body, 'userId', r.user_id, 'authorName', p.display_name,
        'cheerCount', (select count(*) from encouragements e where e.prayer_request_id = r.id and e.kind = 'heart'),
        'cheered', exists (select 1 from encouragements e where e.prayer_request_id = r.id and e.kind = 'heart' and e.from_user = uid))
      from prayer_requests r left join profiles p on p.id = r.user_id
      where r.circle_id = cid and r.user_id <> uid and r.answered_at is not null
      order by r.answered_at desc limit 1)
  );
end $$;

-- Goal sessions replay for 7 days (the Today goals' window); the four quest sessions keep 2 (streak-repair guard).
create or replace function public.session_caller(p_day date, p_session text) returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_session is null or p_session not in ('read', 'pray', 'love', 'q0', 'q1', 'q2', 'q3', 'qc') then raise exception 'bad session'; end if;
  if p_day is null or p_day < current_date - (case when p_session in ('read', 'pray', 'love') then 7 else 2 end)
     or p_day > current_date + 1 then raise exception 'bad day'; end if;
  return uid;
end $$;
