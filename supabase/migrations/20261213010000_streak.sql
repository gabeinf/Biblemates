-- Server-side streak, same semantics as apps/mobile/src/lib/streak.ts `currentStreak`:
-- consecutive local days (user's notification_prefs.timezone) with a completion, ending today,
-- or yesterday while today isn't done yet. Keep the two in sync.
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
  select count(*) into n from (
    select d, max(d) over () as newest, row_number() over (order by d desc) as rn
    from (
      select distinct (completed_at at time zone tz)::date as d
      from day_completions where user_id = p_user
    ) days
    where d <= today
  ) ranked
  where newest >= today - 1 and d = newest - (rn - 1)::int;
  return coalesce(n, 0);
end $$;

revoke all on function public.current_streak(uuid, date) from public, anon;
grant execute on function public.current_streak(uuid, date) to authenticated, service_role;
