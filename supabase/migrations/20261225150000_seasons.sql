-- The global season: one road, the same for everyone at the same time. A player walks one stop for each day with a finished goal
-- or daily quest, and every stop anyone walks counts toward one shared goal.
--
-- A season is one row in `seasons`: a new one needs no app update, unless its rewards need new art. Insert it before it starts,
-- or run season_catch_up(id) afterwards. While it runs, change only the `need` of its goal levels, or add
-- a level at the end: a level is paid by its place in the list. Keep them rising.
--
-- How nothing is given twice: `season_walks` holds the days a player walked and the stops already collected, and each is changed
-- by one conditional update of that one row. Under it, a gift's ref (pasture_gifts) and a piece of clothing (sheep_clothes) are
-- unique per player too.
-- shortcut: as everywhere, the phone says which goal it finished on which day (complete_daily_goal checks the day). Worst case a
-- modified app walks every day of the season.

create table if not exists public.seasons (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  title text not null,
  -- Two moments, the same worldwide.
  starts timestamptz not null,
  ends timestamptz not null check (ends > starts),
  stops int not null check (stops between 1 and 60),
  -- One per stop, in order: {"coins": n}, {"rich": n}, a decoration of the farm {"manger": 1}, or clothes {"wear": "hat:star"}.
  rewards jsonb not null check (jsonb_array_length(rewards) = stops),
  -- The shared goal, rising: [{"need": stops walked by everyone, "gift": as above}].
  levels jsonb not null default '[]' check (jsonb_typeof(levels) = 'array'
    and not levels @? '$[*] ? (!(@.need.type() == "number" && @.gift.type() == "object"))'),
  constraint seasons_one_at_a_time exclude using gist (tstzrange(starts, ends) with &&)
);
create table if not exists public.season_totals (
  season_id text primary key references public.seasons on delete cascade,
  walked int not null default 0 check (walked >= 0)
);
create table if not exists public.season_walks (
  season_id text not null references public.seasons on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  days date[] not null,
  got int[] not null default '{}',
  -- How many levels of the shared goal were paid to this player.
  levels int not null default 0,
  primary key (season_id, user_id)
);
create index if not exists season_walks_user on public.season_walks (user_id);
alter table public.seasons enable row level security;
alter table public.season_totals enable row level security;
alter table public.season_walks enable row level security;
-- No policies on purpose: the app reads through season_open(), which tells a player their own walk and the total, nobody else's.

alter table public.pasture_gifts drop constraint if exists pasture_gifts_source_check;
alter table public.pasture_gifts add constraint pasture_gifts_source_check
  check (source in ('goal', 'session', 'reading', 'quest', 'reflection', 'weekly', 'old', 'season'));

insert into public.seasons (id, title, starts, ends, stops, rewards, levels) values (
  'road-to-bethlehem-2026', 'The Road to Bethlehem',
  '2026-12-14 05:00:00+00', '2027-01-04 05:00:00+00', -- midnight in New York, the app's default zone
  14,
  '[{"coins": 20}, {"coins": 40}, {"rich": 3}, {"coins": 60}, {"starlantern": 1}, {"coins": 80}, {"wear": "neck:wreath"},
    {"coins": 100}, {"rich": 3}, {"manger": 1}, {"coins": 120}, {"rich": 5}, {"coins": 150}, {"wear": "hat:star"}]',
  '[{"need": 30, "gift": {"coins": 50}}, {"need": 100, "gift": {"rich": 5}}, {"need": 300, "gift": {"coins": 100}}]'
) on conflict (id) do nothing;

-- ---------------------------------------------------------------- walking
-- The first calendar day that counts: west of UTC the season starts on the evening before.
create or replace function public.season_first_day(p_starts timestamptz) returns date
language sql immutable set search_path = public, pg_temp as $$ select (p_starts at time zone 'UTC')::date - 1 $$;
revoke all on function public.season_first_day(timestamptz) from public, anon, authenticated;

-- The player's calendar day at a moment. The saved zone is whatever the phone said: one Postgres does not know must not keep a
-- reflection from being saved.
create or replace function public.season_day(p_user uuid, p_at timestamptz) returns date
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  return (p_at at time zone home_tz(p_user))::date;
exception when invalid_parameter_value then
  return (p_at at time zone 'America/New_York')::date;
end $$;
revoke all on function public.season_day(uuid, timestamptz) from public, anon, authenticated;

-- One stop for this day, if a season runs and the day has none yet. The total moves in the same transaction.
create or replace function public.season_step(p_user uuid, p_day date) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s seasons;
begin
  select * into s from seasons where starts <= pasture_now() and ends > pasture_now();
  if not found or p_day is null or p_day < season_first_day(s.starts) then return; end if;
  insert into season_walks as w (season_id, user_id, days) values (s.id, p_user, array[p_day])
  on conflict (season_id, user_id) do update set days = w.days || p_day
    where p_day <> all (w.days) and cardinality(w.days) < s.stops;
  if not found then return; end if;
  insert into season_totals as t (season_id, walked) values (s.id, 1)
  on conflict (season_id) do update set walked = t.walked + 1;
end $$;
revoke all on function public.season_step(uuid, date) from public, anon, authenticated;

-- Everything the server records of a goal or a daily quest walks. Prayers on the wall are only known by the day in their gift's ref.
create or replace function public.season_on_record() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r jsonb := to_jsonb(new);
begin
  perform season_step(new.user_id, coalesce((r ->> 'day')::date, split_part(r ->> 'ref', ':', 2)::date,
    season_day(new.user_id, pasture_now())));
  return null;
end $$;
revoke all on function public.season_on_record() from public, anon, authenticated;

drop trigger if exists season_goal on public.daily_goal_completions;
create trigger season_goal after insert on public.daily_goal_completions
  for each row execute function public.season_on_record();
drop trigger if exists season_session on public.guided_session_completions;
create trigger season_session after insert on public.guided_session_completions
  for each row execute function public.season_on_record();
drop trigger if exists season_crate on public.quest_crate_claims;
create trigger season_crate after insert on public.quest_crate_claims
  for each row execute function public.season_on_record();
drop trigger if exists season_chapter on public.reading_log; -- the daily quest "Read Luke 2"
create trigger season_chapter after insert on public.reading_log
  for each row when (new.book_id = 'LUK' and new.chapter = 2) execute function public.season_on_record();
drop trigger if exists season_prayer on public.pasture_gifts;
create trigger season_prayer after insert on public.pasture_gifts
  for each row when (new.source = 'session' and new.ref like 'session:____-__-__:qc') execute function public.season_on_record();

drop trigger if exists season_reflection on public.reflections; -- "Answer one question", answered on a study day
create trigger season_reflection after insert on public.reflections
  for each row when (new.day_number is not null) execute function public.season_on_record();

-- Walks the days that were recorded before the season's row (or these triggers) existed. Running it again changes nothing.
create or replace function public.season_catch_up(p_season text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  lock table season_walks in share row exclusive mode; -- nobody walks while everyone is counted
  insert into season_walks as w (season_id, user_id, days)
  select s.id, d.user_id, (array_agg(distinct d.day order by d.day))[1:s.stops]
    from seasons s join (
      select user_id, day, created_at from daily_goal_completions
      union all select user_id, day, created_at from guided_session_completions
      union all select user_id, day, created_at from quest_crate_claims
      union all select user_id, day, created_at from reading_log where book_id = 'LUK' and chapter = 2
      union all select user_id, split_part(ref, ':', 2)::date, created_at from pasture_gifts
                 where source = 'session' and ref like 'session:____-__-__:qc'
      union all select user_id, season_day(user_id, created_at), created_at from reflections where day_number is not null
      union all select from_user, season_day(from_user, created_at), created_at from encouragements
                 where kind = 'praying'
    ) d on d.created_at >= s.starts and d.created_at < s.ends and d.day >= season_first_day(s.starts)
   where s.id = p_season
   group by s.id, s.stops, d.user_id
  on conflict (season_id, user_id) do update set days = excluded.days where cardinality(excluded.days) > cardinality(w.days);
  insert into season_totals as t (season_id, walked)
  select p_season, coalesce(sum(cardinality(days)), 0)::int from season_walks where season_id = p_season
  on conflict (season_id) do update set walked = greatest(t.walked, excluded.walked); -- a deleted account's stops stay
end $$;
revoke all on function public.season_catch_up(text) from public, anon, authenticated;

-- ---------------------------------------------------------------- giving
create or replace function public.season_give(p_user uuid, p_ref text, p_gift jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_gift ? 'wear' then
    insert into sheep_clothes (user_id, kind, id, source)
    values (p_user, split_part(p_gift ->> 'wear', ':', 1), split_part(p_gift ->> 'wear', ':', 2), 'reward')
    on conflict do nothing;
  else
    perform give_gift(p_user, 'season', p_ref, p_gift);
  end if;
end $$;
revoke all on function public.season_give(uuid, text, jsonb) from public, anon, authenticated;

-- What the Season tab shows: {season, days, got, total}; season is null between two of them. On the way it gives the caller what
-- needs no tap: each level of the shared goal that was reached, once they walked at least one stop, and after a season ended
-- everything they reached and did not collect.
-- Errors: 'not allowed'.
create or replace function public.season_open() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  s seasons;
  w season_walks;
  reached int;
  owed int[];
  n int;
begin
  if uid is null then raise exception 'not allowed'; end if;
  for w in select * from season_walks where user_id = uid order by season_id for update loop
    select * into s from seasons where id = w.season_id;
    select count(*) into reached from jsonb_array_elements(s.levels) l
     where (l ->> 'need')::int <= (select walked from season_totals where season_id = s.id);
    for n in w.levels + 1 .. reached loop
      perform season_give(uid, 'season:' || s.id || ':goal:' || n, s.levels -> (n - 1) -> 'gift');
    end loop;
    owed := '{}';
    if s.ends <= pasture_now() then
      owed := array(select i from generate_series(1, cardinality(w.days)) i where i <> all (w.got));
      foreach n in array owed loop
        perform season_give(uid, 'season:' || s.id || ':' || n, s.rewards -> (n - 1));
      end loop;
    end if;
    if reached > w.levels or owed <> '{}' then
      update season_walks set levels = greatest(levels, reached), got = got || owed where season_id = s.id and user_id = uid;
    end if;
  end loop;

  select * into s from seasons where starts <= pasture_now() and ends > pasture_now();
  if not found then return jsonb_build_object('season', null, 'days', 0, 'got', '[]'::jsonb, 'total', 0); end if;
  select * into w from season_walks where season_id = s.id and user_id = uid;
  return jsonb_build_object('season', to_jsonb(s), 'days', coalesce(cardinality(w.days), 0),
    'got', to_jsonb(coalesce(w.got, '{}')),
    'total', coalesce((select walked from season_totals where season_id = s.id), 0));
end $$;

-- Collects one reached stop and answers like season_open(). Safe to repeat: a stop that was collected gives nothing again.
-- Errors: 'not allowed', 'bad stop' (not reached, or no such season).
create or replace function public.season_collect(p_season text, p_stop int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not allowed'; end if;
  update season_walks set got = got || p_stop
   where season_id = p_season and user_id = uid and p_stop between 1 and cardinality(days) and p_stop <> all (got);
  if found then
    perform season_give(uid, 'season:' || p_season || ':' || p_stop,
      (select rewards -> (p_stop - 1) from seasons where id = p_season));
  elsif not exists (select 1 from season_walks where season_id = p_season and user_id = uid and p_stop = any (got)) then
    raise exception 'bad stop';
  end if;
  return season_open();
end $$;

revoke all on function public.season_open() from public, anon;
grant execute on function public.season_open() to authenticated;
revoke all on function public.season_collect(text, int) from public, anon;
grant execute on function public.season_collect(text, int) to authenticated;

-- What the app gets from both pasture functions: as in 20261225140000_sheep_clothes.sql, but a gift that holds anything besides
-- seeds and coins is in `pieces`, not in `gifts`. An app from before seasons does not know such a gift: it would claim it and put
-- nothing in the bag. Now it never hears of it, and the gift waits for an app that does.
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
    'freezes', coalesce((select banked from streak_freeze_bank b where b.user_id = f.user_id), 0),
    'clothes', jsonb_build_object(
      'have', coalesce((select jsonb_agg(s.kind || ':' || s.id order by s.source <> 'first', s.created_at, s.kind, s.id)
                          from sheep_clothes s where s.user_id = f.user_id), '[]'),
      'free', not exists (select 1 from sheep_clothes s where s.user_id = f.user_id and s.source = 'gift')))
$$;

-- Everyone who was here already has walked since the season began.
select public.season_catch_up('road-to-bethlehem-2026');
