-- pgTAP, run by scripts/db-test.sh. What every source gives, from the moment it is earned until the farm has it, once; and the
-- time spent reading: live, without a connection, on two phones.
begin;
select plan(49);

insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000a' || n)::uuid from generate_series(1, 5) n;
update public.notification_prefs set timezone = 'UTC';
delete from public.pasture_gifts;
-- the clock of the server, moved by hand
create table public.t_clock (at timestamptz);
insert into public.t_clock values ('2026-12-28 12:00+00');
grant select on public.t_clock to public;
create or replace function public.pasture_now() returns timestamptz language sql stable as $$ select at from public.t_clock $$;
create function pg_temp.clock(p text) returns void language sql security definer as $$ update public.t_clock set at = p::timestamptz $$;
create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a' || n, true)
$$;
create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000a' || n)::uuid $$;
create function pg_temp.tick(p_day date, p_spans jsonb) returns text language sql as $$
  select (r ->> 'secs') || '/' || (r ->> 'gave') from public.reading_tick(p_day, p_spans) r
$$;

-- ---------------------------------------------------------------- each source, end to end
select public.grant_onboarding_seeds(pg_temp.uid(1)); -- the lesson, as sign-up calls it
select public.grant_onboarding_seeds(pg_temp.uid(1));
create table public.t_week as select public.quest_week((now() at time zone 'UTC')::date, now(), 'UTC') - 7 as w; -- last week: all its days are over
grant select on public.t_week to authenticated;
-- the quests of these two weeks, whatever the rotation says when this runs
insert into public.content_weekly (week, status, quests) select w + n, 'published', '[{"kind": "read-word", "target": 5, "title": "Read"},
  {"kind": "pray", "target": 3, "title": "Pray"}, {"kind": "circle-fire", "target": 5, "title": "Fire"}]' from public.t_week, unnest(array[0, 7]) n
  on conflict (week) do update set quests = excluded.quests, status = excluded.status;
insert into public.reading_log (user_id, day, book_id, chapter, created_at)
  select pg_temp.uid(1), w + n, 'JHN', 1, (w + n) + time '09:00' from public.t_week, generate_series(1, 5) n;
insert into public.guided_session_completions (user_id, session_id, day, created_at)
  select pg_temp.uid(1), 'qc', w + n, (w + n) + time '09:00' from public.t_week, generate_series(1, 3) n;
insert into public.circles (id, name, created_by) values ('00000000-0000-0000-0000-0000000000c1', 'Family', pg_temp.uid(1));
insert into public.circle_fire_lights (user_id, circle_id, day, lit_at)
  select pg_temp.uid(1), '00000000-0000-0000-0000-0000000000c1', w + n, (w + n) + time '09:00' from public.t_week, generate_series(1, 5) n;

create function pg_temp.earn() returns text language plpgsql as $$
begin
  return concat_ws(' ', public.complete_daily_goal(current_date, 'love'), public.complete_guided_session(current_date, 'q1') ->> 'seeds',
    public.claim_quest_crate(current_date, 0, 5), public.claim_quest_crate(current_date, 1, 5), public.claim_quest_crate(current_date, 2, 5),
    pg_temp.tick('2026-12-28', '[[600, 300]]'), (public.claim_weekly_quests() - 'week' - 'n')::text);
end $$;
set local role authenticated;
select pg_temp.as_user(1);
select is(pg_temp.earn(), '1 1 1 1 1 300/1 {}', 'a goal, a quest, three crates and five minutes of reading: one seed each');
select is(pg_temp.earn(), '0 0 0 0 0 300/0 {}', 'and none on a repeat');
select results_eq(
  $$select source, string_agg(contents::text, ' ' order by ref) from public.pasture_gifts group by source order by source$$,
  $$values ('goal', '{"mixed": 1}'), ('lesson', '{"mixed": 1}'), ('quest', '{"mixed": 1} {"mixed": 1} {"mixed": 1}'), ('reading', '{"mixed": 1}'),
    ('session', '{"mixed": 1}'), ('weekly', '{"mixed": 5} {"mixed": 5} {"rich": 1}')$$,
  'the weekly ones give five, "read 5 days" one good seed, and all three nothing more');
select is((select contents from public.pasture_gifts where ref like 'weekly:%:read-word'), '{"rich": 1}', 'the good seed is for reading');

create temp table t_open as select public.pasture_open('UTC') as v;
select is((select jsonb_array_length(v -> 'gifts') from t_open), 10, 'the farm is offered all ten');
select is((select string_agg(distinct g ->> 'from', ' ' order by g ->> 'from') from t_open, jsonb_array_elements(v -> 'gifts') g),
  'goal lesson quest reading session weekly', 'with where each came from');
create function pg_temp.collect(p_rev int) returns jsonb language sql as $$
  select public.pasture_commit(p_rev, jsonb_build_object('day', 1, 'fd', public.pasture_day('UTC'), 'ch', 1, 'coins', 20, 'earned', 0),
    (select jsonb_agg(jsonb_build_object('t', 'gift', 'd', 1, 'c', 0, 'id', g ->> 'id')) from t_open, jsonb_array_elements(v -> 'gifts') g))
$$;
select is(pg_temp.collect(0) -> 'gifts', '[]', 'one save collects them, and nothing waits any more');
select is(pg_temp.collect(0) ->> 'ok', 'false', 'the same save again is turned away');
select throws_ok($$select pg_temp.collect(1)$$, 'bad event', 'and none can be collected on a new one');
select is(pg_temp.earn(), '0 0 0 0 0 300/0 {}', 'nor earned again');
select is(jsonb_array_length(public.pasture_open('UTC') -> 'gifts'), 0, 'the next visit offers nothing');

-- chapters and study days no longer pay
select is(public.complete_reading(current_date, 'JHN', 3), 0, 'a chapter gives nothing');
select is((select count(*)::int from public.reading_log where day = current_date), 1, 'but is recorded');
reset role;
select is((select count(*)::int from pg_trigger where tgrelid = 'public.day_completions'::regclass and tgname = 'trg_seed_day'), 0, 'a study day gives nothing');

-- ---------------------------------------------------------------- reading, live
set local role authenticated;
select pg_temp.as_user(2);
create function pg_temp.live(p_from text, p_n int) returns text language plpgsql as $$ -- a tick every 30 seconds; the last answer that gave, and the sum
declare r jsonb; gave int := 0;
begin
  for i in 1 .. p_n loop
    perform pg_temp.clock((p_from::timestamptz + i * interval '30 seconds')::text);
    r := public.reading_tick('2026-12-28', '[[30, 0]]');
    gave := gave + (r ->> 'gave')::int;
  end loop;
  return (r ->> 'secs') || '/' || gave;
end $$;
select is(pg_temp.live('2026-12-28 12:00+00', 5), '150/0', 'two and a half minutes give nothing');
select is(pg_temp.live('2026-12-28 12:02:30+00', 1), '180/1', 'the third minute gives a seed');
select is(pg_temp.tick('2026-12-28', '[[30, 0]]'), '180/0', 'the same tick again adds nothing: a second phone, or an answer that was lost');
select is(pg_temp.live('2026-12-28 12:03+00', 23), '870/0', 'nothing more before fifteen');
select is(pg_temp.live('2026-12-28 12:14:30+00', 1), '900/1', 'at fifteen the second');
select is(pg_temp.live('2026-12-28 12:15+00', 60), '2700/1', 'at 45 the third');
select is(pg_temp.live('2026-12-28 12:45+00', 60), '4500/1', 'at 75 the fourth');
select is(pg_temp.live('2026-12-28 13:15+00', 240), '11700/2', 'six a day and no more, however long');
select is((select string_agg(ref, ' ' order by ref) from public.pasture_gifts),
  (select string_agg('minutes:2026-12-28:' || n, ' ' order by n) from generate_series(1, 6) n), 'each step once');
select is((select away_secs from public.reading_days), 0::numeric, 'none of it counted as time without a connection');

select pg_temp.as_user(3);
select pg_temp.clock('2026-12-28 12:00+00');
select is(pg_temp.tick('2026-12-28', '[[40, 0]]'), '40/0', 'a tick is 40 seconds at most');
select pg_temp.clock('2026-12-28 12:00:35+00');
select is(pg_temp.tick('2026-12-28', '[[30, 0]]'), '75/0', 'it counts from the tick before, so a slow answer leaves no hole');
select pg_temp.clock('2026-12-28 12:10+00');
select is(pg_temp.tick('2026-12-28', '[[30, 0]]'), '105/0', 'but not over a pause');
select is(pg_temp.tick('2026-12-29', '[[30, 0]]'), '0/0', 'nor for a second day');

-- ---------------------------------------------------------------- without a connection
select pg_temp.as_user(4);
select pg_temp.clock('2026-12-28 20:00+00');
select is(pg_temp.tick('2026-12-28', '[[7200, 6000]]'), '1200/2', 'twenty minutes kept by the phone count');
select is(pg_temp.tick('2026-12-28', '[[7200, 6000]]'), '1200/0', 'once');
select is(pg_temp.tick('2026-12-28', '[[6600, 5400]]'), '1800/0', 'the second phone, reading half of it at the same time, adds only its own half');
select is(pg_temp.tick('2026-12-28', '[[14400, 7200]]'), '3600/1', 'sixty minutes a day at most');
select is(pg_temp.tick('2026-12-28', '[[5000, 4000], [30, 0]]'), '3630/0', 'after that only live ticks count');
select is(pg_temp.tick('2026-12-27', '[[90000, 89000]]'), '1000/2', 'the day before has its own hour');
select is(pg_temp.tick('2026-12-28', '[[90000, 89000]]'), '3630/0', 'whose moments do not count for this one');
select is(pg_temp.tick('2026-12-27', '[[10800, 10000], [400000, 390000]]'), '1000/0', 'nor do others for it, taken here or on no such day');

select throws_ok($$select public.reading_tick('2026-12-20', '[[30, 0]]')$$, 'bad day', 'eight days back is too late');
select throws_ok($$select public.reading_tick('2026-12-30', '[[30, 0]]')$$, 'bad day', 'a day that has begun nowhere is refused');
select throws_ok($$select public.reading_tick(null, '[[30, 0]]')$$, 'bad day', 'so is none');
select throws_ok($$select public.reading_tick('2026-12-28', '[[30, -3600]]')$$, 'bad span', 'the future is refused');
select throws_ok($$select public.reading_tick('2026-12-28', '[[0, 30]]')$$, 'bad span', 'so is time running backwards');
select throws_ok($$select public.reading_tick('2026-12-28', '[["NaN", 0]]')$$, 'bad span', 'and what is not a number');
select throws_ok($$select public.reading_tick('2026-12-28', null)$$, 'bad span', 'or nothing at all');

-- ---------------------------------------------------------------- access
select throws_ok($$insert into public.reading_days (user_id, day) values ('00000000-0000-0000-0000-0000000000a4', '2026-12-01')$$, '42501', null, 'nobody writes time to themselves');
update public.reading_days set away_secs = 0;
delete from public.reading_days;
select is((select sum(away_secs)::int from public.reading_days where day = '2026-12-28'), 3600, 'or changes or deletes it');
select is((select count(*)::int from public.reading_days where user_id <> pg_temp.uid(4)), 0, 'or sees that of another');
reset role;
select ok(not has_function_privilege('anon', 'public.reading_tick(date, jsonb)', 'execute')
  and not has_function_privilege('authenticated', 'public.grant_onboarding_seeds(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.span_secs(tstzmultirange)', 'execute')
  and not has_function_privilege('anon', 'public.claim_weekly_quests()', 'execute'), 'replaced functions keep who may call them');
select set_config('request.jwt.claim.sub', '', true);
select throws_ok($$select public.reading_tick('2026-12-28', '[[30, 0]]')$$, 'not allowed', 'signed out there is nothing to count');
delete from auth.users where id = pg_temp.uid(4);
select is((select count(*)::int from public.reading_days where user_id = pg_temp.uid(4)), 0, 'deleting the account deletes its time');

select * from finish();
rollback;
