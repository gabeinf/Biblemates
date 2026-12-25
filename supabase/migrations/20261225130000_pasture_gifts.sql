-- Rewards go to the pasture. Everything the app pays is now a gift for the farm (pasture_gifts) instead of rows in
-- seed_ledger: mixed seeds, a good or a rich packet, or a tree sapling. The farm collects gifts through pasture_commit.
--
-- A gift is paid once because its ref is unique per player, and collected once because pasture_commit marks it claimed in
-- the same transaction that saves the farm. Nothing else may write pasture_gifts.
-- What the packets hold (which crop) is worked out by the farm from the gift's ref: packages/pasture `giftPacket`.
-- shortcut: as before, the client reports that a goal, session, chapter or crate was finished, and what stands in the bag is
-- the client's word (see 20261224120000_pasture.sql). Upgrade both before farms are shared or compared.
--
-- seed_ledger, redeem() and streak_freeze_bank stay, so versions of the app from before this change keep working.

create table if not exists public.pasture_gifts (
  user_id uuid not null references auth.users on delete cascade,
  ref text not null,
  source text not null check (source in ('goal', 'session', 'reading', 'quest', 'reflection', 'weekly', 'old')),
  -- any of {"mixed": n, "good": n, "rich": n, "tree": n, "coins": n}
  contents jsonb not null check (jsonb_typeof(contents) = 'object'),
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  primary key (user_id, ref)
);
create index if not exists pasture_gifts_waiting on public.pasture_gifts (user_id, created_at) where claimed_at is null;
alter table public.pasture_gifts enable row level security;
drop policy if exists pasture_gifts_read_own on public.pasture_gifts;
create policy pasture_gifts_read_own on public.pasture_gifts for select using (user_id = auth.uid());
-- No insert/update/delete policies on purpose: only the functions below write.

-- Gives once per player and ref, and says whether it did. What the old ledger already paid is never paid again as a gift.
create or replace function public.give_gift(p_user uuid, p_source text, p_ref text, p_contents jsonb) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from seed_ledger l where l.user_id = p_user and (l.ref = p_ref or l.reason || ':' || l.ref = p_ref)) then
    return false;
  end if;
  insert into pasture_gifts (user_id, source, ref, contents) values (p_user, p_source, p_ref, p_contents)
  on conflict (user_id, ref) do nothing;
  return found;
end $$;
revoke all on function public.give_gift(uuid, text, text, jsonb) from public, anon, authenticated;

create or replace function public.home_tz(p_user uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select timezone from notification_prefs where user_id = p_user), 'America/New_York')
$$;
revoke all on function public.home_tz(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- the functions that paid seeds, now giving gifts
-- They keep their names, arguments and errors, and return how many packets they gave (0 on a repeat).

-- Finishes one goal. See 20261219130000_daily_goals.sql.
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
  return give_gift(uid, 'goal', 'goal:' || p_day || ':' || p_goal, '{"mixed": 1}')::int;
end $$;

-- Finishes a session. See 20261220120000_guided_sessions.sql. Returns {inserted, seeds}: seeds are mixed seeds given.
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
    if found then paid := give_gift(uid, 'goal', 'goal:' || p_day || ':' || goal, '{"mixed": 1}')::int; end if;
  else
    paid := give_gift(uid, 'session', 'session:' || p_day || ':' || p_session, '{"mixed": 1}')::int;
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

-- "I prayed" on the prayer wall. See 20261219120000_circle_fire.sql. It finishes the Circle's daily quest, so it gives that
-- quest's seed: the same ref as the prayer session (qc), so the two together give one a day.
create or replace function public.pray_for_request(p_request uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r prayer_requests;
  did boolean;
begin
  if uid is null then raise exception 'not allowed'; end if;
  select * into r from prayer_requests where id = p_request;
  if r.id is null or r.user_id = uid or not public.is_circle_member(r.circle_id) then raise exception 'not allowed'; end if;
  insert into encouragements (circle_id, from_user, to_user, kind, prayer_request_id)
  values (r.circle_id, uid, r.user_id, 'praying', r.id) on conflict do nothing;
  did := found;
  -- shortcut: this day is by the saved time zone, a session's by the phone. While travelling the two can differ once and
  -- give one mixed seed more; take the day from the phone here too if that ever matters.
  if did then
    perform give_gift(uid, 'session', 'session:' || (now() at time zone home_tz(uid))::date || ':qc', '{"mixed": 1}');
  end if;
  return jsonb_build_object('inserted', did,
    'count', (select count(*) from encouragements where prayer_request_id = r.id and kind = 'praying'));
end $$;

-- Records a finished chapter. See 20261221120000_notifications_nudges.sql. Only the first chapter of a day gives a seed.
create or replace function public.complete_reading(p_day date, p_book text, p_chapter int, p_plan text default null, p_plan_day int default null)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  logged boolean;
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
  logged := found;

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

  -- An earlier chapter of that day was paid: as a gift (same ref) or, before gifts, in the ledger.
  if not logged or (select count(*) from reading_log where user_id = uid and day = p_day) > 1 then return 0; end if;
  return give_gift(uid, 'reading', 'read:' || p_day, '{"mixed": 1}')::int;
end $$;

-- Opens one crate. See 20261218120000_quest_crates.sql. The contents mirror CRATE_GIFTS in apps/mobile/src/lib/rewards.ts.
create or replace function public.claim_quest_crate(p_day date, p_tier int, p_done int)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  need int;
  gift jsonb;
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_tier = 0 then need := 2; gift := '{"mixed": 1}';
  elsif p_tier = 1 then need := 4; gift := '{"mixed": 2}';
  elsif p_tier = 2 then need := 5; gift := '{"good": 1}';
  else raise exception 'bad tier'; end if;
  if p_day is null or p_day < current_date - 7 or p_day > current_date + 1 then raise exception 'bad day'; end if;
  if coalesce(p_done, 0) < need then raise exception 'crate not ready'; end if;

  insert into quest_crate_claims (user_id, day, tier) values (uid, p_day, p_tier) on conflict do nothing;
  if not found then return 0; end if;
  if not give_gift(uid, 'quest', 'crate:' || p_day || ':' || p_tier, gift) then return 0; end if;
  return coalesce((gift ->> 'mixed')::int, 1);
end $$;

-- A finished study day is a reading: it shares the day's one reading seed with complete_reading.
create or replace function public.seed_on_day_completed() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform give_gift(new.user_id, 'reading', 'read:' || (now() at time zone home_tz(new.user_id))::date, '{"mixed": 1}');
  return new;
end $$;

-- The first reflection shared on a study day.
create or replace function public.seed_on_reflection() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.day_number is not null and new.circle_study_id is not null and new.visibility = 'circle' then
    perform give_gift(new.user_id, 'reflection', 'reflection:' || new.circle_study_id || ':' || new.day_number, '{"mixed": 1}');
  end if;
  return new;
end $$;

-- The first lesson, done before there was an account.
create or replace function public.grant_onboarding_seeds(uid uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform give_gift(uid, 'reading', 'onboarding-lesson', '{"mixed": 1}');
end $$;

-- ---------------------------------------------------------------- weekly quests
-- The Sunday whose 6 PM began the week a record belongs to (mirrors weekKey in apps/mobile/src/lib/quests.ts). A record of a
-- Sunday that came in on another day (played offline) counts for the week that was ending.
create or replace function public.quest_week(p_day date, p_at timestamptz, p_tz text) returns date
language sql stable set search_path = public, pg_temp as $$
  select p_day - case
    when extract(dow from p_day) > 0 then extract(dow from p_day)::int
    when (p_at at time zone p_tz)::date = p_day and extract(hour from p_at at time zone p_tz) >= 18 then 0
    else 7 end
$$;
revoke all on function public.quest_week(date, timestamptz, text) from public, anon, authenticated;

-- How far a player is in one week, in days, from what the server recorded. Ids and targets mirror WEEKLY_QUESTS in quests.ts.
create or replace function public.weekly_progress(p_user uuid, p_week date) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with tz as (select home_tz(p_user) z),
  done as (
    select 'read-word' q, day, created_at at_ from reading_log where user_id = p_user and day >= p_week
    union all
    select 'read-word', day, created_at from guided_session_completions
     where user_id = p_user and session_id in ('read', 'q0') and day >= p_week
    union all
    select 'read-word', (completed_at at time zone z)::date, completed_at from day_completions, tz
     where user_id = p_user and completed_at >= p_week
    union all
    select 'pray', day, created_at from guided_session_completions
     where user_id = p_user and session_id = 'qc' and day >= p_week
    union all
    select 'pray', (created_at at time zone z)::date, created_at from encouragements, tz
     where from_user = p_user and kind = 'praying' and created_at >= p_week
    union all
    -- a prayer still counts after its author deletes the post: the day's gift stays
    select 'pray', split_part(ref, ':', 2)::date, created_at from pasture_gifts
     where user_id = p_user and ref like 'session:%:qc' and created_at >= p_week
    union all
    select 'circle-fire', day, lit_at from circle_fire_lights where user_id = p_user and day >= p_week
  )
  select jsonb_build_object(
    'read-word', count(distinct day) filter (where q = 'read-word'),
    'pray', count(distinct day) filter (where q = 'pray'),
    'circle-fire', count(distinct day) filter (where q = 'circle-fire'))
  from done, tz where quest_week(day, at_, z) = p_week
$$;
revoke all on function public.weekly_progress(uuid, date) from public, anon, authenticated;

-- Gives what the caller's weekly quests have earned, this week and the one before (so Sunday evening takes nothing away),
-- once per quest and week. Takes no arguments: there is nothing to tamper with. Returns this week's {week, n, tree}: how far each quest
-- is, and whether all three give a sapling.
-- Errors: 'not allowed'.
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
  perform pg_advisory_xact_lock(hashtextextended('weekly_quests:' || uid, 0)); -- the count of saplings below must not race
  tz := home_tz(uid);
  this_week := quest_week((now() at time zone tz)::date, now(), tz);
  foreach w in array array[this_week - 7, this_week] loop
    n := weekly_progress(uid, w);
    for goal in select * from (values ('read-word', 5), ('pray', 3), ('circle-fire', 5)) g(id, target) loop
      if (n ->> goal.id)::int >= goal.target then
        perform give_gift(uid, 'weekly', 'weekly:' || w || ':' || goal.id, '{"rich": 5}');
      end if;
    end loop;
    if (select count(*) from pasture_gifts where user_id = uid
         and ref in ('weekly:' || w || ':read-word', 'weekly:' || w || ':pray', 'weekly:' || w || ':circle-fire')) = 3 then
      perform give_gift(uid, 'weekly', 'weekly:' || w || ':all',
        case when (select count(*) from pasture_gifts where user_id = uid and contents ? 'tree') < 6
             then '{"tree": 1}'::jsonb else '{"rich": 5}'::jsonb end);
    end if;
  end loop;
  return jsonb_build_object('week', this_week, 'n', n, 'tree',
    (select count(*) from pasture_gifts where user_id = uid and contents ? 'tree' and ref <> 'weekly:' || this_week || ':all') < 6);
end $$;
revoke all on function public.claim_weekly_quests() from public, anon;
grant execute on function public.claim_weekly_quests() to authenticated;

-- ---------------------------------------------------------------- the farm collects
-- Lydia sells the streak freeze now. Same limit of 2 (streak_freeze_bank). The price mirrors packages/pasture/src/prices.js.
insert into public.pasture_prices (kind, k, price, sell, chapter) values
  ('one', 'freeze', 150, null, 1)
on conflict (kind, k) do update set price = excluded.price, sell = excluded.sell, chapter = excluded.chapter;

-- What the app gets from both pasture functions: now also the waiting gifts, oldest first (100 at a time: a save carries at
-- most 300 events), and the streak freezes held.
create or replace function public.pasture_view(f public.pasture_farms, p_ok boolean) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'ok', p_ok, 'rev', f.rev, 'state', case when p_ok and f.rev > 0 then null else f.state end, 'tz', f.tz,
    'now', floor(extract(epoch from pasture_now()) * 1000)::bigint,
    'offset', extract(epoch from (pasture_now() at time zone f.tz) - (pasture_now() at time zone 'UTC'))::int,
    'goals', least(3, (select count(*) from daily_goal_completions g
                        where g.user_id = f.user_id and g.day = date '1970-01-01' + pasture_day(f.tz)))::int,
    'gifts', coalesce((select jsonb_agg(jsonb_build_object('id', g.ref, 'from', g.source, 'c', g.contents) order by g.created_at, g.ref)
                         from (select * from pasture_gifts where user_id = f.user_id and claimed_at is null
                                order by created_at, ref limit 100) g), '[]'),
    'freezes', coalesce((select banked from streak_freeze_bank b where b.user_id = f.user_id), 0))
$$;

-- Saves the farm. As in 20261224120000_pasture.sql, plus two events:
--   {t: 'gift', id, c}   collects a waiting gift of the caller. c is the coins in it: they never count toward chapters.
--   {t: 'freeze', c}     buys a streak freeze, at most 2 held.
-- Errors: 'not allowed', 'no farm', 'bad state', 'bad day', 'bad event', 'bad price', 'bad coins', 'bad chapter'.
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
    if t is null or c is null or c < 0 or (c = 0 and t <> 'gift') or n < 1 or n > 999 then raise exception 'bad event'; end if;

    if t = 'gift' then
      -- Marked in this transaction: a gift is claimed exactly when the farm that holds it is saved, and never again.
      update pasture_gifts g set claimed_at = pasture_now()
       where g.user_id = uid and g.ref = e->>'id' and g.claimed_at is null returning g.contents into gift;
      if not found then raise exception 'bad event'; end if;
      if c <> coalesce((gift->>'coins')::int, 0) then raise exception 'bad price'; end if;
      bal := bal + c;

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
      elsif t in ('bread', 'hen', 'coop', 'freeze') then
        select * into p from pasture_prices where kind = 'one' and pasture_prices.k = t;
      else
        raise exception 'bad event';
      end if;
      if t <> 'seed' then n := 1; end if;
      if p.price is null or c <> p.price * n then raise exception 'bad price'; end if;
      bal := bal - c;
      if bal < 0 then raise exception 'bad coins'; end if;
      if t = 'freeze' then
        insert into streak_freeze_bank (user_id, banked) values (uid, 0) on conflict do nothing;
        update streak_freeze_bank set banked = banked + 1 where user_id = uid and banked < 2;
        if not found then raise exception 'bad event'; end if;
      end if;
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

-- ---------------------------------------------------------------- the old balance, once per player
-- 1 mixed seed for every 10 old seeds, at most 20. The balance that was turned into a gift is spent in the ledger, so an
-- older version of the app cannot spend it again on streak freezes. Both rows are unique: running this twice gives nothing.
create or replace function public.give_old_seeds() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  lock table seed_ledger in access exclusive mode; -- redeem() must not even read the balance meanwhile
  with old as (
    select user_id, sum(amount)::int as seeds from seed_ledger group by user_id having sum(amount) >= 10
  ), given as (
    insert into pasture_gifts (user_id, source, ref, contents)
    select user_id, 'old', 'old-seeds', jsonb_build_object('mixed', least(20, seeds / 10)) from old
    on conflict (user_id, ref) do nothing returning user_id
  )
  insert into seed_ledger (user_id, amount, reason, ref)
  select user_id, -seeds, 'spend', 'pasture' from old join given using (user_id);
end $$;
revoke all on function public.give_old_seeds() from public, anon, authenticated;
select public.give_old_seeds();
