-- pgTAP, run by scripts/db-test.sh (or `supabase test db`). One streak for the circle: when a day counts, who counts on it, what a
-- missed day does and how it is mended, and that nobody sees more of others than "studied" or not. The clock is the test's own.
-- Two people at once: supabase/tests/concurrency.sh.
begin;
select no_plan();

create table public.t_clock (at timestamptz not null);
insert into public.t_clock values ('2027-03-01 12:00+00');
grant select on public.t_clock to public;
create or replace function public.pasture_now() returns timestamptz language sql stable as $$ select at from public.t_clock $$;

create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000a' || lpad(n::text, 4, '0'))::uuid $$;
create function pg_temp.cid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000c' || lpad(n::text, 4, '0'))::uuid $$;
create function pg_temp.clock(t text) returns void language sql as $$ update public.t_clock set at = t::timestamptz $$;
create function pg_temp.as_user(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.uid(n)::text, true) $$;
create function pg_temp.person(n int, tz text default 'UTC') returns void language plpgsql as $$
begin
  insert into auth.users (id) values (pg_temp.uid(n));
  insert into public.subscriptions (user_id, entitlement, active) values (pg_temp.uid(n), 'pro', true); -- without one: streak_members.test.sql
  update public.notification_prefs set timezone = tz where user_id = pg_temp.uid(n);
  update public.profiles set display_name = 'P' || n where id = pg_temp.uid(n);
end $$;
/* Members a..b (all in UTC unless made before) in circle c, joined long ago. */
create function pg_temp.circle(c int, a int, b int) returns void language plpgsql as $$
begin
  insert into public.circles (id, name, created_by) values (pg_temp.cid(c), 'C' || c, pg_temp.uid(a));
  insert into public.circle_members (circle_id, user_id, joined_at) select pg_temp.cid(c), pg_temp.uid(n), '2027-01-01' from generate_series(a, b) n;
end $$;
create function pg_temp.study(n int, d text) returns void language sql as $$
  insert into public.reading_log (user_id, day, book_id, chapter) values (pg_temp.uid(n), d::date, 'JHN', 3) on conflict do nothing
$$;
/* Everyone a..b studies every day, at noon of it. */
create function pg_temp.days(a int, b int, d1 text, d2 text) returns void language plpgsql as $$
declare d date;
begin
  for d in select generate_series(d1::date, d2::date, interval '1 day')::date loop
    perform pg_temp.clock(d || ' 12:00+00');
    perform pg_temp.study(n, d::text) from generate_series(a, b) n;
  end loop;
end $$;
create function pg_temp.open(n int, seen jsonb default '{}') returns jsonb language plpgsql as $$
begin
  perform pg_temp.as_user(n);
  return public.streak_open(seen);
end $$;
create function pg_temp.n(u int) returns int language sql as $$ select (pg_temp.open(u) ->> 'n')::int $$;

-- ---------------------------------------------------------------- circles of 1 to 6
select pg_temp.person(n) from generate_series(1, 21) n;
select pg_temp.circle(k, k * (k - 1) / 2 + 1, k * (k + 1) / 2) from generate_series(1, 6) k;
select pg_temp.days(1, 21, '2027-03-01', '2027-03-03');
select is(array(select pg_temp.n(k * (k + 1) / 2) from generate_series(1, 6) k), array[3, 3, 3, 3, 3, 3], 'three days with everyone in are 3, whatever the size');
select pg_temp.clock('2027-03-04 12:00+00');
select pg_temp.study(n, '2027-03-04') from generate_series(16, 20) n; -- circle 6 but its last
select is(pg_temp.open(16) - '{days,seen,repair,fixed,lost,last,coins,repairs,people,best}'::text[],
  '{"n": 3, "in": 5, "of": 6, "day": "2027-03-04", "full": false, "circle": true}', 'five of six: the number stays');
select is(jsonb_array_length(pg_temp.open(16) -> 'people'), 6, 'with everyone listed');
select is(pg_temp.open(18) -> 'people' -> 0 ->> 'name', 'P18', 'the caller first');
select pg_temp.study(21, '2027-03-04');
select is(pg_temp.open(16) ->> 'n', '4', 'the last one in adds the day');
select is(pg_temp.open(16) ->> 'full', 'true', 'and it is complete');
select pg_temp.study(21, '2027-03-04');
select is(public.complete_guided_session(current_date, 'q1') ->> 'inserted', 'true', 'studying is also a session');
select is(pg_temp.n(16), 4, 'studying more adds nothing');
select is((select count(*)::int from public.circle_fire_lights where user_id = pg_temp.uid(21) and day = '2027-03-04'), 1, 'and the flame burns');

-- what is not studying
select pg_temp.person(30);
select pg_temp.as_user(30);
select public.set_heart_weather(current_date, 2);
select public.claim_quest_crate(current_date, 0, 2);
select is((select count(*)::int from public.studied_days where user_id = pg_temp.uid(30)), 0, 'the weather and a crate are not studying');

-- ---------------------------------------------------------------- one missed day, and the window
-- circle 2: 2 and 3, streak 3 after March 3
select pg_temp.study(2, '2027-03-04');
select pg_temp.clock('2027-03-04 23:59+00');
select is(pg_temp.open(2) -> 'repair', 'null', 'an open day breaks nothing');
select pg_temp.clock('2027-03-05 00:01+00');
select is(pg_temp.open(2) -> 'repair', '{"day": "2027-03-04", "you": false, "count": 1, "newest": "2027-03-04"}', 'it closes incomplete: someone missed it');
select is(pg_temp.open(3) -> 'repair' ->> 'you', 'true', 'and only they are told it was them');
select is(pg_temp.open(2) ->> 'n', '3', 'the number waits');
select is(pg_temp.open(2) -> 'days' ->> '2027-03-04', 'missed', 'the calendar shows it');
select pg_temp.days(2, 3, '2027-03-05', '2027-03-05');
select is(pg_temp.n(2), 3, 'a day studied meanwhile counts once it is mended');
-- a gifted repair
select pg_temp.as_user(3);
select throws_ok($$select public.repair_streak('2027-03-04')$$, 'no repair', 'without a gifted repair there is none to use');
select public.give_gift(pg_temp.uid(3), 'weekly', 'g' || n, '{"repair": 1}') from generate_series(1, 3) n;
select public.give_gift(pg_temp.uid(3), 'weekly', 'g1', '{"repair": 1}');
select is(pg_temp.open(3) ->> 'repairs', '2', 'two are held at most');
select is((select count(*)::int from public.pasture_gifts where user_id = pg_temp.uid(3) and contents ? 'repair' and claimed_at is null), 0, 'and wait for no farm');
select throws_ok($$select public.repair_streak('2027-03-02')$$, 'already mended', 'a complete day needs none');
select throws_ok($$select public.repair_streak('2027-02-02')$$, 'too late', 'an old day takes none');
select throws_ok($$select public.repair_streak(null)$$, 'too late', 'nor does no day');
select is(public.repair_streak('2027-03-04') ->> 'n', '4', 'mended: it holds the streak, adds nothing, and the day after counts');
select is(public.repair_streak('2027-03-04') ->> 'repairs', '1', 'asked again after a lost answer: nothing more is taken');
select is(pg_temp.open(2) -> 'fixed', '{"me": false, "day": "2027-03-04", "name": "P3"}', 'the others hear who did it');
select is(pg_temp.open(2) -> 'days' ->> '2027-03-04', 'repaired', 'the calendar too');
select pg_temp.as_user(2);
select throws_ok($$select public.repair_streak('2027-03-04')$$, 'already mended', 'whoever comes second is told');

-- the window: until the end of the second day after
select pg_temp.clock('2027-03-07 23:59+00'); -- circle 3 (4 to 6) missed the 4th, 5th, 6th
select is(pg_temp.open(4) ->> 'n', '0', 'three missed days in a row are lost');
select pg_temp.person(n) from generate_series(31, 34) n;
select pg_temp.clock('2027-03-10 12:00+00');
select pg_temp.circle(31, 31, 32);
select pg_temp.days(31, 32, '2027-03-10', '2027-03-12');
select pg_temp.study(31, '2027-03-13');
select pg_temp.days(31, 31, '2027-03-14', '2027-03-14');
select pg_temp.clock('2027-03-15 23:59+00');
select is(pg_temp.open(31) -> 'repair', '{"day": "2027-03-13", "you": false, "count": 2, "newest": "2027-03-14"}', 'two missed days are two repairs');
select pg_temp.clock('2027-03-16 00:01+00');
select is(pg_temp.open(31) - '{day,days,seen,fixed,coins,repairs,people,best,in,of,circle,full}'::text[],
  '{"n": 0, "last": null, "lost": "2027-03-14", "repair": null}', 'once the first is past, so is the streak');
select is(pg_temp.open(31) ->> 'best', '3', 'the best stays');
select throws_ok($$select public.repair_streak('2027-03-13')$$, 'too late', 'and no repair comes back for it');
select pg_temp.study(31, '2027-03-16');
select pg_temp.study(32, '2027-03-13');
select is(pg_temp.n(31), 1, 'a new walk starts, and a record that late changes nothing'); -- 32 rests by now
-- the third in a row, though the first two were mended
select pg_temp.clock('2027-03-10 12:00+00');
select pg_temp.person(35);
select pg_temp.days(35, 35, '2027-03-10', '2027-03-12');
update public.streak_people set repairs = 2 where user_id = pg_temp.uid(35);
select pg_temp.clock('2027-03-14 12:00+00');
select pg_temp.as_user(35);
select public.repair_streak('2027-03-13');
select pg_temp.clock('2027-03-15 12:00+00');
select is(public.repair_streak('2027-03-14') ->> 'n', '3', 'each missed day takes its own repair');
update public.streak_people set repairs = 1 where user_id = pg_temp.uid(35);
select pg_temp.clock('2027-03-16 12:00+00');
select throws_ok($$select public.repair_streak('2027-03-15')$$, 'too late', 'three in a row cannot be repaired');
select is(pg_temp.n(35), 0, 'and end it');

-- a streak of 1 has nothing to repair
select pg_temp.person(36);
select pg_temp.days(36, 36, '2027-03-16', '2027-03-16');
select pg_temp.clock('2027-03-18 12:00+00');
select is(pg_temp.open(36) - '{day,days,seen,fixed,coins,repairs,people,best,in,of,circle,full,last}'::text[], '{"n": 0, "lost": null, "repair": null}', 'under 2 nothing is offered');

-- ---------------------------------------------------------------- finished offline, heard late
select pg_temp.person(n) from generate_series(41, 42) n;
select pg_temp.clock('2027-04-01 12:00+00');
select pg_temp.circle(41, 41, 42);
select pg_temp.days(41, 42, '2027-04-01', '2027-04-03');
select pg_temp.study(41, '2027-04-04');
select pg_temp.days(41, 41, '2027-04-05', '2027-04-05');
select is(pg_temp.open(41) -> 'repair' ->> 'day', '2027-04-04', 'missed, as far as anyone knows');
select pg_temp.study(42, '2027-04-04');
select is(pg_temp.open(41) -> 'repair', 'null', 'the late finish mends it for nothing');
select is(pg_temp.n(41), 4, 'as if it had come in time');
select pg_temp.study(42, '2027-04-05');
select is(pg_temp.n(42), 5, 'and today counts');

-- ---------------------------------------------------------------- time zones, midnight and the date line
select pg_temp.person(51, 'Pacific/Kiritimati'); -- UTC+14
select pg_temp.person(52, 'Pacific/Pago_Pago');  -- UTC-11
select pg_temp.clock('2027-04-01 10:00+00');
select pg_temp.circle(51, 51, 52);
select pg_temp.clock('2027-04-10 10:30+00'); -- the 11th for one, the 9th for the other
select is(pg_temp.open(51) ->> 'day', '2027-04-11', 'each has their own date');
select is(pg_temp.open(52) ->> 'day', '2027-04-09', 'two apart across the date line');
update public.streaks set base = 5, n = 5, mended = 5, through = '2027-04-07' where gid = pg_temp.cid(51);
delete from public.streak_days where gid = pg_temp.cid(51) and day > '2027-04-07';
insert into public.studied_days select u, d::date from unnest(array[pg_temp.uid(51), pg_temp.uid(52)]) u, generate_series(date '2027-04-05', date '2027-04-08', interval '1 day') d
  on conflict do nothing;
select is(pg_temp.n(51), 6, 'the 8th is complete');
select pg_temp.study(51, '2027-04-09');
select pg_temp.study(51, '2027-04-10');
select pg_temp.clock('2027-04-10 10:59+00');
select is(pg_temp.open(51) -> 'repair', 'null', 'the 9th is open while it is still the 9th somewhere');
select pg_temp.study(52, '2027-04-09');
select is(pg_temp.n(51), 7, 'so the last one may still finish it');
select pg_temp.clock('2027-04-11 10:59+00');
select is(pg_temp.open(51) -> 'repair', 'null', 'the 10th ends at 11:00 UTC for the last of them');
select pg_temp.clock('2027-04-11 11:01+00');
select is(pg_temp.open(51) -> 'repair' ->> 'day', '2027-04-10', 'and is missed after that');
select pg_temp.person(53, 'Not/AZone');
select pg_temp.study(53, '2027-04-11');
select is(pg_temp.n(53), 1, 'a time zone nobody knows does not stop a reading');

-- ---------------------------------------------------------------- joining, leaving, resting and waking
select pg_temp.person(n) from generate_series(61, 66) n;
select pg_temp.clock('2027-05-01 12:00+00');
select pg_temp.circle(61, 61, 62);
select pg_temp.days(61, 62, '2027-05-01', '2027-05-04');
select pg_temp.clock('2027-05-05 09:00+00');
insert into public.circle_members (circle_id, user_id, joined_at) values (pg_temp.cid(61), pg_temp.uid(63), public.pasture_now());
select is(pg_temp.n(63), 4, 'whoever joins has the streak as it is');
select is(pg_temp.open(63) -> 'seen' ->> 'roll', '2027-05-05', 'with no news of days before');
select is(pg_temp.open(61) -> 'people' -> 2 ->> 'name' || (pg_temp.open(61) -> 'people' -> 2 ->> 'counts') || (pg_temp.open(61) -> 'people' -> 2 ->> 'rest'),
  'P63falsefalse', 'whoever joined today is shown, not waited for, and not resting');
select pg_temp.study(61, '2027-05-05');
select pg_temp.study(62, '2027-05-05');
select is(pg_temp.n(61), 5, 'the day they join does not wait for them');
select pg_temp.study(63, '2027-05-05'); -- their first: from now on they are waited for
select pg_temp.days(61, 62, '2027-05-06', '2027-05-06');
select is(pg_temp.n(61), 5, 'the next one does');
select pg_temp.study(63, '2027-05-06');
select is(pg_temp.n(61), 6, 'and they complete it');
-- 63 misses the 7th, 8th and 9th; each is mended or lost, then they rest
update public.streak_people set repairs = 2 where user_id = pg_temp.uid(61);
select pg_temp.days(61, 62, '2027-05-07', '2027-05-08');
select pg_temp.as_user(61);
select public.repair_streak('2027-05-07');
select pg_temp.days(61, 62, '2027-05-09', '2027-05-09');
select pg_temp.as_user(61);
select public.repair_streak('2027-05-08');
select pg_temp.days(61, 62, '2027-05-10', '2027-05-10');
select is(pg_temp.open(61) - '{days,seen,fixed,coins,repairs,people,best,circle,repair,last,day}'::text[], '{"n": 1, "in": 2, "of": 2, "full": true, "lost": "2027-05-09"}',
  'after three missed days they rest: the day no longer waits for them');
select is(pg_temp.open(61) -> 'people' -> 2 ->> 'name' || (pg_temp.open(61) -> 'people' -> 2 ->> 'counts') || (pg_temp.open(61) -> 'people' -> 2 ->> 'rest'),
  'P63falsetrue', 'and they are shown, asleep');
select is(pg_temp.open(63) - '{day,days,seen,fixed,coins,repairs,people,best,circle,repair,last,lost,n,full}'::text[], '{"in": 2, "of": 2}', 'they read the same count as everyone');
select pg_temp.days(61, 62, '2027-05-11', '2027-05-11');
select pg_temp.study(63, '2027-05-11');
select is(pg_temp.open(61) ->> 'in', '3', 'studying wakes them');
select pg_temp.days(61, 62, '2027-05-12', '2027-05-12');
select is(pg_temp.n(61), 2, 'and from the next day they count again');
select pg_temp.study(63, '2027-05-12');
select is(pg_temp.n(61), 3, 'with everyone in it is complete');
-- leaving
select pg_temp.days(61, 62, '2027-05-13', '2027-05-13');
select pg_temp.as_user(63);
select public.leave_circle();
select is(pg_temp.n(61), 4, 'the day does not wait for someone who left');
select is(pg_temp.n(63), 3, 'they keep the number');
select pg_temp.study(63, '2027-05-13');
select is(pg_temp.n(63), 4, 'and go on alone');
select pg_temp.study(61, '2027-05-14');
select pg_temp.clock('2027-05-15 12:00+00');
select is(pg_temp.open(61) -> 'repair' ->> 'day', '2027-05-14', '62 missed a day');
select pg_temp.as_user(62);
select public.leave_circle();
select is(pg_temp.open(61) -> 'repair' ->> 'day', '2027-05-14', 'leaving neither mends it');
select is(pg_temp.n(61), 4, 'nor ends the streak');
delete from auth.users where id = pg_temp.uid(62);
select is(pg_temp.n(61), 4, 'nor does deleting the account');
-- a new circle takes over its founder's own streak
select pg_temp.days(64, 64, '2027-05-15', '2027-05-17');
insert into public.circles (id, name, created_by) values (pg_temp.cid(64), 'New', pg_temp.uid(64));
insert into public.circle_members (circle_id, user_id, joined_at) values (pg_temp.cid(64), pg_temp.uid(64), public.pasture_now());
select is(pg_temp.n(64), 3, 'a new circle starts with the streak of whoever made it');
insert into public.circle_members (circle_id, user_id, joined_at) values (pg_temp.cid(64), pg_temp.uid(65), public.pasture_now());
select pg_temp.days(64, 65, '2027-05-18', '2027-05-18');
select is(pg_temp.n(65), 4, 'and grows with both in');
-- an empty circle keeps nothing for whoever finds its code later
select pg_temp.as_user(64);
select public.leave_circle();
select pg_temp.as_user(65);
select public.leave_circle();
select pg_temp.days(66, 66, '2027-05-22', '2027-05-23');
insert into public.circle_members (circle_id, user_id, joined_at) values (pg_temp.cid(64), pg_temp.uid(66), public.pasture_now());
select is(pg_temp.n(66), 2, 'they bring their own');

-- ---------------------------------------------------------------- alone
select pg_temp.person(71);
select pg_temp.days(71, 71, '2027-06-01', '2027-06-02');
select is(pg_temp.open(71) - '{days,seen,fixed,coins,repairs,people,best,repair,last,lost,day}'::text[], '{"n": 2, "in": 1, "of": 1, "full": true, "circle": false}', 'alone, the day is complete at once');
select pg_temp.clock('2027-06-04 12:00+00');
select is(pg_temp.open(71) -> 'repair', '{"day": "2027-06-03", "you": true, "count": 1, "newest": "2027-06-03"}', 'and missed the same way');

-- ---------------------------------------------------------------- moments seen
select is(pg_temp.open(71, '{"first": "2027-06-02", "roll": "2027-06-02"}') -> 'seen', '{"first": "2027-06-02", "roll": "2027-06-02", "repair": null, "mended": null, "lost": null}', 'what a phone has shown is kept');
select is(pg_temp.open(71, '{"first": "2027-06-01", "repair": "2027-06-03"}') -> 'seen', '{"first": "2027-06-02", "roll": "2027-06-02", "repair": "2027-06-03", "mended": null, "lost": null}', 'and never goes back');
select is(pg_temp.open(71, '{"first": "2099-01-01"}') -> 'seen' ->> 'first', '2027-06-05', 'a phone with a wrong clock hides one day at most');

-- ---------------------------------------------------------------- coins
select pg_temp.person(n) from generate_series(81, 83) n;
select pg_temp.clock('2027-06-10 12:00+00');
select pg_temp.circle(81, 81, 82);
select pg_temp.days(81, 82, '2027-06-10', '2027-06-12');
select pg_temp.study(81, '2027-06-13');
select pg_temp.clock('2027-06-14 12:00+00');
insert into public.pasture_farms (user_id, tz, farm_day, coins, earned) select pg_temp.uid(n), 'UTC', public.pasture_day('UTC'), 700, 90 from generate_series(81, 83) n;
create function pg_temp.farm(p_coins int) returns jsonb language sql as $$
  select jsonb_build_object('day', 1, 'fd', date '2027-06-14' - date '1970-01-01', 'ch', 1, 'coins', p_coins, 'earned', 90)
$$;
create function pg_temp.pay(p_c int, p_day text) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('t', 'repair', 'd', 1, 'id', p_day, 'c', p_c))
$$;
set local role authenticated;
select pg_temp.as_user(83);
select throws_ok($$select public.pasture_commit(0, pg_temp.farm(400), pg_temp.pay(300, '2027-06-13'))$$, 'too late', 'someone outside the circle cannot repair its day');
select is((select coins from public.pasture_farms), 700, 'and pays nothing');
select pg_temp.as_user(82);
select throws_ok($$select public.pasture_commit(0, pg_temp.farm(699), pg_temp.pay(1, '2027-06-13'))$$, 'bad price', 'the server prices the repair');
select throws_ok($$select public.pasture_commit(0, pg_temp.farm(700), pg_temp.pay(300, '2027-06-13'))$$, 'bad coins', 'and counts the coins');
select is(public.pasture_commit(0, pg_temp.farm(400), pg_temp.pay(300, '2027-06-13')) ->> 'ok', 'true', '300 coins mend it');
select is((select coins || ' ' || earned from public.pasture_farms), '400 90', 'they do not count against the chapter');
select pg_temp.as_user(81);
select is(public.streak_open() -> 'fixed' ->> 'name', 'P82', 'done for the whole circle');
select throws_ok($$select public.pasture_commit(0, pg_temp.farm(400), pg_temp.pay(300, '2027-06-13'))$$, 'already mended', 'the second to pay is refused');
select is((select coins from public.pasture_farms), 700, 'and keeps the coins');
reset role;
update public.pasture_farms set coins = 299 where user_id = pg_temp.uid(81);
select pg_temp.clock('2027-06-15 12:00+00'); -- the 14th was missed by both
set local role authenticated;
select throws_ok($$select public.pasture_commit(0, pg_temp.farm(-1), pg_temp.pay(300, '2027-06-14'))$$, 'bad coins', 'too few coins repair nothing');
select is(public.streak_open() -> 'repair' ->> 'day', '2027-06-14', 'and the day still waits');
select is(public.streak_open() ->> 'coins', '299', 'the app knows the balance');
select throws_ok($$select public.pasture_commit(0, pg_temp.farm(149), '[{"t": "freeze", "d": 1, "c": 150}]')$$, 'bad event', 'no freeze is sold');
select is(public.pasture_open('UTC') ? 'freezes', false, 'and older apps are not offered one');

-- ---------------------------------------------------------------- who may look and write
select throws_ok($$select public.streak_settle(pg_temp.cid(1))$$, '42501', null, 'nobody works out another streak');
select throws_ok($$select public.streak_mend(pg_temp.uid(82), '2027-06-14')$$, '42501', null, 'or mends in the name of another');
select throws_ok($$select public.streak_reminder(pg_temp.uid(82))$$, '42501', null, 'or reads their reminder');
select throws_ok($$select public.streak_begin()$$, '42501', null, 'or begins again');
select is((select count(*)::int from public.studied_days) + (select count(*)::int from public.streaks) + (select count(*)::int from public.streak_days)
  + (select count(*)::int from public.streak_people), 0, 'and the tables show nobody anything');
select throws_ok($$insert into public.studied_days (user_id, day) values (auth.uid(), '2027-06-14')$$, '42501', null, 'no study without studying');
select throws_ok($$insert into public.streak_people (user_id, repairs) values (auth.uid(), 2)$$, '42501', null, 'no repairs for the taking');
select throws_ok($$select lit_at from public.circle_fire_lights$$, '42501', null, 'since when another flame burns is not told');
select is((select count(distinct user_id)::int from public.circle_fire_lights), 2, 'that it burns is');
select is((select array_agg(k order by k) from jsonb_object_keys(public.streak_open() -> 'people' -> 1) k), array['counts', 'id', 'in', 'name', 'rest'], 'of others: their name, in or not, and whether the day waits for them');
select set_config('request.jwt.claim.sub', '', true);
select throws_ok($$select public.streak_open()$$, 'not allowed', 'signed out there is no streak');
select throws_ok($$select public.repair_streak('2027-06-14')$$, 'not allowed', 'and nothing to repair');
reset role;

-- ---------------------------------------------------------------- reminders
select is(public.streak_reminder(pg_temp.uid(81)), '{"n": 3, "in": 0, "of": 2, "circle": true, "repair": "2027-06-14", "waiting": true}', 'the morning after: a repair to tell of');
update public.streak_people set pushed = '2027-06-14' where user_id = pg_temp.uid(81);
select is(public.streak_reminder(pg_temp.uid(81)) -> 'repair', 'null', 'once');
select is(pg_temp.open(82, '{"repair": "2027-06-14"}') -> 'seen' ->> 'repair', '2027-06-14', 'and not to someone');
select is(public.streak_reminder(pg_temp.uid(82)) -> 'repair', 'null', 'who has seen it');
select pg_temp.study(82, '2027-06-15');
select is(public.streak_reminder(pg_temp.uid(82)) - '{n,repair,circle}'::text[], '{"in": 1, "of": 2, "waiting": false}', 'whoever is in is not reminded');
select is(public.streak_at_risk(pg_temp.uid(82)), 0, 'nor by the older function');

-- ---------------------------------------------------------------- the starting number
select pg_temp.person(n) from generate_series(91, 96) n;
select pg_temp.clock('2027-07-10 12:00+00');
select pg_temp.circle(91, 91, 92);
select pg_temp.circle(93, 93, 93);
alter table public.reading_log disable trigger streak_reading;
-- as it was before this migration: fires of whoever opened the app, one circle lit tonight and one not
insert into public.circle_fire_lights (user_id, circle_id, day) select pg_temp.uid(92), pg_temp.cid(91), date '2027-07-10' - n from generate_series(0, 4) n;
insert into public.circle_fire_lights (user_id, circle_id, day) select pg_temp.uid(93), pg_temp.cid(93), date '2027-07-10' - n from generate_series(1, 4) n;
select pg_temp.study(94, (date '2027-07-10' - n)::text) from generate_series(0, 6) n where n <> 2;
insert into public.streak_freezes values (pg_temp.uid(94), '2027-07-08');
select pg_temp.study(95, (date '2027-06-10' - n)::text) from generate_series(1, 9) n;
insert into public.streak_freeze_bank values (pg_temp.uid(94), 2);
delete from public.streaks;
delete from public.streak_people;
delete from public.studied_days where user_id in (select pg_temp.uid(n) from generate_series(91, 96) n);
alter table public.reading_log enable trigger streak_reading;
select public.streak_begin();
select is(pg_temp.n(91), 5, 'a circle starts from its "Day N together"');
select is(pg_temp.n(93), 5, 'also when nobody has lit tonight');
select is(pg_temp.n(94), 6, 'alone from their own streak, the frozen day held and not added');
select is(pg_temp.open(94) -> 'days' ->> '2027-07-08', 'repaired', 'which reads as a repaired one');
select is(pg_temp.open(94) ->> 'repairs', '2', 'bought freezes are gifted repairs');
select is(pg_temp.open(94) ->> 'last' <= pg_temp.open(94) -> 'seen' ->> 'roll', true, 'and nothing old is announced');
select is(pg_temp.open(95) ->> 'n', '0', 'a streak that was over is over');
select is(pg_temp.open(95) ->> 'best', '9', 'the best stays');
select public.streak_begin();
select is(pg_temp.n(91), 5, 'beginning again changes nothing');
select pg_temp.clock('2027-07-11 12:00+00');
select is(pg_temp.open(91) -> 'repair', 'null', 'the first day of the rule cannot be missed');
select is(pg_temp.n(91), 5, 'so nobody loses a streak to it');

-- ---------------------------------------------------------------- what older apps call
select pg_temp.as_user(94);
select is(public.current_streak(), 6, 'current_streak gives the shared number');
select is(public.use_streak_freeze(), false, 'no freeze is free');
select throws_ok($$select public.redeem('streak_freeze')$$, 'bank full', 'or sold');
select throws_ok($$select public.current_streak(pg_temp.uid(91))$$, 'not allowed', 'and nobody asks for another');
select pg_temp.as_user(91);
select is(public.circle_tonight(current_date) ->> 'streak', '5', 'the Circle tab too');

select * from finish();
rollback;
