-- Smaller rewards, and seeds for the time spent reading instead of for the first chapter. What was given before stays given:
-- the refs are the same, so nothing is paid a second time.
--   a goal, a daily quest, a crate, a lesson, a reflection, a prayer: 1 mixed seed each
--   a weekly quest: 5 mixed seeds; "read 5 days": 1 seed of the chapter's best crop. Nothing more for all three.
--   reading: `reading_tick`, below
-- Amounts mirror apps/mobile/src/lib/rewards.ts (a Jest test keeps them in sync).

-- The first lesson says its own name when it lands on the farm.
alter table public.pasture_gifts drop constraint if exists pasture_gifts_source_check;
alter table public.pasture_gifts add constraint pasture_gifts_source_check
  check (source in ('goal', 'session', 'reading', 'quest', 'reflection', 'weekly', 'old', 'season', 'lesson'));
create or replace function public.grant_onboarding_seeds(uid uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform give_gift(uid, 'lesson', 'onboarding-lesson', '{"mixed": 1}');
end $$;

-- ---------------------------------------------------------------- crates and weekly quests
-- Opens one crate. As in 20261225130000_pasture_gifts.sql, but every crate holds 1 mixed seed.
create or replace function public.claim_quest_crate(p_day date, p_tier int, p_done int)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  need int;
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_tier = 0 then need := 2;
  elsif p_tier = 1 then need := 4;
  elsif p_tier = 2 then need := 5;
  else raise exception 'bad tier'; end if;
  if p_day is null or p_day < current_date - 7 or p_day > current_date + 1 then raise exception 'bad day'; end if;
  if coalesce(p_done, 0) < need then raise exception 'crate not ready'; end if;

  insert into quest_crate_claims (user_id, day, tier) values (uid, p_day, p_tier) on conflict do nothing;
  if not found then return 0; end if;
  return give_gift(uid, 'quest', 'crate:' || p_day || ':' || p_tier, '{"mixed": 1}')::int;
end $$;

-- As in 20261225130000_pasture_gifts.sql, with the new amounts and without the prize for all three.
-- Returns this week's {week, n}: how far each quest is. Errors: 'not allowed'.
create or replace function public.claim_weekly_quests() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  tz text;
  this_week date;
  w date;
  n jsonb;
  goal record;
begin
  if uid is null then raise exception 'not allowed'; end if;
  tz := home_tz(uid);
  this_week := quest_week((now() at time zone tz)::date, now(), tz);
  foreach w in array array[this_week - 7, this_week] loop
    n := weekly_progress(uid, w);
    for goal in select * from (values
      ('read-word', 5, '{"rich": 1}'::jsonb), ('pray', 3, '{"mixed": 5}'), ('circle-fire', 5, '{"mixed": 5}')) g(id, target, gift) loop
      if (n ->> goal.id)::int >= goal.target then
        perform give_gift(uid, 'weekly', 'weekly:' || w || ':' || goal.id, goal.gift);
      end if;
    end loop;
  end loop;
  return jsonb_build_object('week', this_week, 'n', n);
end $$;

-- ---------------------------------------------------------------- reading: time instead of chapters
-- Records a finished chapter. As in 20261225130000_pasture_gifts.sql, but it gives nothing: always returns 0.
create or replace function public.complete_reading(p_day date, p_book text, p_chapter int, p_plan text default null, p_plan_day int default null)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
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

  return 0;
end $$;

-- Nor does a finished study day.
drop trigger if exists trg_seed_day on public.day_completions;
drop function if exists public.seed_on_day_completed();

-- When a player was reading, by the local day on the phone. `away_secs` is the part that came in late, from a phone without a
-- connection. The moments themselves are kept, not only their sum: two phones reading at once are the same moments.
create table if not exists public.reading_days (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  spans tstzmultirange not null default '{}',
  away_secs numeric not null default 0,
  primary key (user_id, day)
);
alter table public.reading_days enable row level security;
drop policy if exists reading_days_read_own on public.reading_days;
create policy reading_days_read_own on public.reading_days for select using (user_id = auth.uid());
-- No insert/update/delete policies on purpose: only reading_tick writes.

create or replace function public.span_secs(p tstzmultirange) returns numeric
language sql immutable set search_path = public, pg_temp as $$
  select coalesce(sum(extract(epoch from upper(r) - lower(r))), 0) from unnest(p) r
$$;
revoke all on function public.span_secs(tstzmultirange) from public, anon, authenticated;

-- The reader is open and in use. p_spans: when, as [[from, to], ...] in seconds before now, so the phone's clock need not be right.
-- What lies within the last 40 seconds is a live tick and counts from the tick before it. Anything older was kept by a phone
-- without a connection: at most 60 minutes of it a day. No moment ever counts twice, on any phone or for any day.
-- Gives 1 mixed seed at 3 minutes, 1 at 15 and 1 for every 30 after that, at most 6 a day, each once.
-- Returns {secs: read that day, gave: seeds given now}. Errors: 'not allowed', 'bad day', 'bad span'.
-- shortcut: that the player really reads is the phone's word, as for goals. Upgrade it before farms are shared or compared.
create or replace function public.reading_tick(p_day date, p_spans jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  t timestamptz := pasture_now();
  live constant interval := '40 seconds';
  opens timestamptz := (p_day::timestamp at time zone 'UTC') - interval '14 hours'; -- the day's first moment anywhere on Earth
  whole tstzrange;
  taken tstzmultirange;
  mine tstzmultirange;
  fresh tstzmultirange;
  span tstzrange;
  away numeric;
  secs numeric;
  gave int := 0;
  s jsonb;
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_day is null or t < opens or p_day < (t at time zone 'UTC')::date - 7 then raise exception 'bad day'; end if;
  if jsonb_typeof(p_spans) is distinct from 'array' or jsonb_array_length(p_spans) > 300 then raise exception 'bad span'; end if;
  whole := tstzrange(opens, least(t, opens + interval '50 hours')); -- and its last

  perform pg_advisory_xact_lock(hashtextextended('reading_tick:' || uid, 0)); -- two phones at once
  insert into reading_days (user_id, day) values (uid, p_day) on conflict do nothing;
  select spans, away_secs into mine, away from reading_days where user_id = uid and day = p_day;
  select coalesce(range_agg(r), '{}') into taken from reading_days d, unnest(d.spans) r where d.user_id = uid and d.day >= p_day - 2;

  for s in select * from jsonb_array_elements(p_spans) loop
    if jsonb_typeof(s) is distinct from 'array' or jsonb_typeof(s->0) is distinct from 'number' or jsonb_typeof(s->1) is distinct from 'number'
       or (s->>1)::numeric < 0 or (s->>0)::numeric > 864000 or (s->>0)::numeric - (s->>1)::numeric < 1 then
      raise exception 'bad span';
    end if;
    span := tstzrange(t - (s->>0)::numeric * interval '1 second', t - (s->>1)::numeric * interval '1 second') * whole;
    if isempty(span) then continue; end if;
    if lower(span) >= t - live then
      -- from the last tick, so a slow answer leaves no hole
      if upper(taken) >= t - live and upper(taken) < lower(span) then span := tstzrange(upper(taken), upper(span)); end if;
      fresh := tstzmultirange(span) - taken;
    else
      fresh := tstzmultirange(span) - taken;
      if span_secs(fresh) > 3600 - away then
        span := tstzrange(lower(span), lower(span) + (3600 - away) * interval '1 second');
        fresh := tstzmultirange(span) - taken;
      end if;
      away := away + span_secs(fresh);
    end if;
    mine := mine + fresh;
    taken := taken + fresh;
  end loop;
  update reading_days set spans = mine, away_secs = away where user_id = uid and day = p_day;

  secs := span_secs(mine);
  for i in 1 .. case when secs < 180 then 0 when secs < 900 then 1 else least(6, 2 + floor((secs - 900) / 1800))::int end loop
    gave := gave + give_gift(uid, 'reading', 'minutes:' || p_day || ':' || i, '{"mixed": 1}')::int;
  end loop;
  return jsonb_build_object('secs', floor(secs)::int, 'gave', gave);
end $$;
revoke all on function public.reading_tick(date, jsonb) from public, anon;
grant execute on function public.reading_tick(date, jsonb) to authenticated;
