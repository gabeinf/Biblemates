-- pgTAP, run by `supabase test db` (or scripts/db-test.sh). The pasture farm: the clock, the coins and who may touch what.
begin;
select plan(35);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000f1'),
  ('00000000-0000-0000-0000-0000000000f2');

create table public.t_clock (at timestamptz);
insert into public.t_clock values ('2026-12-23 17:00+00'); -- noon in New York
grant select on public.t_clock to authenticated;
create or replace function public.pasture_now() returns timestamptz language sql stable as $$ select at from public.t_clock $$;
create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"sub":"' || u || '","role":"authenticated"}', true)
$$;
create function pg_temp.clock(t timestamptz) returns void language sql security definer as $$ update public.t_clock set at = t $$;
-- A farm with the given fields; fd is today's farm day plus d.
create function pg_temp.farm(o jsonb, d int default 0) returns jsonb language sql as $$
  select jsonb_build_object('day', 1 + d, 'fd', date '2026-12-23' - date '1970-01-01' + d, 'ch', 1, 'coins', 20, 'earned', 0) || o
$$;

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');

-- opening
select throws_ok($$select public.pasture_open('Mars/Olympus')$$, 'bad tz', 'an unknown zone is refused');
select throws_ok($$select public.pasture_open(null)$$, 'bad tz', 'a missing zone is refused');
select throws_ok($$select public.pasture_commit(0, pg_temp.farm('{}'), '[]')$$, 'no farm', 'nothing to save before the first visit');
select is(public.pasture_open('America/New_York') - 'state', jsonb_build_object('ok', true, 'rev', 0, 'tz', 'America/New_York', 'now', 1798045200000, 'offset', -18000, 'goals', 0, 'gifts', '[]'::jsonb, 'pieces', '[]'::jsonb, 'freezes', 0, 'clothes', '{"have": [], "free": true}'::jsonb), 'a new farm: the server clock, the zone and no saves');
select is(public.pasture_open('America/New_York')->'state', 'null'::jsonb, 'a new farm has no state');

-- saving
select is(public.pasture_commit(0, pg_temp.farm('{"box": {"wheat": 6}}'), '[]') - '{now,offset,tz,state,goals,gifts,pieces,freezes,clothes}'::text[], '{"ok": true, "rev": 1}'::jsonb, 'the first save');
select is(public.pasture_commit(0, pg_temp.farm('{"box": {}}'), '[]')->>'ok', 'false', 'a stale save is turned away');
select is(public.pasture_commit(0, pg_temp.farm('{"box": {}}'), '[]')->'state'->'box', '{"wheat": 6}'::jsonb, 'and gets the current farm back');
select throws_ok($$select public.pasture_commit(1, '[]', '[]')$$, 'bad state', 'a save must be an object');

-- coins
select throws_ok($$select public.pasture_commit(1, pg_temp.farm('{"coins": 9999}'), '[]')$$, 'bad coins', 'coins cannot appear without an event');
select throws_ok($$select public.pasture_commit(1, pg_temp.farm('{"coins": 19}'), '[{"t":"seed","d":1,"k":"wheat","n":1,"c":1}]')$$, 'bad price', 'the server prices seeds itself');
select throws_ok($$select public.pasture_commit(1, pg_temp.farm('{"coins": 0}'), '[{"t":"piece","d":1,"k":"path","c":60}]')$$, 'bad coins', 'nobody goes into debt');
select throws_ok($$select public.pasture_commit(1, pg_temp.farm('{"coins": 20}'), '[{"t":"bonus","d":1,"c":50}]')$$, 'bad event', 'unknown events are refused');
select throws_ok($$select public.pasture_commit(1, pg_temp.farm('{"coins": 0}'), '[{"t":"seed","d":1,"k":"melon","n":1,"c":80}]')$$, 'bad event', 'chapter 2 seeds stay locked in chapter 1');
select throws_ok($$select public.pasture_commit(1, pg_temp.farm('{"coins": 104, "earned": 84}'), '[{"t":"sale","d":1,"box":{"wheat":6},"c":84}]')$$, 'bad price', 'the box is not sold before dawn');
select is(public.pasture_commit(1, pg_temp.farm('{"coins": 10, "box": {"wheat": 6}}'), '[{"t":"seed","d":1,"k":"wheat","n":1,"c":10}]')->>'rev', '2', 'an honest purchase saves');

-- time
select throws_ok($$select public.pasture_commit(2, pg_temp.farm('{"coins": 10}', 1), '[]')$$, 'bad day', 'no skipping to tomorrow');
select throws_ok($$select public.pasture_commit(2, pg_temp.farm('{"coins": 10, "day": 5}'), '[]')$$, 'bad day', 'farm days and real days move together');
select pg_temp.clock('2026-12-24 10:59+00');
select throws_ok($$select public.pasture_commit(2, pg_temp.farm('{"coins": 10}', 1), '[]')$$, 'bad day', 'at 5:59 AM it is still yesterday');
select pg_temp.clock('2026-12-24 11:00+00');
select throws_ok($$select public.pasture_commit(2, pg_temp.farm('{"coins": 108, "earned": 98}', 1), '[{"t":"sale","d":2,"box":{"wheat":7},"c":98}]')$$, 'bad event', 'only what was in the box is sold');
select throws_ok($$select public.pasture_commit(2, pg_temp.farm('{"coins": 94, "earned": 84, "ch": 3}', 1), '[{"t":"sale","d":2,"box":{"wheat":6},"c":84}]')$$, 'bad chapter', 'a chapter opens only when its goal is earned');
select is(public.pasture_commit(2, pg_temp.farm('{"coins": 94, "earned": 84, "ch": 2}', 1), '[{"t":"sale","d":2,"box":{"wheat":6},"c":84}]')->>'rev', '3', 'at 6 AM the box is sold, and the goal opens chapter 2');
select throws_ok($$select public.pasture_commit(3, pg_temp.farm('{"coins": 178, "earned": 168, "ch": 2}', 1), '[{"t":"sale","d":2,"box":{"wheat":6},"c":84}]')$$, 'bad event', 'and is not sold twice');
select throws_ok($$select public.pasture_commit(3, pg_temp.farm('{"coins": 94, "earned": 84, "ch": 2}'), '[]')$$, 'bad day', 'the farm never goes back a day');

-- Hattie: 45 coins of wheat (14 each) is 3, at half over market price
select throws_ok($$select public.pasture_commit(3, pg_temp.farm('{"coins": 304, "earned": 294, "ch": 2}', 1), '[{"t":"order","d":2,"i":0,"k":"wheat","n":10,"c":210}]')$$, 'bad price', 'an order has the size Hattie asked for');
select throws_ok($$select public.pasture_commit(3, pg_temp.farm('{"coins": 157, "earned": 147, "ch": 2}', 1), '[{"t":"order","d":2,"i":3,"k":"wheat","n":3,"c":63}]')$$, 'bad event', 'three orders a day at most');
select is(public.pasture_commit(3, pg_temp.farm('{"coins": 157, "earned": 147, "ch": 2, "orders": {"2:0": 1}}', 1), '[{"t":"order","d":2,"i":0,"k":"wheat","n":3,"c":63}]')->>'rev', '4', 'an order pays');
select throws_ok($$select public.pasture_commit(4, pg_temp.farm('{"coins": 220, "earned": 210, "ch": 2}', 1), '[{"t":"order","d":2,"i":0,"k":"wheat","n":3,"c":63}]')$$, 'bad event', 'once');

-- Today goals fill the well
select public.complete_daily_goal(current_date, 'read');
reset role;
update public.daily_goal_completions set day = date '2026-12-24';
set local role authenticated;
select is(public.pasture_open('America/New_York')->>'goals', '1', 'a Today goal counts for this farm day');

-- the home zone
select is(public.pasture_open('Asia/Tokyo')->>'tz', 'Asia/Tokyo', 'the zone follows a move');
select is(public.pasture_open('America/New_York')->>'tz', 'Asia/Tokyo', 'but not twice in a week');
select pg_temp.clock('2027-01-02 12:00+00');
select is(public.pasture_open('America/New_York')->>'tz', 'America/New_York', 'and can move again after that');

-- other people
update public.pasture_farms set coins = 1000000;
select isnt((select coins from public.pasture_farms), 1000000, 'nobody writes the table directly');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select is((select count(*)::int from public.pasture_farms), 0, 'nobody sees another farm');
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000f1';
select is((select count(*)::int from public.pasture_farms), 0, 'deleting the account deletes the farm');

select * from finish();
rollback;
