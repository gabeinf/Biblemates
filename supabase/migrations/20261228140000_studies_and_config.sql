-- A circle always has a study to read: the owner picks the next one, or the server does. And app_config, one row the owner of the
-- app edits in the dashboard.
--
-- A study's last day is started_on + total_days - 1. The row a player reads is the newest one that has started where they are
-- (services/study.ts), so a study picked today can begin tomorrow and leave today's reading to everybody.

-- ---------------------------------------------------------------- the next study
-- Begins it, for a caller that has locked the circle. It starts on a day that has not begun for anybody while the running study
-- still has a day for someone; after that at once. Never before the date it is for the member furthest ahead: nobody misses day 1.
create or replace function public.begin_circle_study(p_circle uuid, p_study uuid) returns public.circle_studies
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cs circle_studies;
  latest date;
  last_day date;
begin
  if not exists (
    select 1 from studies s where s.id = p_study
      and (select count(*) from study_days d where d.study_id = s.id and d.day_number between 1 and s.total_days) = s.total_days
  ) then raise exception 'This study is not ready yet'; end if;
  select max(season_day(user_id, pasture_now())) into latest from circle_members where circle_id = p_circle;
  select c.started_on + s.total_days - 1 into last_day
    from circle_studies c join studies s on s.id = c.study_id
   where c.circle_id = p_circle order by (c.started_on <= latest) desc, c.created_at desc limit 1;
  update circle_studies set status = 'completed' where circle_id = p_circle and status = 'active';
  -- clock_timestamp: whoever waited for the lock comes after whoever had it
  insert into circle_studies (circle_id, study_id, started_on, created_at)
  values (p_circle, p_study, case when last_day >= latest then latest + 1 else latest end, clock_timestamp()) returning * into cs;
  update circles set name = name where id = p_circle; -- what the other phones hear (20261227140000_circle_owner.sql)
  return cs;
end $$;
revoke all on function public.begin_circle_study(uuid, uuid) from public, anon, authenticated;

-- The owner's pick. Finished days and the streak hang on the old row and on the players: nothing of them is touched.
create or replace function public.start_study(p_study_id uuid) returns public.circle_studies
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cid uuid := owned_circle(); -- locks the circle
  cs circle_studies;
begin
  select * into cs from circle_studies where circle_id = cid order by created_at desc limit 1;
  -- asked again after a lost answer
  if cs.study_id = p_study_id and cs.status = 'active' and cs.started_on >= season_day(auth.uid(), pasture_now()) then return cs; end if;
  return begin_circle_study(cid, p_study_id);
end $$;
revoke all on function public.start_study(uuid) from public, anon;
grant execute on function public.start_study(uuid) to authenticated;

-- Nobody chose by the end of the day after the last one, wherever the members are: the first study this circle has not done, and
-- once all are done the one done longest ago. A study swapped before its last day was not done. Any member's phone asks; true: a
-- study began. The lock lets one of two phones in first, and the other then finds nothing to do.
create or replace function public.keep_circle_study() returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cid uuid := my_circle_id();
  over date;
  pick uuid;
begin
  perform 1 from circles where id = cid for no key update;
  if cid is null or my_circle_id() is distinct from cid then return false; end if;
  select c.started_on + s.total_days into over
    from circle_studies c join studies s on s.id = c.study_id where c.circle_id = cid order by c.created_at desc limit 1;
  if (select min(season_day(user_id, pasture_now())) from circle_members where circle_id = cid) <= over then return false; end if;
  select s.id into pick
    from studies s
    left join (
      select r.study_id, max(r.started_on) as at
        from (select c.study_id, c.started_on, t.total_days, lead(c.started_on) over (order by c.created_at) as until
                from circle_studies c join studies t on t.id = c.study_id where c.circle_id = cid) r
       where r.until is null or r.until >= r.started_on + r.total_days
       group by r.study_id
    ) done on done.study_id = s.id
   where (select count(*) from study_days d where d.study_id = s.id and d.day_number between 1 and s.total_days) = s.total_days
   order by done.at nulls first, s.title, s.id limit 1;
  if pick is null then return false; end if;
  perform begin_circle_study(cid, pick);
  return true;
end $$;
revoke all on function public.keep_circle_study() from public, anon;
grant execute on function public.keep_circle_study() to authenticated;

-- ---------------------------------------------------------------- what the app is told without a new build
-- One row, edited in the dashboard (Table Editor, app_config). Everyone may read it, nobody may write it through the app.
create table if not exists public.app_config (
  id boolean primary key default true check (id),
  -- Where someone without the app gets it: the TestFlight link now, the App Store link later. Empty: invites carry only the code.
  install_url text check (install_url = '' or install_url ~ '^https://[^[:space:]]+$'),
  -- Where "Get help" writes to. Empty: there is no "Get help".
  help_email text check (help_email = '' or help_email ~ '^[^@[:space:]?&]+@[^@[:space:]?&]+$')
);
insert into public.app_config default values on conflict do nothing;
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;
grant select on public.app_config to anon, authenticated;
drop policy if exists app_config_read on public.app_config;
create policy app_config_read on public.app_config for select using (true);
