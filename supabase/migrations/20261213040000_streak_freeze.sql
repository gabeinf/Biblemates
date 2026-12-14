-- Streak freeze: one per rolling 7 days, bridges a single missed day. Stored server-side and applied by
-- current_streak(). Mirrors apps/mobile/src/lib/streak.ts `currentStreak(…, frozen)`. Keep the two in sync.
create table if not exists public.streak_freezes (
  user_id uuid not null references auth.users on delete cascade,
  frozen_on date not null,
  primary key (user_id, frozen_on)
);
alter table public.streak_freezes enable row level security;
drop policy if exists streak_freezes_select_own on public.streak_freezes;
create policy streak_freezes_select_own on public.streak_freezes for select using (user_id = auth.uid());
-- No insert policy: rows are only written by use_streak_freeze() below.

-- Evening "streak at risk" push is sent at most once per local day.
alter table public.notification_prefs add column if not exists last_streak_nudge_on date;

create or replace function public.current_streak(p_user uuid default auth.uid(), p_today date default null)
returns int
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  tz text := coalesce((select timezone from notification_prefs where user_id = p_user), 'America/New_York');
  today date := coalesce(p_today, (now() at time zone tz)::date);
  n int;
begin
  -- security definer bypasses RLS: callers may only read their own streak (service role has no uid).
  if auth.uid() is not null and auth.uid() <> p_user then
    raise exception 'not allowed';
  end if;
  -- Days are distinct and descending, so day k of an unbroken run is newest - (k - 1).
  -- A frozen day keeps the run unbroken but isn't counted itself.
  select count(*) into n from (
    select d, frozen, max(d) over () as newest, row_number() over (order by d desc) as rn
    from (
      select d, bool_and(frozen) as frozen from (
        select (completed_at at time zone tz)::date as d, false as frozen
        from day_completions where user_id = p_user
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

-- Freezes yesterday if it was missed, the day before was read, and no freeze was used in the last 7 days.
create or replace function public.use_streak_freeze()
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  tz text := coalesce((select timezone from notification_prefs where user_id = uid), 'America/New_York');
  today date := (now() at time zone tz)::date;
begin
  if uid is null then raise exception 'not allowed'; end if;
  if exists (select 1 from streak_freezes where user_id = uid and frozen_on > today - 7) then return false; end if;
  if exists (select 1 from day_completions where user_id = uid and (completed_at at time zone tz)::date = today - 1) then return false; end if;
  if not exists (select 1 from day_completions where user_id = uid and (completed_at at time zone tz)::date = today - 2) then return false; end if;
  insert into streak_freezes (user_id, frozen_on) values (uid, today - 1);
  return true;
end $$;

-- Streak that ends tonight if today isn't read yet; 0 when today is done or there is nothing to lose.
create or replace function public.streak_at_risk(p_user uuid)
returns int
language sql stable security definer set search_path = public, pg_temp as $$
  select case when exists (
    select 1 from day_completions c
    where c.user_id = p_user
      and (c.completed_at at time zone coalesce((select timezone from notification_prefs where user_id = p_user), 'America/New_York'))::date
        = (now() at time zone coalesce((select timezone from notification_prefs where user_id = p_user), 'America/New_York'))::date
  ) then 0 else current_streak(p_user) end;
$$;

revoke all on function public.current_streak(uuid, date) from public, anon;
grant execute on function public.current_streak(uuid, date) to authenticated, service_role;
revoke all on function public.use_streak_freeze() from public, anon;
grant execute on function public.use_streak_freeze() to authenticated;
revoke all on function public.streak_at_risk(uuid) from public, anon, authenticated;
grant execute on function public.streak_at_risk(uuid) to service_role;
