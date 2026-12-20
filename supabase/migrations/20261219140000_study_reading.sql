-- Study tab: reading plans, the reading log and verse notes (docs: the Study handoff).
-- Highlights reuse public.highlights (book_id, chapter, verse, color) from v1_core, so they are not created here.
--
-- Every write that pays seeds or moves a streak goes through complete_reading(), a security-definer function that
-- checks the caller, the day window and (for a plan day) the passage, and is idempotent: a double tap, a reopen or an
-- offline replay pays nothing the second time. There are no insert/update/delete policies on the new tables except
-- verse_notes (the user's own private text), on purpose.
-- shortcut: the client reports that a chapter was read (reading happens on the device). The server validates who, the
-- day, the plan day and pays once per day and chapter, so a modified client can collect 15 seeds for every chapter it
-- names each day. Upgrade to a server-side reading check (time on page) if that shows in the ledger.
-- The amounts mirror apps/mobile/src/lib/reading-state.ts (SEEDS_PER_READING); a Jest test keeps them in sync.

alter table public.seed_ledger drop constraint if exists seed_ledger_reason_check;
alter table public.seed_ledger add constraint seed_ledger_reason_check
  check (reason in ('day', 'reflection', 'spend', 'quest', 'goal', 'study'));

-- Which chapter each day of each bundled plan reads. Mirrors apps/mobile/src/lib/plans.ts; a Jest test keeps them in sync.
create table if not exists public.reading_plan_days (
  plan_id text not null,
  day_number int not null,
  book_id text not null,
  chapter int not null,
  primary key (plan_id, day_number)
);
alter table public.reading_plan_days enable row level security;
drop policy if exists reading_plan_days_read on public.reading_plan_days;
create policy reading_plan_days_read on public.reading_plan_days for select using (true);
insert into public.reading_plan_days (plan_id, day_number, book_id, chapter) values
  ('psalms-30', 1, 'PSA', 1),
  ('psalms-30', 2, 'PSA', 8),
  ('psalms-30', 3, 'PSA', 16),
  ('psalms-30', 4, 'PSA', 19),
  ('psalms-30', 5, 'PSA', 22),
  ('psalms-30', 6, 'PSA', 23),
  ('psalms-30', 7, 'PSA', 24),
  ('psalms-30', 8, 'PSA', 27),
  ('psalms-30', 9, 'PSA', 34),
  ('psalms-30', 10, 'PSA', 37),
  ('psalms-30', 11, 'PSA', 40),
  ('psalms-30', 12, 'PSA', 42),
  ('psalms-30', 13, 'PSA', 46),
  ('psalms-30', 14, 'PSA', 51),
  ('psalms-30', 15, 'PSA', 63),
  ('psalms-30', 16, 'PSA', 84),
  ('psalms-30', 17, 'PSA', 90),
  ('psalms-30', 18, 'PSA', 91),
  ('psalms-30', 19, 'PSA', 95),
  ('psalms-30', 20, 'PSA', 100),
  ('psalms-30', 21, 'PSA', 103),
  ('psalms-30', 22, 'PSA', 121),
  ('psalms-30', 23, 'PSA', 130),
  ('psalms-30', 24, 'PSA', 133),
  ('psalms-30', 25, 'PSA', 138),
  ('psalms-30', 26, 'PSA', 139),
  ('psalms-30', 27, 'PSA', 143),
  ('psalms-30', 28, 'PSA', 145),
  ('psalms-30', 29, 'PSA', 148),
  ('psalms-30', 30, 'PSA', 150),
  ('luke-24', 1, 'LUK', 1),
  ('luke-24', 2, 'LUK', 2),
  ('luke-24', 3, 'LUK', 3),
  ('luke-24', 4, 'LUK', 4),
  ('luke-24', 5, 'LUK', 5),
  ('luke-24', 6, 'LUK', 6),
  ('luke-24', 7, 'LUK', 7),
  ('luke-24', 8, 'LUK', 8),
  ('luke-24', 9, 'LUK', 9),
  ('luke-24', 10, 'LUK', 10),
  ('luke-24', 11, 'LUK', 11),
  ('luke-24', 12, 'LUK', 12),
  ('luke-24', 13, 'LUK', 13),
  ('luke-24', 14, 'LUK', 14),
  ('luke-24', 15, 'LUK', 15),
  ('luke-24', 16, 'LUK', 16),
  ('luke-24', 17, 'LUK', 17),
  ('luke-24', 18, 'LUK', 18),
  ('luke-24', 19, 'LUK', 19),
  ('luke-24', 20, 'LUK', 20),
  ('luke-24', 21, 'LUK', 21),
  ('luke-24', 22, 'LUK', 22),
  ('luke-24', 23, 'LUK', 23),
  ('luke-24', 24, 'LUK', 24),
  ('proverbs-7', 1, 'PRO', 1),
  ('proverbs-7', 2, 'PRO', 3),
  ('proverbs-7', 3, 'PRO', 4),
  ('proverbs-7', 4, 'PRO', 8),
  ('proverbs-7', 5, 'PRO', 15),
  ('proverbs-7', 6, 'PRO', 16),
  ('proverbs-7', 7, 'PRO', 31),
  ('sermon-5', 1, 'MAT', 5),
  ('sermon-5', 2, 'MAT', 5),
  ('sermon-5', 3, 'MAT', 6),
  ('sermon-5', 4, 'MAT', 6),
  ('sermon-5', 5, 'MAT', 7)
on conflict do nothing;

create table if not exists public.reading_plan_progress (
  user_id uuid not null references auth.users on delete cascade,
  plan_id text not null,
  started_on date not null,
  active boolean not null default false,
  completed_days int[] not null default '{}',
  primary key (user_id, plan_id)
);
create unique index if not exists reading_plan_one_active on public.reading_plan_progress (user_id) where active;
alter table public.reading_plan_progress enable row level security;
drop policy if exists reading_plan_progress_read_own on public.reading_plan_progress;
create policy reading_plan_progress_read_own on public.reading_plan_progress for select using (user_id = auth.uid());

-- One row per user, local day and chapter. plan_id / plan_day say which plan day that reading finished, if any.
create table if not exists public.reading_log (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  book_id text not null,
  chapter int not null,
  plan_id text,
  plan_day int,
  created_at timestamptz not null default now(),
  primary key (user_id, day, book_id, chapter)
);
alter table public.reading_log enable row level security;
drop policy if exists reading_log_read_own on public.reading_log;
create policy reading_log_read_own on public.reading_log for select using (user_id = auth.uid());

create table if not exists public.verse_notes (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  book_id text not null,
  chapter int not null,
  verse int not null,
  body text not null check (char_length(body) between 1 and 2000),
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id, chapter, verse)
);
alter table public.verse_notes enable row level security;
drop policy if exists verse_notes_all_own on public.verse_notes;
create policy verse_notes_all_own on public.verse_notes for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Starts (or resumes) a plan and makes it the only active one. Errors: 'not allowed', 'bad plan', 'bad day'.
create or replace function public.start_reading_plan(p_plan text, p_day date)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_plan is null or not exists (select 1 from reading_plan_days where plan_id = p_plan) then raise exception 'bad plan'; end if;
  if p_day is null or p_day < current_date - 7 or p_day > current_date + 1 then raise exception 'bad day'; end if;
  update reading_plan_progress set active = false where user_id = uid and active and plan_id <> p_plan;
  insert into reading_plan_progress (user_id, plan_id, started_on, active) values (uid, p_plan, p_day, true)
  on conflict (user_id, plan_id) do update set active = true;
end $$;

-- Records that the caller finished reading a chapter on their local day p_day, optionally as plan day p_plan_day.
-- Pays 15 seeds once per user, day and chapter and returns the seeds paid (0 on a repeat). A plan day is marked done
-- even when the chapter was already logged today (read from the Bible first, then opened from the plan).
-- Errors: 'not allowed', 'bad day', 'bad chapter', 'bad plan day'. current_streak() counts reading_log days.
create or replace function public.complete_reading(p_day date, p_book text, p_chapter int, p_plan text default null, p_plan_day int default null)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  logged boolean;
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_day is null or p_day < current_date - 7 or p_day > current_date + 1 then raise exception 'bad day'; end if;
  if p_book is null or p_book !~ '^[0-9A-Z]{3}$' or p_chapter is null or p_chapter < 1 or p_chapter > 150 then raise exception 'bad chapter'; end if;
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
  end if;

  if not logged then return 0; end if;
  insert into seed_ledger (user_id, amount, reason, ref)
  values (uid, 15, 'study', 'read:' || p_day || ':' || p_book || ':' || p_chapter)
  on conflict (user_id, reason, ref) do nothing;
  return case when found then 15 else 0 end;
end $$;

revoke all on function public.start_reading_plan(text, date) from public, anon;
grant execute on function public.start_reading_plan(text, date) to authenticated;
revoke all on function public.complete_reading(date, text, int, text, int) from public, anon;
grant execute on function public.complete_reading(date, text, int, text, int) to authenticated;

-- Streak: a reading day counts like a finished study day. One helper, used by all three streak functions below.
create or replace function public.did_read_on(p_user uuid, p_tz text, p_day date)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from day_completions where user_id = p_user and (completed_at at time zone p_tz)::date = p_day)
      or exists (select 1 from reading_log where user_id = p_user and day = p_day);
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
        select frozen_on, true from streak_freezes where user_id = p_user
      ) all_days
      group by d
    ) days
    where d <= today
  ) ranked
  where newest >= today - 1 and d = newest - (rn - 1)::int and not frozen;
  return coalesce(n, 0);
end $$;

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
  if did_read_on(uid, tz, today - 1) then return false; end if;
  if not did_read_on(uid, tz, today - 2) then return false; end if;
  insert into streak_freezes (user_id, frozen_on) values (uid, today - 1);
  return true;
end $$;

create or replace function public.streak_at_risk(p_user uuid)
returns int
language sql stable security definer set search_path = public, pg_temp as $$
  select case when did_read_on(
    p_user,
    coalesce((select timezone from notification_prefs where user_id = p_user), 'America/New_York'),
    (now() at time zone coalesce((select timezone from notification_prefs where user_id = p_user), 'America/New_York'))::date
  ) then 0 else current_streak(p_user) end;
$$;

revoke all on function public.current_streak(uuid, date) from public, anon;
grant execute on function public.current_streak(uuid, date) to authenticated, service_role;
revoke all on function public.use_streak_freeze() from public, anon;
grant execute on function public.use_streak_freeze() to authenticated;
revoke all on function public.streak_at_risk(uuid) from public, anon, authenticated;
grant execute on function public.streak_at_risk(uuid) to service_role;
