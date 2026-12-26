-- One streak for the whole circle. A day counts when everyone who counts has studied; a missed day can be repaired by anyone.
--
-- A `gid` is whose streak it is: a circle's id, or a player's own id while they have no circle.
-- `studied_days` says who studied on which of their own dates. Triggers fill it from everything the server records of a goal, a quest
-- or a reading, so no screen has to report twice.
-- streak_settle(gid) is the one function that works a streak out, and everything reads it: the app through streak_open(), the
-- Circle tab through circle_tonight(), older apps through current_streak(), the reminders through streak_reminder(). It locks the
-- streak's row, so two people finishing or repairing at once are counted once.
--   Counted on a day: in the circle before that day began, and not resting. Resting: the three days before it had no study.
--   Nobody counts (a circle's first day, or everyone rests): the day is complete once anybody studies, and is never missed.
--   Complete adds 1, repaired adds nothing, open changes nothing. A day once complete or missed stays so, whoever leaves; only a
--   study that arrives late, or a repair, turns a missed one.
--   A missed day can be repaired until the end of the second day after it, unless it is the third in a row.
-- shortcut: as everywhere, the phone says on which day something was finished (at most two days back, a goal seven), so a modified
-- app can mend a missed day of its own for free. Upgrade with server-side reading events.

create table if not exists public.studied_days (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  at timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists public.streaks (
  gid uuid primary key,
  circle_id uuid unique references public.circles on delete cascade,
  user_id uuid unique references auth.users on delete cascade,
  -- The days up to here cannot be missed: the rule began, or the streak did, in the middle of them.
  started date not null,
  -- The days up to `through` are final, and `base` is the streak at their end. streak_settle works out the rest.
  through date not null,
  base int not null default 0 check (base >= 0),
  -- As last worked out: the number everyone sees, what it is once `pend` is mended, and the missed days that still can be.
  n int not null default 0,
  mended int not null default 0,
  pend date[] not null default '{}',
  check (num_nonnulls(circle_id, user_id) = 1 and gid = coalesce(circle_id, user_id))
);

create table if not exists public.streak_days (
  gid uuid not null references public.streaks on delete cascade,
  day date not null,
  state text not null check (state in ('complete', 'repaired', 'missed', 'still')),
  -- Of a missed day: who had not studied, and the streak that was at stake.
  absent uuid[] not null default '{}',
  stake int not null default 0,
  by_user uuid references auth.users on delete set null,
  primary key (gid, day)
);

-- What belongs to one person: their best, the repairs they were given, and which full-screen moments they have had.
create table if not exists public.streak_people (
  user_id uuid primary key references auth.users on delete cascade,
  best int not null default 0,
  repairs smallint not null default 0 check (repairs between 0 and 2),
  -- The last day of each: my first study, a day completed, a missed day, a repair, a missed day that ended the streak; and a
  -- missed day the morning push told of.
  first date,
  roll date,
  repair date,
  mended date,
  lost date,
  pushed date
);
alter table public.studied_days enable row level security;
alter table public.streaks enable row level security;
alter table public.streak_days enable row level security;
alter table public.streak_people enable row level security;
-- No policies on purpose: the app reads through streak_open(), which says of others only whether they studied today, and whether they rest.

-- A flame's time is now the time somebody studied: others may see that it burns, not since when.
revoke select on public.circle_fire_lights from anon, authenticated;
grant select (user_id, circle_id, day) on public.circle_fire_lights to authenticated;

-- ---------------------------------------------------------------- working it out
create or replace function public.streak_group(p_user uuid) returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select circle_id from circle_members where user_id = p_user), p_user)
$$;

-- Everyone of a streak on one date: their own date now, whether they count on p_day, and whether they studied on it.
create or replace function public.streak_day(p_gid uuid, p_day date)
returns table (user_id uuid, today date, joined timestamptz, since date, counted boolean, studied boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  with who as (
    select m.user_id, m.joined_at as joined, season_day(m.user_id, m.joined_at) as since from circle_members m where m.circle_id = p_gid
    union all
    select u.id, '-infinity', '-infinity' from auth.users u where u.id = p_gid
  )
  select w.user_id, season_day(w.user_id, pasture_now()), w.joined, w.since,
    w.since < p_day and (w.since >= p_day - 3
      or exists (select 1 from studied_days s where s.user_id = w.user_id and s.day between p_day - 3 and p_day - 1)),
    exists (select 1 from studied_days s where s.user_id = w.user_id and s.day = p_day)
  from who w
$$;

create or replace function public.streak_settle(p_gid uuid) returns public.streaks
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s streaks;
  was streaks;
  cur streak_days;
  st text;
  d date;
  latest date;
  ended date;          -- the date it is now for the last of those who count
  counts int;
  absent uuid[];
  anyone boolean;
  total int;           -- the streak with every day that can still be mended counted as mended
  held int;            -- the number that waits for the first of them
  settled boolean := true;
begin
  select * into s from streaks where gid = p_gid for update;
  if not found then return null; end if;
  select max(today) into latest from streak_day(p_gid, s.through);
  if latest is null then return s; end if; -- nobody left
  was := s;
  total := s.base;
  s.pend := '{}';
  for d in select generate_series(s.through + 1, latest, interval '1 day')::date loop
    select * into cur from streak_days where gid = p_gid and day = d;
    st := cur.state;
    select count(*) filter (where p.counted), coalesce(array_agg(p.user_id) filter (where p.counted and not p.studied), '{}'),
           coalesce(min(p.today) filter (where p.counted), min(p.today)), bool_or(p.studied and p.since <= d)
      into counts, absent, ended, anyone from streak_day(p_gid, d) p;

    if st = 'missed' then
      if not exists (select 1 from unnest(cur.absent) a where not exists (select 1 from studied_days t where t.user_id = a and t.day = d)) then
        st := 'complete'; -- finished offline, heard late
      end if;
    elsif st is null or st = 'still' then
      if (counts > 0 and absent = '{}') or (counts = 0 and anyone) then st := 'complete';
      elsif ended > d then st := case when counts = 0 or d <= s.started then 'still' else 'missed' end;
      end if;
    end if;
    if st is distinct from cur.state then
      insert into streak_days as x (gid, day, state, absent, stake)
      values (p_gid, d, st, case when st = 'missed' then absent else '{}' end, case when st = 'missed' then total else 0 end)
      on conflict (gid, day) do update set state = excluded.state, absent = excluded.absent, stake = excluded.stake;
    end if;

    if st = 'complete' then
      total := total + 1;
    elsif st = 'missed' then
      if total >= 2 and ended <= d + 2 and (select count(*) from streak_days
           where gid = p_gid and day in (d - 1, d - 2) and state in ('missed', 'repaired')) < 2 then
        held := coalesce(held, total);
        s.pend := s.pend || d;
      else
        total := 0;
        held := null;
        s.pend := '{}';
      end if;
    end if;

    settled := settled and st is not null and ended > d + 2;
    if settled then
      s.base := total;
      s.through := d;
    end if;
  end loop;
  s.n := coalesce(held, total);
  s.mended := total;
  if s is distinct from was then
    update streaks set through = s.through, base = s.base, n = s.n, mended = s.mended, pend = s.pend where gid = p_gid;
  end if;
  if s.n > was.n then
    insert into streak_people as p (user_id, best) select m.user_id, s.n from streak_day(p_gid, latest) m
    on conflict (user_id) do update set best = excluded.best where p.best < excluded.best;
  end if;
  return s;
end $$;

-- A player's streak, made on first use when it is their own. A circle's is made when its first member comes in.
create or replace function public.streak_of(p_user uuid) returns public.streaks
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  today date := season_day(p_user, pasture_now());
begin
  if streak_group(p_user) = p_user then
    insert into streaks (gid, user_id, started, through) values (p_user, p_user, today, today - 3) on conflict do nothing;
  end if;
  return streak_settle(streak_group(p_user));
end $$;

-- ---------------------------------------------------------------- studying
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
  perform streak_of(new.user_id);
  return null;
end $$;

-- Everything recorded before the triggers below existed. Running it again changes nothing.
create or replace function public.study_catch_up() returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into studied_days (user_id, day, at)
  select user_id, day, min(at) from (
    select user_id, day, created_at as at from daily_goal_completions
    union all select user_id, day, created_at from guided_session_completions
    union all select user_id, day, created_at from reading_log
    union all select user_id, season_day(user_id, completed_at), completed_at from day_completions
    union all select user_id, split_part(ref, ':', 2)::date, created_at from pasture_gifts
               where source = 'session' and ref like 'session:____-__-__:qc'
    union all select from_user, season_day(from_user, created_at), created_at from encouragements where kind = 'praying'
    union all select user_id, season_day(user_id, created_at), created_at from reflections where day_number is not null
  ) x group by user_id, day
  on conflict do nothing
$$;

-- ---------------------------------------------------------------- coming and going
-- Gives one streak the days and the number of another.
create or replace function public.streak_copy(p_from uuid, p_to uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from streaks where gid = p_to;
  insert into streaks (gid, circle_id, user_id, started, through, base, n, mended, pend)
  select p_to, (select id from circles where id = p_to), (select id from auth.users where id = p_to), started, through, base, n, mended, pend
    from streaks where gid = p_from;
  insert into streak_days (gid, day, state, absent, stake, by_user)
  select p_to, day, state, absent, stake, by_user from streak_days where gid = p_from;
$$;

-- The first in brings their own streak to a new circle. Everyone later joins the streak as it is, and hears nothing of its past.
create or replace function public.streak_on_join() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  today date := season_day(new.user_id, pasture_now());
begin
  if exists (select 1 from streaks where gid = new.circle_id) then
    insert into streak_people as p (user_id, roll, repair, mended, lost) values (new.user_id, today, today, today, today)
    on conflict (user_id) do update set roll = excluded.roll, repair = excluded.repair, mended = excluded.mended, lost = excluded.lost;
  else
    insert into streaks (gid, user_id, started, through) values (new.user_id, new.user_id, today, today - 3) on conflict do nothing;
    perform streak_settle(new.user_id); -- the days before today are judged as theirs
    perform streak_copy(new.user_id, new.circle_id);
  end if;
  insert into circle_fire_lights (user_id, circle_id, day)
  select user_id, new.circle_id, day from studied_days where user_id = new.user_id and day = today on conflict do nothing;
  perform streak_settle(new.circle_id);
  return null;
end $$;

-- Whoever leaves keeps the number, and the circle's goes on without them; an empty circle has none. (A deleted account or circle has nothing to keep.)
create or replace function public.streak_before_leave() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from auth.users where id = old.user_id) and (streak_settle(old.circle_id)).gid is not null then
    perform streak_copy(old.circle_id, old.user_id);
  end if;
  return old;
end $$;
create or replace function public.streak_after_leave() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from circle_members where circle_id = old.circle_id) then
    perform streak_settle(old.circle_id);
  else
    delete from streaks where gid = old.circle_id;
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------- the first day of this rule
-- "Day N together" as the Circle tab showed it: days in a row with a fire lit, and today on top.
create or replace function public.old_together(p_circle uuid, p_day date) returns int
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  run int := 0;
begin
  while exists (select 1 from circle_fire_lights where circle_id = p_circle and day = p_day - 1 - run) loop run := run + 1; end loop;
  return run + 1;
end $$;

-- Every circle starts from the number it sees, a player with no circle from their own, and everyone keeps their best. Bought
-- freezes become gifted repairs. Skips whoever has a streak, so running it again changes nothing.
create or replace function public.streak_begin() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform study_catch_up();
  -- each player's own days, as current_streak counted them: a frozen day holds the run and adds nothing
  create temp table own on commit drop as
    with days as (
      select user_id, day, bool_or(real) as real from (
        select user_id, day, true as real from studied_days union all select user_id, frozen_on, false from streak_freezes
      ) x where day <= season_day(user_id, pasture_now()) group by user_id, day
    ), runs as (
      select user_id, count(*) filter (where real)::int as n, max(day) as last
        from (select *, day - row_number() over (partition by user_id order by day)::int as island from days) i group by user_id, island
    )
    select user_id, max(n) as best, coalesce(max(n) filter (where last >= season_day(user_id, pasture_now()) - 1), 0) as n from runs group by user_id;

  with zone as (
    select circle_id, min(d) as lo, max(d) as hi from (
      select circle_id, season_day(user_id, pasture_now()) as d from circle_members) m group by circle_id
  ), made as (
    insert into streaks (gid, circle_id, started, through, base, n, mended)
    select circle_id, circle_id, hi, lo - 1, n, n, n
      from (select *, greatest(old_together(circle_id, lo), old_together(circle_id, hi)) as n from zone) z
    on conflict do nothing returning gid, through
  )
  insert into streak_days (gid, day, state)
  select distinct l.circle_id, l.day, 'complete' from circle_fire_lights l join made on gid = l.circle_id and l.day <= through;

  with me as (
    select u.id, season_day(u.id, pasture_now()) as today from auth.users u
     where not exists (select 1 from circle_members m where m.user_id = u.id)
  ), made as (
    insert into streaks (gid, user_id, started, through, base, n, mended)
    -- today, when it is done already, is in the old number: it must not be added again
    select id, id, today, case when t.day is null then today - 1 else today end, coalesce(own.n, 0), coalesce(own.n, 0), coalesce(own.n, 0)
      from me left join own on own.user_id = id left join studied_days t on t.user_id = id and t.day = today
    on conflict do nothing returning gid, through
  )
  insert into streak_days (gid, day, state)
  select s.user_id, s.day, 'complete' from studied_days s join made on gid = s.user_id and s.day <= through
  union all
  select f.user_id, f.frozen_on, 'repaired' from streak_freezes f join made on gid = f.user_id
   where not exists (select 1 from studied_days s where s.user_id = f.user_id and s.day = f.frozen_on);

  insert into streak_people (user_id, best, repairs, roll, mended)
  select u.id, greatest(coalesce(own.best, 0), coalesce(s.n, 0)), coalesce(b.banked, 0),
         case when s.user_id is not null then s.through else season_day(u.id, pasture_now()) - 1 end, season_day(u.id, pasture_now())
    from auth.users u left join own on own.user_id = u.id left join streak_freeze_bank b on b.user_id = u.id
    left join streaks s on s.gid = streak_group(u.id)
  on conflict do nothing;
  delete from streak_freeze_bank;
  drop table own;
end $$;
select public.streak_begin();

drop trigger if exists streak_goal on public.daily_goal_completions;
create trigger streak_goal after insert on public.daily_goal_completions for each row execute function public.streak_on_record();
drop trigger if exists streak_session on public.guided_session_completions;
create trigger streak_session after insert on public.guided_session_completions for each row execute function public.streak_on_record();
drop trigger if exists streak_reading on public.reading_log;
create trigger streak_reading after insert on public.reading_log for each row execute function public.streak_on_record();
drop trigger if exists streak_study_day on public.day_completions;
create trigger streak_study_day after insert on public.day_completions for each row execute function public.streak_on_record();
drop trigger if exists streak_prayer on public.pasture_gifts; -- "I prayed" on the wall is only known by the day in its gift's ref
create trigger streak_prayer after insert on public.pasture_gifts
  for each row when (new.source = 'session' and new.ref like 'session:____-__-__:qc') execute function public.streak_on_record();
drop trigger if exists streak_reflection on public.reflections;
create trigger streak_reflection after insert on public.reflections
  for each row when (new.day_number is not null) execute function public.streak_on_record();
drop trigger if exists streak_join on public.circle_members;
create trigger streak_join after insert on public.circle_members for each row execute function public.streak_on_join();
drop trigger if exists streak_leave on public.circle_members;
create trigger streak_leave before delete on public.circle_members for each row execute function public.streak_before_leave();
drop trigger if exists streak_left on public.circle_members;
create trigger streak_left after delete on public.circle_members for each row execute function public.streak_after_leave();
select public.study_catch_up(); -- what came in between the first look and the triggers

-- ---------------------------------------------------------------- the app
-- Everything the app shows of the streak, for the caller's own date. p_seen is the last day of each full-screen moment this phone
-- has shown ({first, roll, repair, mended, lost}); the answer's `seen` adds what other phones have.
--   people: everyone in the circle, me first, each with `counts` (the day waits for them, or they studied anyway) and `rest` (nothing
--           for three days: shown asleep, and not waited for). Neither: joined today.
--   in, of: how many are in, of those who count; the same for everyone who asks
--   last:   the last complete day in `n`     repair: the missed day to mend first, whether it was me, how many there are
--   fixed:  the last repair in `n`           lost:   the last missed day that ended a streak of 2 or more
-- Errors: 'not allowed'.
create or replace function public.streak_open(p_seen jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  s streaks;
  p streak_people;
  d date;
  broke date;
begin
  if uid is null then raise exception 'not allowed'; end if;
  s := streak_of(uid);
  d := season_day(uid, pasture_now());
  insert into streak_people as x (user_id, best, first, roll, repair, mended, lost)
  select uid, s.n, max(v::date) filter (where k = 'first'), max(v::date) filter (where k = 'roll'),
         max(v::date) filter (where k = 'repair'), max(v::date) filter (where k = 'mended'),
         max(v::date) filter (where k = 'lost')
    from (select key, case when value::date > d + 1 then (d + 1)::text else value end from jsonb_each_text(coalesce(p_seen, '{}'))) j(k, v)
  on conflict (user_id) do update set best = greatest(x.best, excluded.best), first = greatest(x.first, excluded.first),
    roll = greatest(x.roll, excluded.roll), repair = greatest(x.repair, excluded.repair), mended = greatest(x.mended, excluded.mended),
    lost = greatest(x.lost, excluded.lost)
  returning * into p;
  select coalesce(max(day), '-infinity') into broke from streak_days where gid = s.gid and state = 'missed' and day <> all (s.pend);
  return (
    select jsonb_build_object(
      'circle', s.circle_id is not null, 'day', d, 'n', s.n, 'best', p.best,
      'in', count(*) filter (where w.studied), 'of', count(*) filter (where w.counted or w.studied),
      'people', (select jsonb_agg(jsonb_build_object('id', q.user_id, 'name', f.display_name, 'in', q.studied, 'counts', q.counted or q.studied,
                          'rest', not (q.counted or q.studied) and q.since < d) order by q.user_id <> uid, q.joined, q.user_id)
                   from streak_day(s.gid, d) q left join profiles f on f.id = q.user_id))
    from streak_day(s.gid, d) w
  ) || jsonb_build_object(
    'full', exists (select 1 from streak_days where gid = s.gid and day = d and state = 'complete'),
    'days', coalesce((select jsonb_object_agg(day, state) from streak_days where gid = s.gid and state <> 'still'), '{}'),
    'last', (select max(day) from streak_days where gid = s.gid and state = 'complete' and day > broke and (s.pend = '{}' or day < s.pend[1])),
    'repair', case when s.pend <> '{}' then jsonb_build_object('day', s.pend[1], 'newest', s.pend[cardinality(s.pend)], 'count', cardinality(s.pend),
      'you', (select uid = any (absent) from streak_days where gid = s.gid and day = s.pend[1])) end,
    'fixed', (select jsonb_build_object('day', x.day, 'me', x.by_user is not distinct from uid, 'name', f.display_name)
                from streak_days x left join profiles f on f.id = x.by_user
               where x.gid = s.gid and x.state = 'repaired' and x.day > broke order by x.day desc limit 1),
    'lost', (select max(day) from streak_days where gid = s.gid and state = 'missed' and stake >= 2 and day <> all (s.pend)),
    'repairs', p.repairs, 'coins', coalesce((select coins from pasture_farms where user_id = uid), 0),
    'seen', jsonb_build_object('first', p.first, 'roll', p.roll, 'repair', p.repair, 'mended', p.mended, 'lost', p.lost));
end $$;

-- Mends one missed day of the caller's streak, or raises 'already mended' or 'too late'. Whoever comes second waits for the lock.
create or replace function public.streak_mend(p_user uuid, p_day date) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s streaks := streak_of(p_user);
begin
  if p_day = any (s.pend) then
    update streak_days set state = 'repaired', by_user = p_user where gid = s.gid and day = p_day;
    perform streak_settle(s.gid);
  elsif exists (select 1 from streak_days where gid = s.gid and day = p_day and state in ('repaired', 'complete')) then
    raise exception 'already mended';
  else
    raise exception 'too late';
  end if;
end $$;

-- Repairs with a gifted repair (coins go through pasture_commit). Repeating it after a lost answer takes nothing.
-- Errors: 'not allowed', 'already mended', 'too late', 'no repair'.
create or replace function public.repair_streak(p_day date) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  s streaks;
begin
  if uid is null then raise exception 'not allowed'; end if;
  s := streak_of(uid);
  if not exists (select 1 from streak_days where gid = s.gid and day = p_day and state = 'repaired' and by_user = uid) then
    perform streak_mend(uid, p_day);
    update streak_people set repairs = repairs - 1 where user_id = uid and repairs > 0;
    if not found then raise exception 'no repair'; end if;
  end if;
  return streak_open();
end $$;

-- A gift may carry repairs. They are held at once, at most two, and need no collecting; the rest of the gift waits for the farm.
create or replace function public.streak_on_gift() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into streak_people as p (user_id, repairs) values (new.user_id, least(2, (new.contents ->> 'repair')::int))
  on conflict (user_id) do update set repairs = least(2, p.repairs + excluded.repairs);
  if new.contents - 'repair' = '{}' then
    update pasture_gifts set claimed_at = pasture_now() where user_id = new.user_id and ref = new.ref;
  end if;
  return null;
end $$;
drop trigger if exists streak_gift on public.pasture_gifts;
create trigger streak_gift after insert on public.pasture_gifts
  for each row when (new.contents ? 'repair') execute function public.streak_on_gift();

-- ---------------------------------------------------------------- reminders (edge function daily-reminder)
-- `waiting`: the day waits for this player. `repair`: a missed day to tell of that they have not seen or been told of; the function
-- writes it to streak_people.pushed.
create or replace function public.streak_reminder(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s streaks := streak_of(p_user);
  d date := season_day(p_user, pasture_now());
  p streak_people;
begin
  insert into streak_people (user_id) values (p_user) on conflict do nothing;
  select * into p from streak_people where user_id = p_user;
  return (
    select jsonb_build_object('n', s.n, 'circle', count(*) filter (where counted or studied) > 1,
      'in', count(*) filter (where studied), 'of', count(*) filter (where counted or studied),
      'waiting', coalesce(bool_or(user_id = p_user and counted and not studied), false),
      'repair', (select max(x) from unnest(s.pend) x where x > greatest(p.repair, p.pushed, '-infinity')))
    from streak_day(s.gid, d));
end $$;

-- ---------------------------------------------------------------- what older apps call
-- The same number for everyone. p_today is no longer used.
create or replace function public.current_streak(p_user uuid default auth.uid(), p_today date default null)
returns int
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is not null and auth.uid() <> p_user then raise exception 'not allowed'; end if;
  return (streak_of(p_user)).n;
end $$;
create or replace function public.streak_at_risk(p_user uuid)
returns int
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare r jsonb := streak_reminder(p_user);
begin
  return case when (r ->> 'waiting')::boolean then (r ->> 'n')::int else 0 end;
end $$;
-- There are no freezes any more: none is free, and none is sold.
create or replace function public.use_streak_freeze()
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  return false;
end $$;
create or replace function public.redeem(p_item text)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  if p_item is distinct from 'streak_freeze' then raise exception 'unknown item'; end if;
  raise exception 'bank full';
end $$;

-- ---------------------------------------------------------------- the campfire
-- A flame burns when its member studied, so opening the app lights nothing. Says whether the caller's burns.
create or replace function public.light_circle_fire(p_day date) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := public.circle_caller(p_day);
  cid uuid := public.my_circle_id();
begin
  if cid is null then raise exception 'not allowed'; end if;
  return (select jsonb_build_object('lit', bool_or(user_id = uid and studied), 'inserted', false, 'count', count(*) filter (where studied))
            from streak_day(cid, p_day));
end $$;

-- As in 20261219120000_circle_fire.sql, for a member who has not studied.
create or replace function public.bleat_circle_member(p_to uuid, p_day date) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := public.circle_caller(p_day);
  cid uuid := public.my_circle_id();
  did boolean;
begin
  if cid is null or p_to is null or p_to = uid
     or not exists (select 1 from circle_members where circle_id = cid and user_id = p_to) then
    raise exception 'not allowed';
  end if;
  if exists (select 1 from studied_days where user_id = p_to and day = p_day) then raise exception 'already lit'; end if;
  insert into circle_bleats (from_user, to_user, circle_id, day) values (uid, p_to, cid, p_day) on conflict do nothing;
  did := found;
  return jsonb_build_object('inserted', did);
end $$;

-- As in 20261225120000_circle_wall.sql, but the streak is the shared one, a flame is a study, only your own has a time, and everyone
-- in the circle is a member, with `counts` and `rest` as in streak_open.
create or replace function public.circle_tonight(p_day date) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  uid uuid := public.circle_caller(p_day);
  cid uuid := public.my_circle_id();
  s streaks;
begin
  if cid is null then raise exception 'not allowed'; end if;
  s := streak_settle(cid);
  return jsonb_build_object(
    'circleId', cid,
    'memberCount', (select count(*) from circle_members where circle_id = cid),
    'streak', s.n,
    'members', coalesce((
      select jsonb_agg(m order by m.ord) from (
        select cm.user_id as "userId", p.display_name as "displayName", cm.joined_at as "joinedAt",
               (l.user_id is not null) as lit, case when cm.user_id = uid then l.at end as "litAt",
               w.counted or w.studied as counts, not (w.counted or w.studied) and w.since < p_day as rest,
               exists (select 1 from circle_bleats b where b.from_user = uid and b.to_user = cm.user_id and b.day = p_day) as nudged,
               row_number() over (order by (cm.user_id <> uid), cm.joined_at, cm.user_id) as ord
        from circle_members cm
        left join profiles p on p.id = cm.user_id
        left join studied_days l on l.user_id = cm.user_id and l.day = p_day
        join streak_day(cid, p_day) w on w.user_id = cm.user_id
        where cm.circle_id = cid
        order by ord
      ) m), '[]'::jsonb),
    'prayer', (
      select jsonb_build_object('id', r.id, 'body', r.body, 'userId', r.user_id, 'authorName', p.display_name,
        'prayedCount', (select count(*) from encouragements e where e.prayer_request_id = r.id and e.kind = 'praying'),
        'prayerUserIds', coalesce((select jsonb_agg(e.from_user order by e.created_at) from encouragements e
                                   where e.prayer_request_id = r.id and e.kind = 'praying'), '[]'::jsonb),
        'newCount', (select count(*) from prayer_requests r2
                     where r2.circle_id = cid and r2.user_id <> uid and r2.answered_at is null
                       and not exists (select 1 from prayer_reports rp where rp.request_id = r2.id and rp.user_id = uid)
                       and not exists (
                       select 1 from encouragements e2 where e2.prayer_request_id = r2.id and e2.from_user = uid and e2.kind = 'praying')))
      from prayer_requests r left join profiles p on p.id = r.user_id
      where r.circle_id = cid and r.user_id <> uid and r.answered_at is null
        and not exists (select 1 from prayer_reports rp where rp.request_id = r.id and rp.user_id = uid)
        and not exists (
        select 1 from encouragements e where e.prayer_request_id = r.id and e.from_user = uid and e.kind = 'praying')
      order by r.created_at desc limit 1),
    'praise', (
      select jsonb_build_object('id', r.id, 'body', r.body, 'userId', r.user_id, 'authorName', p.display_name,
        'cheerCount', (select count(*) from encouragements e where e.prayer_request_id = r.id and e.kind = 'heart'),
        'cheered', exists (select 1 from encouragements e where e.prayer_request_id = r.id and e.kind = 'heart' and e.from_user = uid))
      from prayer_requests r left join profiles p on p.id = r.user_id
      where r.circle_id = cid and r.user_id <> uid and r.answered_at is not null
        and not exists (select 1 from prayer_reports rp where rp.request_id = r.id and rp.user_id = uid)
      order by r.answered_at desc limit 1)
  );
end $$;

-- ---------------------------------------------------------------- the farm
delete from public.pasture_prices where kind = 'one' and k = 'freeze';
-- Mirrors packages/pasture/src/prices.js; a Jest test (pasture-prices.test.ts) keeps them in sync.
insert into public.pasture_prices (kind, k, price, sell, chapter) values
  ('one', 'repair', 300, null, 1)
on conflict (kind, k) do update set price = excluded.price, sell = excluded.sell, chapter = excluded.chapter;

-- What the app gets from both pasture functions: as in 20261225150000_seasons.sql without the freezes, so an older app takes its
-- freeze off the market.
create or replace function public.pasture_view(f public.pasture_farms, p_ok boolean) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  with waiting as (
    select g.*, g.contents - array['mixed', 'good', 'rich', 'tree', 'coins'] = '{}' as plain
      from pasture_gifts g where g.user_id = f.user_id and g.claimed_at is null order by g.created_at, g.ref limit 100
  )
  select jsonb_build_object(
    'ok', p_ok, 'rev', f.rev, 'state', case when p_ok and f.rev > 0 then null else f.state end, 'tz', f.tz,
    'now', floor(extract(epoch from pasture_now()) * 1000)::bigint,
    'offset', extract(epoch from (pasture_now() at time zone f.tz) - (pasture_now() at time zone 'UTC'))::int,
    'goals', least(3, (select count(*) from daily_goal_completions g
                        where g.user_id = f.user_id and g.day = date '1970-01-01' + pasture_day(f.tz)))::int,
    'gifts', coalesce((select jsonb_agg(jsonb_build_object('id', g.ref, 'from', g.source, 'c', g.contents) order by g.created_at, g.ref)
                         from waiting g where g.plain), '[]'),
    'pieces', coalesce((select jsonb_agg(jsonb_build_object('id', g.ref, 'from', g.source, 'c', g.contents) order by g.created_at, g.ref)
                          from waiting g where not g.plain), '[]'),
    'clothes', jsonb_build_object(
      'have', coalesce((select jsonb_agg(s.kind || ':' || s.id order by s.source <> 'first', s.created_at, s.kind, s.id)
                          from sheep_clothes s where s.user_id = f.user_id), '[]'),
      'free', not exists (select 1 from sheep_clothes s where s.user_id = f.user_id and s.source = 'gift')))
$$;

-- Saves the farm. As in 20261225140000_sheep_clothes.sql, without the freeze and with one new event:
--   {t: 'repair', id, c}   mends the missed day `id` of the caller's streak. In this transaction or not at all: whoever comes second
--                          pays nothing. The coins never count against `earned`.
-- Errors: 'not allowed', 'no farm', 'bad state', 'bad day', 'bad event', 'bad price', 'bad coins', 'bad chapter', 'already mended',
-- 'too late'.
create or replace function public.pasture_commit(p_rev int, p_state jsonb, p_events jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  f pasture_farms;
  e jsonb;
  t text;
  c int;
  n int;
  m int;
  p pasture_prices;
  bal int;
  won int;
  cans int;
  old jsonb;
  new_day int;
  new_fd int;
  new_ch int;
  seen text[] := '{}';
  id text;
  stock jsonb;
  item text;
  gift jsonb;
  goals int[] := array[80, 900, 6000, 20000];      -- A.E.goal
  sizes int[] := array[30, 45, 70, 100, 130];      -- A.E.ordBase
begin
  if uid is null then raise exception 'not allowed'; end if;
  select * into f from pasture_farms where user_id = uid for update;
  if not found then raise exception 'no farm'; end if;
  if f.rev <> p_rev then return pasture_view(f, false); end if;
  if jsonb_typeof(p_state) is distinct from 'object' or pg_column_size(p_state) > 262144
     or jsonb_typeof(coalesce(p_events, '[]')) <> 'array' or jsonb_array_length(coalesce(p_events, '[]')) > 300 then
    raise exception 'bad state';
  end if;
  new_day := (p_state->>'day')::int;
  new_fd := (p_state->>'fd')::int;
  new_ch := (p_state->>'ch')::int;
  old := coalesce(f.state, '{}');

  -- Time: the farm may only move forward, one day for each real dawn, and never past today.
  if new_fd is null or new_day is null or new_fd < f.farm_day or new_fd > pasture_day(f.tz)
     or new_day - f.day <> new_fd - f.farm_day then
    raise exception 'bad day';
  end if;

  bal := f.coins;
  won := f.earned;
  cans := coalesce((old->>'can')::int, 0);
  for e in select * from jsonb_array_elements(coalesce(p_events, '[]')) loop
    t := e->>'t';
    c := (e->>'c')::int;
    n := coalesce((e->>'n')::int, 1);
    if t is null or c is null or c < 0 or (c = 0 and t not in ('gift', 'wear')) or n < 1 or n > 999 then raise exception 'bad event'; end if;

    if t = 'gift' then
      -- Marked in this transaction: a gift is claimed exactly when the farm that holds it is saved, and never again.
      update pasture_gifts g set claimed_at = pasture_now()
       where g.user_id = uid and g.ref = e->>'id' and g.claimed_at is null returning g.contents into gift;
      if not found then raise exception 'bad event'; end if;
      if c <> coalesce((gift->>'coins')::int, 0) then raise exception 'bad price'; end if;
      bal := bal + c;

    elsif t = 'wear' then
      -- Tabitha: at the price of the shop, or 0 for the one thing from chapter 1 (no dye) that is on the house. Never twice: the keys of
      -- sheep_clothes let one row in for each thing, and one present for each player. Written in this transaction, or not at all.
      select * into p from pasture_prices where kind = 'wear' and pasture_prices.k = e->>'k';
      if p.price is null or p.chapter > new_ch then raise exception 'bad event'; end if;
      if c = 0 then
        if p.chapter <> 1 or p.k like 'wool:%' then raise exception 'bad price'; end if;
      elsif c <> p.price then
        raise exception 'bad price';
      end if;
      bal := bal - c;
      if bal < 0 then raise exception 'bad coins'; end if;
      perform first_wool(uid, (select sheep_look ->> 'wool' from profiles where profiles.id = uid));
      insert into sheep_clothes (user_id, kind, id, source)
      values (uid, split_part(p.k, ':', 1), split_part(p.k, ':', 2), case when c = 0 then 'gift' else 'shop' end)
      on conflict do nothing;
      if not found then raise exception 'bad event'; end if;

    elsif t = 'sale' then
      -- Barnaby's haul: at most what was in the box (or already on his way) at the last save, at market price. One a save.
      if 'sale' = any (seen) then raise exception 'bad event'; end if;
      seen := seen || 'sale'::text;
      stock := coalesce(old->'box', '{}');
      m := 0;
      for item, id in select * from jsonb_each_text(e->'box') loop
        select * into p from pasture_prices where kind = 'crop' and pasture_prices.k = item;
        if p.sell is null or id::int < 1
           or id::int > coalesce((stock->>item)::int, 0) + coalesce((old->'report'->'box'->>item)::int, 0) then
          raise exception 'bad event';
        end if;
        m := m + id::int * p.sell;
      end loop;
      if m <> c or (new_fd = f.farm_day and jsonb_typeof(old->'report') is distinct from 'object') then
        raise exception 'bad price';
      end if;
      bal := bal + c;
      won := won + c;

    elsif t = 'order' then
      -- Hattie: three a farm day, each once, half over market price. Size grows with the chapter.
      id := (e->>'d') || ':' || (e->>'i');
      if (e->>'d')::int not between f.day and new_day or (e->>'i')::int not between 0 and 2
         or id = any (seen) or old->'orders' ? id then
        raise exception 'bad event';
      end if;
      seen := seen || id;
      select * into p from pasture_prices where kind = 'crop' and pasture_prices.k = e->>'k';
      if p.sell is null or c <> round(p.sell * n * 1.5)
         or n not in (select greatest(1, round(s::numeric / p.sell)) from unnest(sizes[f.chapter:new_ch]) s) then
        raise exception 'bad price';
      end if;
      bal := bal + c;
      won := won + c;

    else
      if t = 'seed' then
        select * into p from pasture_prices where kind = 'crop' and pasture_prices.k = e->>'k';
        if n > 24 or p.chapter > new_ch then raise exception 'bad event'; end if;
      elsif t = 'tool' then
        if e->>'k' = 'can' then cans := cans + 1; end if;
        select * into p from pasture_prices
         where kind = 'tool' and pasture_prices.k = case when e->>'k' = 'can' then 'can' || cans else e->>'k' end;
      elsif t = 'piece' or t = 'mat' then
        select * into p from pasture_prices where kind = t and pasture_prices.k = e->>'k';
      elsif t in ('bread', 'hen', 'coop', 'repair') then
        select * into p from pasture_prices where kind = 'one' and pasture_prices.k = t;
      else
        raise exception 'bad event';
      end if;
      if t <> 'seed' then n := 1; end if;
      if p.price is null or c <> p.price * n then raise exception 'bad price'; end if;
      bal := bal - c;
      if bal < 0 then raise exception 'bad coins'; end if;
      if t = 'repair' then perform streak_mend(uid, (e->>'id')::date); end if;
    end if;
  end loop;

  if bal is distinct from (p_state->>'coins')::int or won is distinct from (p_state->>'earned')::int then
    raise exception 'bad coins';
  end if;
  if new_ch is null or new_ch < f.chapter or new_ch > 1 + (select count(*) from unnest(goals) g where g <= won) then
    raise exception 'bad chapter';
  end if;

  update pasture_farms
     set state = p_state, rev = rev + 1, coins = bal, earned = won, chapter = new_ch, day = new_day, farm_day = new_fd,
         updated_at = pasture_now()
   where user_id = uid returning * into f;
  return pasture_view(f, true);
end $$;

-- ---------------------------------------------------------------- who may call what
revoke all on function public.streak_group(uuid) from public, anon, authenticated;
revoke all on function public.streak_day(uuid, date) from public, anon, authenticated;
revoke all on function public.streak_settle(uuid) from public, anon, authenticated;
revoke all on function public.streak_of(uuid) from public, anon, authenticated;
revoke all on function public.streak_on_record() from public, anon, authenticated;
revoke all on function public.study_catch_up() from public, anon, authenticated;
revoke all on function public.streak_copy(uuid, uuid) from public, anon, authenticated;
revoke all on function public.streak_on_join() from public, anon, authenticated;
revoke all on function public.streak_before_leave() from public, anon, authenticated;
revoke all on function public.streak_after_leave() from public, anon, authenticated;
revoke all on function public.old_together(uuid, date) from public, anon, authenticated;
revoke all on function public.streak_begin() from public, anon, authenticated;
revoke all on function public.streak_mend(uuid, date) from public, anon, authenticated;
revoke all on function public.streak_on_gift() from public, anon, authenticated;
revoke all on function public.streak_reminder(uuid) from public, anon, authenticated;
grant execute on function public.streak_reminder(uuid) to service_role;
revoke all on function public.streak_open(jsonb) from public, anon;
grant execute on function public.streak_open(jsonb) to authenticated;
revoke all on function public.repair_streak(date) from public, anon;
grant execute on function public.repair_streak(date) to authenticated;
