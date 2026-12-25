-- pgTAP, run by `supabase test db` (or scripts/db-test.sh). Rewards as gifts for the farm: every source gives once, a gift is
-- collected once, weekly quests are counted from server records, and the old balance is turned over once.
begin;
select plan(57);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'), -- plays
  ('00000000-0000-0000-0000-0000000000a2'), -- someone else, same circle
  ('00000000-0000-0000-0000-0000000000a3'), -- weekly quests
  ('00000000-0000-0000-0000-0000000000a4'), -- 57 old seeds
  ('00000000-0000-0000-0000-0000000000a5'), -- 900 old seeds
  ('00000000-0000-0000-0000-0000000000a6'); -- 9 old seeds
update public.notification_prefs set timezone = 'UTC';
insert into public.circles (id, name, created_by) values ('00000000-0000-0000-0000-0000000000c1', 'Family', '00000000-0000-0000-0000-0000000000a1');
insert into public.circle_members (circle_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a2');
insert into public.prayer_requests (id, circle_id, user_id, body) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a2', 'Exam this week');

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a' || n, true)
$$;
create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000a' || n)::uuid $$;
create function pg_temp.farm(o jsonb) returns jsonb language sql as $$
  select jsonb_build_object('day', 1, 'fd', public.pasture_day('UTC'), 'ch', 1, 'coins', 20, 'earned', 0) || o
$$;
create function pg_temp.gift(p_ref text, p_c int default 0) returns jsonb language sql as $$
  select jsonb_build_object('t', 'gift', 'd', 1, 'id', p_ref, 'c', p_c)
$$;

-- ---------------------------------------------------------------- every source gives once
set local role authenticated;
select pg_temp.as_user(1);
select is(public.complete_daily_goal(current_date, 'love'), 1, 'a goal gives a mixed seed');
select is(public.complete_daily_goal(current_date, 'love'), 0, 'once');
select is(public.complete_guided_session(current_date, 'love') ->> 'seeds', '0', 'and not again through its session');
select is(public.pray_for_request('00000000-0000-0000-0000-00000000e001') ->> 'inserted', 'true', '"I prayed" on the wall');
select is((select contents from public.pasture_gifts where ref = 'session:' || current_date || ':qc'), '{"mixed": 1}', 'gives the seed of the Circle quest');
reset role;
select is((public.weekly_progress(pg_temp.uid(1), public.quest_week(current_date, now(), 'UTC')) ->> 'pray')::int, 1, 'the prayer counts for the week');
delete from public.prayer_requests;
select is((public.weekly_progress(pg_temp.uid(1), public.quest_week(current_date, now(), 'UTC')) ->> 'pray')::int, 1, 'also after its author deleted the post');
set local role authenticated;
select is(public.complete_guided_session(current_date, 'qc') ->> 'seeds', '0', 'and the prayer session of that day gives none');
select is(public.claim_quest_crate(current_date, 1, 4), 2, 'the second crate gives two');
select is(public.claim_quest_crate(current_date, 2, 5), 1, 'the third one packet');
select is(public.claim_quest_crate(current_date, 2, 5), 0, 'once');
select is((select contents from public.pasture_gifts where ref = 'crate:' || current_date || ':2'), '{"good": 1}', 'a good one');
select is(public.complete_reading(current_date, 'JHN', 3), 1, 'the first chapter of the day gives a mixed seed');
select is(public.complete_reading(current_date, 'JHN', 4), 0, 'the second does not');
select is((select count(*)::int from public.seed_ledger), 0, 'nothing is written to the old ledger any more');

-- what the ledger paid before is not given again
reset role;
insert into public.seed_ledger (user_id, amount, reason, ref) values
  (pg_temp.uid(2), 5, 'goal', 'goal:' || current_date || ':love'),
  (pg_temp.uid(2), 5, 'reflection', '00000000-0000-0000-0000-0000000000d1:1');
select is(public.give_gift(pg_temp.uid(2), 'goal', 'goal:' || current_date || ':love', '{"mixed": 1}'), false, 'a goal the ledger paid gives nothing');
select is(public.give_gift(pg_temp.uid(2), 'reflection', 'reflection:00000000-0000-0000-0000-0000000000d1:1', '{"mixed": 1}'), false, 'nor does a reflection');
insert into public.pasture_gifts (user_id, source, ref, contents) values (pg_temp.uid(1), 'quest', 'purse', '{"coins": 50, "mixed": 1}');
insert into public.pasture_gifts (user_id, source, ref, contents) values (pg_temp.uid(2), 'quest', 'theirs', '{"coins": 500}');

-- ---------------------------------------------------------------- only the functions write
set local role authenticated;
select pg_temp.as_user(1);
select throws_ok($$insert into public.pasture_gifts (user_id, source, ref, contents) values ('00000000-0000-0000-0000-0000000000a1', 'quest', 'mine', '{"coins": 9999}')$$,
  '42501', null, 'nobody writes a gift to themselves');
update public.pasture_gifts set contents = '{"coins": 9999}', claimed_at = null;
select is((select contents from public.pasture_gifts where ref = 'purse'), '{"coins": 50, "mixed": 1}', 'or changes one');
select throws_ok($$select public.give_gift('00000000-0000-0000-0000-0000000000a1', 'quest', 'mine', '{"coins": 9999}')$$, '42501', null, 'or calls the giver');
select throws_ok($$select public.weekly_progress('00000000-0000-0000-0000-0000000000a2', current_date)$$, '42501', null, 'or looks into another week');
select throws_ok($$select public.give_old_seeds()$$, '42501', null, 'or turns over the balance');
select is((select count(*)::int from public.pasture_gifts where user_id <> pg_temp.uid(1)), 0, 'nobody sees the gifts of another');

-- ---------------------------------------------------------------- the farm collects
select is(jsonb_array_length(public.pasture_open('UTC') -> 'gifts'), 6, 'opening the farm lists what waits');
select throws_ok($$select public.pasture_commit(0, pg_temp.farm('{}'), jsonb_build_array(pg_temp.gift('nope')))$$, 'bad event', 'a wrong id is refused');
select throws_ok($$select public.pasture_commit(0, pg_temp.farm('{}'), '[{"t": "gift", "d": 1, "c": 0}]')$$, 'bad event', 'so is no id');
select throws_ok($$select public.pasture_commit(0, pg_temp.farm('{"coins": 520}'), jsonb_build_array(pg_temp.gift('theirs', 500)))$$, 'bad event', 'and the gift of another');
select throws_ok($$select public.pasture_commit(0, pg_temp.farm('{"coins": 9019}'), jsonb_build_array(pg_temp.gift('purse', 8999)))$$, 'bad price', 'a tampered amount is refused');
select throws_ok($$select public.pasture_commit(0, pg_temp.farm('{}'), jsonb_build_array(pg_temp.gift('purse')))$$, 'bad price', 'also when it is too little');
select throws_ok($$select public.pasture_commit(0, pg_temp.farm('{"coins": 120}'), jsonb_build_array(pg_temp.gift('purse', 50), pg_temp.gift('purse', 50)))$$, 'bad event', 'twice in one save is refused');
select throws_ok($$select public.pasture_commit(0, pg_temp.farm('{"coins": 70, "earned": 50}'), jsonb_build_array(pg_temp.gift('purse', 50)))$$, 'bad coins', 'its coins do not count toward a chapter');
select is((select count(*)::int from public.pasture_gifts where claimed_at is not null), 0, 'a refused save claims nothing');
select is(jsonb_array_length(public.pasture_commit(0, pg_temp.farm('{"coins": 70, "seeds": {"mixed": 2}}'), jsonb_build_array(pg_temp.gift('purse', 50), pg_temp.gift('goal:' || current_date || ':love'))) -> 'gifts'),
  4, 'a good save collects both, and they wait no more');
select is((select array[coins, earned] from public.pasture_farms), array[70, 0], 'the coins are in, the chapter is not nearer');
-- the answer was lost, or another phone had the same list: the old rev is turned away before any event is read
select is(public.pasture_commit(0, pg_temp.farm('{"coins": 70, "seeds": {"mixed": 2}}'), jsonb_build_array(pg_temp.gift('purse', 50))) ->> 'ok', 'false', 'the same save again changes nothing');
select throws_ok($$select public.pasture_commit(1, pg_temp.farm('{"coins": 120}'), jsonb_build_array(pg_temp.gift('purse', 50)))$$, 'bad event', 'and a collected gift cannot be collected on a new save');
select is((select coins from public.pasture_farms), 70, 'the coins came once');

-- ---------------------------------------------------------------- the streak freeze at Lydia's
reset role;
update public.pasture_farms set coins = 460 where user_id = pg_temp.uid(1);
set local role authenticated;
select throws_ok($$select public.pasture_commit(1, pg_temp.farm('{"coins": 459}'), '[{"t": "freeze", "d": 1, "c": 1}]')$$, 'bad price', 'the server prices the freeze');
select is(public.pasture_commit(1, pg_temp.farm('{"coins": 160}'), '[{"t": "freeze", "d": 1, "c": 150}, {"t": "freeze", "d": 1, "c": 150}]') ->> 'freezes', '2', 'two can be held');
select throws_ok($$select public.pasture_commit(2, pg_temp.farm('{"coins": 10}'), '[{"t": "freeze", "d": 1, "c": 150}]')$$, 'bad event', 'and no more');
select is((select coins from public.pasture_farms), 160, 'the refused one costs nothing');

-- ---------------------------------------------------------------- weekly quests, from server records
reset role;
select is(public.quest_week('2026-12-20', '2026-12-20 17:59+00', 'UTC'), date '2026-12-13', 'Sunday before 6 PM ends a week');
select is(public.quest_week('2026-12-20', '2026-12-20 18:00+00', 'UTC'), date '2026-12-20', 'from 6 PM it begins one');
select is(public.quest_week('2026-12-20', '2026-12-21 09:00+00', 'UTC'), date '2026-12-13', 'a Sunday that came in late ends one');
select is(public.quest_week('2026-12-26', '2026-12-26 09:00+00', 'UTC'), date '2026-12-20', 'Saturday is still that week');
create table public.t_week as select public.quest_week((now() at time zone 'UTC')::date, now(), 'UTC') - 7 as w; -- last week: all its days are over
grant select on public.t_week to authenticated;
insert into public.reading_log (user_id, day, book_id, chapter, created_at)
  select pg_temp.uid(3), w + n, 'JHN', c, (w + n) + time '09:00' from public.t_week, generate_series(1, 4) n, generate_series(1, 3) c;
insert into public.guided_session_completions (user_id, session_id, day, created_at)
  select pg_temp.uid(3), 'qc', w + n, (w + n) + time '09:00' from public.t_week, generate_series(1, 3) n;
insert into public.circle_fire_lights (user_id, circle_id, day, lit_at)
  select pg_temp.uid(3), '00000000-0000-0000-0000-0000000000c1', w + n, (w + n) + time '09:00' from public.t_week, generate_series(1, 5) n;
set local role authenticated;
select pg_temp.as_user(3);
select is(public.claim_weekly_quests() ->> 'week', (select (w + 7)::text from public.t_week), 'the answer is about this week');
select is((select string_agg(replace(ref, w::text, 'W'), ' ' order by ref) from public.pasture_gifts, public.t_week), 'weekly:W:circle-fire weekly:W:pray',
  'three prayers and five fires are paid; twelve chapters in four days are not five days');
reset role;
insert into public.reading_log (user_id, day, book_id, chapter, created_at) select pg_temp.uid(3), w + 5, 'JHN', 1, (w + 5) + time '09:00' from public.t_week;
set local role authenticated;
select public.claim_weekly_quests();
select public.claim_weekly_quests();
select is((select string_agg(contents::text, ' ' order by ref) from public.pasture_gifts), '{"tree": 1} {"rich": 5} {"rich": 5} {"rich": 5}', 'the fifth day pays the third, and all three a sapling, once each');
reset role;
insert into public.pasture_gifts (user_id, source, ref, contents, claimed_at)
  select pg_temp.uid(3), 'weekly', 'weekly:earlier-' || n || ':all', '{"tree": 1}', now() from generate_series(1, 6) n;
delete from public.pasture_gifts where user_id = pg_temp.uid(3) and ref = (select 'weekly:' || w || ':all' from public.t_week);
set local role authenticated;
select is(public.claim_weekly_quests() ->> 'tree', 'false', 'and says there is no sapling to win');
select is((select contents from public.pasture_gifts where ref = (select 'weekly:' || w || ':all' from public.t_week)), '{"rich": 5}', 'after six saplings it is a rich packet');
reset role;
select set_config('request.jwt.claim.sub', '', true);
select throws_ok($$select public.claim_weekly_quests()$$, 'not allowed', 'signed out there is nothing to claim');

-- ---------------------------------------------------------------- the old balance
insert into public.seed_ledger (user_id, amount, reason, ref) values
  (pg_temp.uid(4), 107, 'day', 'x:1'), (pg_temp.uid(4), -50, 'spend', 'streak_freeze:1'),
  (pg_temp.uid(5), 900, 'day', 'x:1'),
  (pg_temp.uid(6), 9, 'day', 'x:1');
select public.give_old_seeds();
select public.give_old_seeds();
select is((select contents from public.pasture_gifts where user_id = pg_temp.uid(4) and ref = 'old-seeds'), '{"mixed": 5}', 'one mixed seed for every ten old ones left');
select is((select contents from public.pasture_gifts where user_id = pg_temp.uid(5) and ref = 'old-seeds'), '{"mixed": 20}', 'twenty at most');
select is((select count(*)::int from public.pasture_gifts where user_id = pg_temp.uid(6)), 0, 'under ten there is nothing to give');
select is((select sum(amount)::int from public.seed_ledger where user_id = pg_temp.uid(5)), 0, 'the balance is spent');
select pg_temp.as_user(5);
select throws_ok($$select public.redeem('streak_freeze')$$, 'insufficient seeds', 'so an older app cannot spend it again');

-- ----------------------------------------------------------------
delete from auth.users where id = pg_temp.uid(3);
select is((select count(*)::int from public.pasture_gifts where user_id = pg_temp.uid(3)), 0, 'deleting the account deletes its gifts');

select * from finish();
rollback;
