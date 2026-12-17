-- day_completions used to trust the client's day_number and completed_at, which let a forged
-- insert mint seeds and fake streaks. This guard validates both server-side.
-- Only rows from signed-in clients are touched (auth.uid() is null for service role, migrations
-- and tests), and nothing already stored is rewritten. The client's insert call is unchanged.
create or replace function public.guard_day_completion() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  started date;
  tz text;
  open_through int;
begin
  if auth.uid() is null then return new; end if;

  select c.started_on into started
    from circle_studies c
    join study_days d on d.study_id = c.study_id and d.day_number = new.day_number
   where c.id = new.circle_study_id;
  if started is null then
    raise exception 'day % is not part of this study', new.day_number using errcode = 'check_violation';
  end if;

  -- Days open on the study's calendar, in the user's stored timezone, plus one day of slack:
  -- the device clock/timezone may differ from the stored one. A late or replayed check-in for a
  -- past day is fine (it is stamped with the time it lands).
  tz := coalesce((select timezone from notification_prefs where user_id = new.user_id), 'America/New_York');
  open_through := ((now() at time zone tz)::date - started) + 2;
  if new.day_number > open_through then
    raise exception 'day % is not open yet', new.day_number using errcode = 'check_violation';
  end if;

  new.completed_at := now();
  return new;
end $$;

drop trigger if exists trg_guard_day_completion on public.day_completions;
create trigger trg_guard_day_completion before insert on public.day_completions
  for each row execute function public.guard_day_completion();
