-- pgTAP, run by `supabase test db` (or scripts/db-test.sh). The global season: walking, collecting, the shared goal, start and end.
begin;
select plan(73);

insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000a' || n)::uuid from generate_series(1, 6) n;

-- ---------------------------------------------------------------- the first season, as it ships
select is((select jsonb_build_array(title, stops, (starts at time zone 'America/New_York')::text, (ends at time zone 'America/New_York')::text)
             from public.seasons where id = 'road-to-bethlehem-2026'),
  '["The Road to Bethlehem", 14, "2026-12-14 00:00:00", "2027-01-04 00:00:00"]', 'December 14 to January 4, 14 stops');
select is((select sum((r ->> 'coins')::int)::int from public.seasons, jsonb_array_elements(rewards) r), 570, 'its coins');
select is((select string_agg(coalesce(r ->> 'wear', r ->> 'rich', k), ' ' order by i) from public.seasons,
             jsonb_array_elements(rewards) with ordinality x(r, i), jsonb_object_keys(r) k where k <> 'coins'),
  '3 starlantern neck:wreath 3 manger 5 hat:star', 'and its other rewards, in order');
select throws_ok($$insert into public.seasons (id, title, starts, ends, stops, rewards)
  values ('overlap', 'x', '2027-01-03', '2027-02-01', 1, '[{"coins": 1}]')$$, '23P01', null, 'two seasons never run at once');
select throws_ok($$insert into public.seasons (id, title, starts, ends, stops, rewards)
  values ('short', 'x', '2028-01-03', '2028-02-01', 2, '[{"coins": 1}]')$$, '23514', null, 'every stop has a reward');

select throws_ok($$update public.seasons set levels = '[{"need": 30}]'$$, '23514', null, 'every level has a gift');
select throws_ok($$update public.seasons set levels = '[{"need": "x", "gift": {"coins": 1}}]'$$, '23514', null, 'and a number');

-- ---------------------------------------------------------------- a small season around today, whatever the day of this test
delete from public.seasons;
select set_config('test.now', now()::text, true);
create or replace function public.pasture_now() returns timestamptz language sql stable as $$ select current_setting('test.now')::timestamptz $$;
create function pg_temp.at_hours(h numeric) returns void language sql as $$
  select set_config('test.now', (now() + h * interval '1 hour')::text, true)
$$;
create function pg_temp.d(n int) returns date language sql as $$ select (now() at time zone 'UTC')::date + n $$;
create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000a' || n)::uuid $$;
create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a' || n, true)
$$;
create function pg_temp.goal(u int, day int, goal text default 'read') returns void language sql as $$
  insert into public.daily_goal_completions (user_id, day, goal_key) values (pg_temp.uid(u), pg_temp.d(day), goal)
$$;
create function pg_temp.gifts(u int) returns text language sql as $$
  select string_agg(ref || '=' || contents::text, ' ' order by ref) from public.pasture_gifts
   where user_id = pg_temp.uid(u) and source = 'season'
$$;
create function pg_temp.total() returns int language sql as $$ select coalesce((select walked from public.season_totals where season_id = 'test'), 0) $$;

-- recorded before the season's row exists: today, twice, and too early
select pg_temp.goal(1, 0, 'read'), pg_temp.goal(1, 0, 'pray');
insert into public.guided_session_completions (user_id, session_id, day) values (pg_temp.uid(1), 'q1', pg_temp.d(-1));
insert into public.reading_log (user_id, day, book_id, chapter) values
  (pg_temp.uid(2), pg_temp.d(0), 'JHN', 3), (pg_temp.uid(3), pg_temp.d(0), 'LUK', 2);
insert into public.quest_crate_claims (user_id, day, tier) values (pg_temp.uid(3), pg_temp.d(-1), 0);
insert into public.daily_goal_completions (user_id, day, goal_key, created_at) values
  (pg_temp.uid(4), pg_temp.d(-3), 'read', now() - interval '30 hours'), -- before the season
  (pg_temp.uid(4), pg_temp.d(-5), 'read', now()); -- an old day, sent late
select is((select count(*)::int from public.season_walks), 0, 'without a season nobody walks, and goals are still saved');

insert into public.seasons (status, id, title, starts, ends, stops, rewards, levels) values ('published', 'test', 'Test', now() - interval '24 hours',
  now() + interval '48 hours', 3, '[{"coins": 20}, {"wear": "hat:star"}, {"manger": 1}]',
  '[{"need": 6, "gift": {"coins": 50}}, {"need": 7, "gift": {"rich": 5}}, {"need": 90, "gift": {"coins": 100}}]');
select is((select string_agg(right(user_id::text, 1) || ':' || cardinality(days), ' ' order by user_id) from public.season_walks), '1:2 3:2',
  'published after its start, the days since then count for who was here already: one stop a day, only goals and daily quests, none from before');
select is(pg_temp.total(), 4, 'and are in the total');
select public.season_catch_up('test');
select is(pg_temp.total(), 4, 'counting again adds nothing');

-- ---------------------------------------------------------------- walking
select pg_temp.goal(2, 0);
select is(pg_temp.total(), 5, 'a finished goal walks one stop, and the total with it');
select pg_temp.goal(2, 0, 'love');
insert into public.guided_session_completions (user_id, session_id, day) values (pg_temp.uid(2), 'q2', pg_temp.d(0));
insert into public.quest_crate_claims (user_id, day, tier) values (pg_temp.uid(2), pg_temp.d(0), 0);
insert into public.reading_log (user_id, day, book_id, chapter) values (pg_temp.uid(2), pg_temp.d(0), 'LUK', 2);
select public.give_gift(pg_temp.uid(2), 'session', 'session:' || pg_temp.d(0) || ':qc', '{"mixed": 1}');
select is(pg_temp.total(), 5, 'everything else that day walks no further');
select pg_temp.goal(2, -5);
select is(pg_temp.total(), 5, 'nor does a day from before the season');
insert into public.reading_log (user_id, day, book_id, chapter) values (pg_temp.uid(4), pg_temp.d(0), 'JHN', 3);
select is((select count(*)::int from public.season_walks where user_id = pg_temp.uid(4)), 0, 'any other chapter is no daily quest');
select public.give_gift(pg_temp.uid(4), 'session', 'session:' || pg_temp.d(0) || ':qc', '{"mixed": 1}');
select is((select days from public.season_walks where user_id = pg_temp.uid(4)), array[pg_temp.d(0)], 'a prayer on the wall is one');
select is(pg_temp.total(), 6, 'and counts');

-- ---------------------------------------------------------------- what the tab gets
set local role authenticated;
select pg_temp.as_user(1);
select is(public.season_open() - array['season', 'next'], '{"days": 2, "got": [], "total": 6}', 'a player sees their own walk and the total');
select is(public.season_open() -> 'season' ->> 'title', 'Test', 'and the season');
select is((select array_agg(k order by k) from jsonb_object_keys(public.season_open()) k), array['days', 'got', 'next', 'season', 'total'],
  'and nothing about anyone else');
select pg_temp.as_user(5);
select is(public.season_open() - array['season', 'next'], '{"days": 0, "got": [], "total": 6}', 'also who has not walked yet');
select throws_ok($$select public.season_collect('test', 1)$$, 'bad stop', 'but there is nothing to collect');
reset role;
select is(pg_temp.gifts(5), null, 'and the shared goal pays only who walked');

-- ---------------------------------------------------------------- collecting
set local role authenticated;
select pg_temp.as_user(1);
select is(public.season_collect('test', 1) -> 'got', '[1]', 'a reached stop is collected');
select is(public.season_collect('test', 1) -> 'got', '[1]', 'a second tap, or a repeat after a lost answer, changes nothing');
select throws_ok($$select public.season_collect('test', 3)$$, 'bad stop', 'a stop ahead is not reached');
select throws_ok($$select public.season_collect('test', 0)$$, 'bad stop', 'there is no stop 0');
select throws_ok($$select public.season_collect('test', -1)$$, 'bad stop', 'or -1');
select throws_ok($$select public.season_collect('test', null)$$, 'bad stop', 'or none');
select throws_ok($$select public.season_collect('nope', 1)$$, 'bad stop', 'or another season');
select is(public.season_collect('test', 2) -> 'got', '[1, 2]', 'clothes are collected the same way');
select public.season_collect('test', 2);
select is((select array_agg(kind || ':' || id || ':' || source) from public.sheep_clothes), array['hat:star:reward'], 'and owned, once');
update public.profiles set sheep_look = '{"wool": "cream", "hat": "star", "neck": "wreath"}' where id = auth.uid();
select is((select array[sheep_look ->> 'hat', sheep_look ->> 'neck'] from public.profiles where id = auth.uid()), array['star', 'none'],
  'and may be worn; what was not reached may not');
reset role;
select is(pg_temp.gifts(1), 'season:test:1={"coins": 20} season:test:goal:1={"coins": 50}', 'the coins wait at the farm once, with the level that was reached');

-- the farm takes the coins, once
set local role authenticated;
select public.pasture_open('UTC');
select is(public.pasture_commit(0, jsonb_build_object('day', 1, 'fd', public.pasture_day('UTC'), 'ch', 1, 'coins', 40, 'earned', 0),
  '[{"t": "gift", "d": 1, "id": "season:test:1", "c": 20}]') ->> 'ok', 'true', 'the farm collects them');
select throws_ok($$select public.pasture_commit(1, jsonb_build_object('day', 1, 'fd', public.pasture_day('UTC'), 'ch', 1, 'coins', 60, 'earned', 0),
  '[{"t": "gift", "d": 1, "id": "season:test:1", "c": 20}]')$$, 'bad event', 'once');
select public.season_collect('test', 1);
select is(jsonb_array_length(public.pasture_open('UTC') -> 'gifts'), 1, 'and tapping the stop again brings them back never');
select throws_ok($$select public.pasture_commit(1, jsonb_build_object('day', 1, 'fd', public.pasture_day('UTC'), 'ch', 1, 'coins', 40, 'earned', 0),
  '[{"t": "piece", "d": 1, "k": "manger", "c": 1}]')$$, 'bad price', 'the decorations are not sold');

-- ---------------------------------------------------------------- only the functions write
select is((select count(*)::int from public.season_walks), 0, 'nobody reads who walked');
select is((select count(*)::int from public.season_totals), 0, 'or the counter itself');
select throws_ok($$insert into public.season_walks values ('test', auth.uid(), '{2026-12-14}')$$, '42501', null, 'or writes a walk');
select throws_ok($$insert into public.season_totals values ('test2', 999)$$, '42501', null, 'or the counter');
select throws_ok($$insert into public.seasons (id, title, starts, ends, stops, rewards) values ('mine', 'x', '2030-01-01', '2030-01-02', 1, '[{"coins": 9}]')$$,
  '42501', null, 'or a season');
update public.seasons set levels = '[{"need": 1, "gift": {"coins": 9999}}]';
select throws_ok(format('select public.season_step(%L, current_date)', auth.uid()), '42501', null, 'or walks');
select throws_ok($$select public.season_catch_up('test')$$, '42501', null, 'or counts');
select throws_ok(format('select public.season_give(%L, ''x'', ''{"coins": 9}'')', auth.uid()), '42501', null, 'or gives');
select set_config('request.jwt.claim.sub', '', true);
select throws_ok($$select public.season_open()$$, 'not allowed', 'signed out there is no road');
select throws_ok($$select public.season_collect('test', 1)$$, 'not allowed', 'and nothing to collect');
set local role anon;
select throws_ok($$select public.season_open()$$, '42501', null, 'nor for a guest');
reset role;
select is((select levels -> 0 ->> 'need' from public.seasons where id = 'test'), '6', 'the levels are the owner''s');

-- ---------------------------------------------------------------- the shared goal, and a late joiner
select pg_temp.goal(6, 0);
select is(pg_temp.total(), 7, 'someone joins late');
set local role authenticated;
select pg_temp.as_user(6);
select public.season_open(), public.season_open();
reset role;
select is(pg_temp.gifts(6), 'season:test:goal:1={"coins": 50} season:test:goal:2={"rich": 5}', 'and is paid every level, also one reached before, once');
update public.seasons set levels = jsonb_set(levels, '{2,need}', '7') where id = 'test';
set local role authenticated;
select public.season_open();
reset role;
select is(pg_temp.gifts(6), 'season:test:goal:1={"coins": 50} season:test:goal:2={"rich": 5} season:test:goal:3={"coins": 100}', 'the owner may lower a level');
update public.seasons set levels = jsonb_set(levels, '{2,need}', '90') where id = 'test';
set local role authenticated;
select public.season_open();
reset role;
select is((select levels from public.season_walks where user_id = pg_temp.uid(6)), 3, 'raising it again takes nothing back');

-- ---------------------------------------------------------------- the last stop
select pg_temp.goal(1, 1);
select pg_temp.goal(1, 2);
select is((select cardinality(days) from public.season_walks where user_id = pg_temp.uid(1)), 3, 'the road ends at its last stop');
select is(pg_temp.total(), 8, 'and days after it do not count for everyone');

-- ---------------------------------------------------------------- start and end: two moments, the same in every time zone
select pg_temp.at_hours(-24.1);
select pg_temp.goal(5, -1);
select is((select count(*)::int from public.season_walks where user_id = pg_temp.uid(5)), 0, 'a moment before the start nothing counts');
select pg_temp.as_user(1);
select is(public.season_open() -> 'season', 'null', 'and there is no season');
select pg_temp.at_hours(-24);
select pg_temp.goal(5, -2);
select is((select days from public.season_walks where user_id = pg_temp.uid(5)), array[pg_temp.d(-2)], 'at the start it does, also where it is still the day before');
select pg_temp.at_hours(47.9);
select pg_temp.goal(5, 3);
select is((select cardinality(days) from public.season_walks where user_id = pg_temp.uid(5)), 2, 'until the last moment, also where it is the day after already');
select is(pg_temp.gifts(5), null, 'nothing is given before a tap');

select pg_temp.at_hours(48);
select pg_temp.goal(5, 1);
select is((select cardinality(days) from public.season_walks where user_id = pg_temp.uid(5)), 2, 'at the end the road is closed');
select pg_temp.as_user(5);
select is(public.season_open(), '{"season": null, "days": 0, "got": [], "total": 0, "next": null}', 'the season is over');
select public.season_open(), public.season_collect('test', 1);
select is(pg_temp.gifts(5) || ' ' || (select id from public.sheep_clothes where user_id = pg_temp.uid(5)),
  'season:test:1={"coins": 20} season:test:goal:1={"coins": 50} season:test:goal:2={"rich": 5} star', 'and what was reached and not collected was given, once');
select pg_temp.as_user(1);
select public.season_open();
select is(pg_temp.gifts(1), 'season:test:1={"coins": 20} season:test:3={"manger": 1} season:test:goal:1={"coins": 50} season:test:goal:2={"rich": 5}',
  'what was collected before the end is not given again');

delete from auth.users where id = pg_temp.uid(1);
select is(pg_temp.total(), 10, 'a deleted account leaves its stops in the total');
select public.season_catch_up('test');
select is(pg_temp.total(), 10, 'also when everyone is counted again');

-- ---------------------------------------------------------------- a decoration is only shown to an app that knows it
select pg_temp.at_hours(0);
insert into public.pasture_gifts (user_id, source, ref, contents) values (pg_temp.uid(2), 'season', 'x:m', '{"manger": 1}'), (pg_temp.uid(2), 'season', 'x:c', '{"coins": 20}');
set local role authenticated;
select pg_temp.as_user(2);
select is(public.pasture_open('UTC') -> 'pieces', '[{"id": "x:m", "from": "season", "c": {"manger": 1}}]', 'an app that knows decorations finds them here');
select ok(not (public.pasture_open('UTC') -> 'gifts')::text like '%manger%' and (public.pasture_open('UTC') -> 'gifts')::text like '%x:c%',
  'where an older one looks there are only seeds and coins, so it never claims the rest');
reset role;

-- ---------------------------------------------------------------- the question of a study day is a daily quest
insert into auth.users (id) values (pg_temp.uid(7));
insert into public.circles (id, name, created_by) values ('00000000-0000-0000-0000-0000000000c1', 'Family', pg_temp.uid(7));
insert into public.reflections (circle_id, user_id, book_id, chapter, verse, body, visibility, day_number) values ('00000000-0000-0000-0000-0000000000c1', pg_temp.uid(7), 'JHN', 1, 1, 'mine', 'private', null);
select is((select count(*)::int from public.season_walks where user_id = pg_temp.uid(7)), 0, 'a note beside a verse is none');
update public.notification_prefs set timezone = 'Mars/Olympus' where user_id = pg_temp.uid(7);
select lives_ok($$insert into public.reflections (circle_id, user_id, book_id, chapter, verse, body, visibility, day_number) values ('00000000-0000-0000-0000-0000000000c1', pg_temp.uid(7), 'JHN', 1, 1, 'mine', 'private', 3)$$,
  'an odd time zone keeps no answer from being saved');
select is((select cardinality(days) from public.season_walks where user_id = pg_temp.uid(7)), 1, 'an answered one walks a stop');
delete from public.season_walks where user_id = pg_temp.uid(7);
select public.season_catch_up('test');
select is((select cardinality(days) from public.season_walks where user_id = pg_temp.uid(7)), 1, 'also one from before the season was here');

select * from finish();
rollback;
