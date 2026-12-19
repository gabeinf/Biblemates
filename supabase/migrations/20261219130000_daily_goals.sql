-- Today tab: daily goals and heart weather (docs/today-reference/SPEC.md).
-- A goal finishes once per user, day and goal and pays 5 seeds once. The heart weather is one value per user and day.
-- The amount mirrors apps/mobile/src/lib/today-goals.ts (GOAL_SEEDS); a Jest test keeps them in sync.
-- shortcut: the client reports that a goal was finished (reading happens in the Bible reader on the device, the other
-- goals are self-reported). The server validates who, which goal and which day, and pays once. Worst case a modified
-- client collects all three goals (15 seeds) per day. Upgrade to server-side reading events if that shows in the ledger.
alter table public.seed_ledger drop constraint if exists seed_ledger_reason_check;
alter table public.seed_ledger add constraint seed_ledger_reason_check
  check (reason in ('day', 'reflection', 'spend', 'quest', 'goal'));

create table if not exists public.daily_goal_completions (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  goal_key text not null check (goal_key in ('read', 'pray', 'love')),
  created_at timestamptz not null default now(),
  primary key (user_id, day, goal_key)
);
alter table public.daily_goal_completions enable row level security;
drop policy if exists daily_goal_completions_read_own on public.daily_goal_completions;
create policy daily_goal_completions_read_own on public.daily_goal_completions
  for select using (user_id = auth.uid());
-- No insert/update/delete policies on purpose: only complete_daily_goal() writes.

create table if not exists public.daily_heart_weather (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  weather smallint not null check (weather between 0 and 4),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.daily_heart_weather enable row level security;
drop policy if exists daily_heart_weather_read_own on public.daily_heart_weather;
create policy daily_heart_weather_read_own on public.daily_heart_weather
  for select using (user_id = auth.uid());
-- No insert/update/delete policies on purpose: only set_heart_weather() writes.

-- Finishes one goal. Idempotent: a repeat call (offline retry, double tap) pays nothing and returns 0.
-- p_day is the user's local day: up to a day ahead of the server's date, and up to a week behind so a goal finished
-- offline can still be recorded when the phone reconnects.
-- Errors: 'not allowed', 'bad goal', 'bad day'. Returns the seeds paid.
create or replace function public.complete_daily_goal(p_day date, p_goal text)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_goal is null or p_goal not in ('read', 'pray', 'love') then raise exception 'bad goal'; end if;
  if p_day is null or p_day < current_date - 7 or p_day > current_date + 1 then raise exception 'bad day'; end if;

  insert into daily_goal_completions (user_id, day, goal_key) values (uid, p_day, p_goal) on conflict do nothing;
  if not found then return 0; end if;

  insert into seed_ledger (user_id, amount, reason, ref)
  values (uid, 5, 'goal', 'goal:' || p_day || ':' || p_goal)
  on conflict (user_id, reason, ref) do nothing;
  return 5;
end $$;

-- Saves the heart weather for a day. Last write wins. Same day window as complete_daily_goal.
-- Errors: 'not allowed', 'bad weather', 'bad day'.
create or replace function public.set_heart_weather(p_day date, p_weather int)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_weather is null or p_weather < 0 or p_weather > 4 then raise exception 'bad weather'; end if;
  if p_day is null or p_day < current_date - 7 or p_day > current_date + 1 then raise exception 'bad day'; end if;

  insert into daily_heart_weather (user_id, day, weather) values (uid, p_day, p_weather)
  on conflict (user_id, day) do update set weather = excluded.weather, updated_at = now();
end $$;

revoke all on function public.complete_daily_goal(date, text) from public, anon;
grant execute on function public.complete_daily_goal(date, text) to authenticated;
revoke all on function public.set_heart_weather(date, int) from public, anon;
grant execute on function public.set_heart_weather(date, int) to authenticated;
