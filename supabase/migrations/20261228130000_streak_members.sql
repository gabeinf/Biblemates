-- Who the circle waits for. Until now every member did, from the day after they joined; now only from their first study, and not on days
-- they have no subscription. A friend who never got past the paywall, or whose subscription has ended, no longer breaks the streak.
-- streak_day() is the one place that says who counts: the streak, the Circle tab, "who has not studied" and the reminders read it.

-- Whether somebody had a subscription through the whole of their own date. Today counts as long as it has not ended; one that has not been
-- said to end has an hour more, while its renewal is on its way. Not for yesterday: a day once missed stays so. Only the last
-- unbroken stretch is known; the days before it, and the day it began, wait for nobody.
create or replace function public.had_pro(p_user uuid, p_day date) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from subscriptions b where b.user_id = p_user
    and season_day(p_user, b.since) < p_day
    and case when b.expires_at is null then b.active
             else b.expires_at + case when b.active and season_day(p_user, pasture_now()) = p_day then interval '1 hour' else interval '0' end > pasture_now() or season_day(p_user, b.expires_at) > p_day end)
$$;
revoke all on function public.had_pro(uuid, date) from public, anon, authenticated;

-- As in 20261225160000_shared_streak.sql, but for `counted`.
create or replace function public.streak_day(p_gid uuid, p_day date)
returns table (user_id uuid, today date, joined timestamptz, since date, counted boolean, studied boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  with who as (
    select m.user_id, m.joined_at as joined, season_day(m.user_id, m.joined_at) as since from circle_members m where m.circle_id = p_gid
    union all
    select u.id, '-infinity', '-infinity' from auth.users u where u.id = p_gid
  )
  select w.user_id, season_day(w.user_id, pasture_now()), w.joined, w.since,
    w.since < p_day
      -- somebody who comes in with studies behind them has three days, as before; somebody who never studied is not waited for
      and exists (select 1 from studied_days s where s.user_id = w.user_id and s.day < p_day and (s.day >= p_day - 3 or w.since >= p_day - 3))
      and had_pro(w.user_id, p_day),
    exists (select 1 from studied_days s where s.user_id = w.user_id and s.day = p_day)
  from who w
$$;
revoke all on function public.streak_day(uuid, date) from public, anon, authenticated;
