-- Guided sessions: every Today goal and Daily quest opens a short step-by-step session (apps/mobile/src/lib/session-*.ts).
--
-- guided_session_completions: one row per user, session and local day. It is the idempotency key: finishing a session twice
--   (double tap, offline replay, two devices) inserts once, pays once and credits the streak once.
-- guided_session_progress:    where the user left a session today (the Resume point) and what they had chosen. One row
--   per user, session and day, so it is dead at local midnight without any cleanup job.
-- There are no insert/update/delete policies on purpose: only the two functions below write, as the caller.
--
-- Seeds: 5 per session, through the existing seed ledger. The three Today goal sessions (read, pray, love) write the SAME
-- daily_goal_completions row and ledger ref ('goal:<day>:<goal>') that complete_daily_goal writes, so whichever path
-- reaches the server first pays and the other pays nothing. The four quest sessions pay reason 'session'.
-- Streak: a day with a finished session counts like a reading day (did_read_on and current_streak below).
-- shortcut: like daily goals, the client reports that a session was finished and the server validates who, which
-- session and which day. Worst case a modified client collects 8 sessions (40 seeds) a day. Upgrade to server-side
-- step checks if that shows in the ledger. The amount mirrors apps/mobile/src/lib/session-scripts.ts (SEEDS_PER_SESSION);
-- a Jest test keeps them in sync.

alter table public.seed_ledger drop constraint if exists seed_ledger_reason_check;
alter table public.seed_ledger add constraint seed_ledger_reason_check
  check (reason in ('day', 'reflection', 'spend', 'quest', 'goal', 'study', 'session'));

create table if not exists public.guided_session_completions (
  user_id uuid not null references auth.users on delete cascade,
  session_id text not null check (session_id in ('read', 'pray', 'love', 'q0', 'q1', 'q2', 'q3', 'qc')),
  day date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, session_id, day)
);
alter table public.guided_session_completions enable row level security;
drop policy if exists guided_session_completions_read_own on public.guided_session_completions;
create policy guided_session_completions_read_own on public.guided_session_completions
  for select using (user_id = auth.uid());

create table if not exists public.guided_session_progress (
  user_id uuid not null references auth.users on delete cascade,
  session_id text not null check (session_id in ('read', 'pray', 'love', 'q0', 'q1', 'q2', 'q3', 'qc')),
  day date not null,
  step int not null check (step between 0 and 5),
  ctx jsonb not null default '{}' check (jsonb_typeof(ctx) = 'object' and octet_length(ctx::text) < 2000),
  updated_at timestamptz not null default now(),
  primary key (user_id, session_id, day)
);
alter table public.guided_session_progress enable row level security;
drop policy if exists guided_session_progress_read_own on public.guided_session_progress;
create policy guided_session_progress_read_own on public.guided_session_progress
  for select using (user_id = auth.uid());

-- Shared guard: who is calling and is the session and the day plausible. Raises 'not allowed', 'bad session', 'bad day'.
-- Two days back covers a session finished offline over a weekend and replayed late; any wider and a session could be
-- back-dated to repair a streak without the paid freeze (same window as complete_reading).
create or replace function public.session_caller(p_day date, p_session text) returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_session is null or p_session not in ('read', 'pray', 'love', 'q0', 'q1', 'q2', 'q3', 'qc') then raise exception 'bad session'; end if;
  if p_day is null or p_day < current_date - 2 or p_day > current_date + 1 then raise exception 'bad day'; end if;
  return uid;
end $$;

-- Saves the Resume point. Last write wins. A finished session has no Resume point, so a late save for one is dropped.
-- Errors: 'not allowed', 'bad session', 'bad day', 'bad step'.
create or replace function public.save_session_progress(p_day date, p_session text, p_step int, p_ctx jsonb default '{}')
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := public.session_caller(p_day, p_session);
begin
  if p_step is null or p_step < 0 or p_step > 5 then raise exception 'bad step'; end if;
  p_ctx := coalesce(p_ctx, '{}');
  if jsonb_typeof(p_ctx) <> 'object' or octet_length(p_ctx::text) >= 2000 then raise exception 'bad step'; end if;
  if exists (select 1 from guided_session_completions where user_id = uid and session_id = p_session and day = p_day) then return; end if;
  insert into guided_session_progress (user_id, session_id, day, step, ctx) values (uid, p_session, p_day, p_step, p_ctx)
  on conflict (user_id, session_id, day) do update set step = excluded.step, ctx = excluded.ctx, updated_at = now();
end $$;

-- Finishes a session on the caller's local day p_day. Returns {inserted, seeds}: inserted is false on a repeat, and then
-- nothing else happens. A prayer (pray, qc) with a friend of the caller's circle in p_ctx.whoId is posted to the Circle as
-- the "I prayed" the Circle tab already shows: on the friend's open request when they have one (once per request, ever),
-- else as a plain "praying for you".
-- Errors: 'not allowed', 'bad session', 'bad day'.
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
begin
  insert into guided_session_completions (user_id, session_id, day) values (uid, p_session, p_day) on conflict do nothing;
  if not found then return jsonb_build_object('inserted', false, 'seeds', 0); end if;
  delete from guided_session_progress where user_id = uid and session_id = p_session and day = p_day;

  if goal is not null then
    insert into daily_goal_completions (user_id, day, goal_key) values (uid, p_day, goal) on conflict do nothing;
    if found then
      insert into seed_ledger (user_id, amount, reason, ref) values (uid, 5, 'goal', 'goal:' || p_day || ':' || goal)
      on conflict (user_id, reason, ref) do nothing;
      if found then paid := 5; end if;
    end if;
  else
    insert into seed_ledger (user_id, amount, reason, ref) values (uid, 5, 'session', 'session:' || p_day || ':' || p_session)
    on conflict (user_id, reason, ref) do nothing;
    if found then paid := 5; end if;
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
      select id into req from prayer_requests
       where circle_id = cid and user_id = friend and answered_at is null order by created_at desc limit 1;
      if req is not null then
        insert into encouragements (circle_id, from_user, to_user, kind, prayer_request_id)
        values (cid, uid, friend, 'praying', req) on conflict do nothing;
      else
        insert into encouragements (circle_id, from_user, to_user, kind) values (cid, uid, friend, 'praying');
      end if;
    end if;
  end if;
  return jsonb_build_object('inserted', true, 'seeds', paid);
end $$;

revoke all on function public.session_caller(date, text) from public, anon, authenticated;
revoke all on function public.save_session_progress(date, text, int, jsonb) from public, anon;
grant execute on function public.save_session_progress(date, text, int, jsonb) to authenticated;
revoke all on function public.complete_guided_session(date, text, jsonb) from public, anon;
grant execute on function public.complete_guided_session(date, text, jsonb) to authenticated;

-- Streak: a finished session counts like a finished study day or a reading day. Same three functions as study_reading.
create or replace function public.did_read_on(p_user uuid, p_tz text, p_day date)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from day_completions where user_id = p_user and (completed_at at time zone p_tz)::date = p_day)
      or exists (select 1 from reading_log where user_id = p_user and day = p_day)
      or exists (select 1 from guided_session_completions where user_id = p_user and day = p_day);
$$;
revoke all on function public.did_read_on(uuid, text, date) from public, anon, authenticated;

create or replace function public.current_streak(p_user uuid default auth.uid(), p_today date default null)
returns int
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  tz text := coalesce((select timezone from notification_prefs where user_id = p_user), 'America/New_York');
  today date := coalesce(p_today, (now() at time zone tz)::date);
  n int;
begin
  if auth.uid() is not null and auth.uid() <> p_user then
    raise exception 'not allowed';
  end if;
  select count(*) into n from (
    select d, frozen, max(d) over () as newest, row_number() over (order by d desc) as rn
    from (
      select d, bool_and(frozen) as frozen from (
        select (completed_at at time zone tz)::date as d, false as frozen
        from day_completions where user_id = p_user
        union all
        select day, false from reading_log where user_id = p_user
        union all
        select day, false from guided_session_completions where user_id = p_user
        union all
        select frozen_on, true from streak_freezes where user_id = p_user
      ) all_days
      group by d
    ) days
    where d <= today
  ) ranked
  where newest >= today - 1 and d = newest - (rn - 1)::int and not frozen;
  return coalesce(n, 0);
end $$;
revoke all on function public.current_streak(uuid, date) from public, anon;
grant execute on function public.current_streak(uuid, date) to authenticated, service_role;
