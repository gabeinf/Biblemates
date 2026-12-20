-- pgTAP, run by scripts/db-test.sh. Guided sessions: one completion, one 5-seed payment and one streak day per user,
-- session and day; Resume points; goal sessions share the daily-goal row; a prayer posts to the Circle once.
begin;
select plan(36);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'), -- You
  ('00000000-0000-0000-0000-0000000000a2'), -- Rachel
  ('00000000-0000-0000-0000-0000000000a3'), -- in another circle
  ('00000000-0000-0000-0000-0000000000a4'); -- no circle at all
update public.notification_prefs set timezone = 'UTC'
 where user_id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a4');
insert into public.circles (id, name, created_by) values
  ('00000000-0000-0000-0000-0000000000c1', 'Family', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000c2', 'Elsewhere', '00000000-0000-0000-0000-0000000000a3');
insert into public.circle_members (circle_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a3');

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a' || n, true)
$$;
create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000a' || n)::uuid $$;

set local role authenticated;
select pg_temp.as_user(1);

-- ---------------------------------------------------------------- completion is idempotent
select is((public.complete_guided_session(current_date, 'q1') ->> 'inserted'), 'true', 'the first completion inserts');
select is((public.complete_guided_session(current_date, 'q1') ->> 'inserted'), 'false', 'a double tap inserts nothing');
select is((public.complete_guided_session(current_date, 'q1') ->> 'seeds'), '0', 'and pays nothing');
select is((public.complete_guided_session(current_date, 'q2') ->> 'seeds'), '5', 'another quest session pays on its own');
select is((public.complete_guided_session(current_date - 1, 'q1') ->> 'seeds'), '5', 'the same session on another day pays again');
select is((public.complete_guided_session(current_date - 1, 'q1') ->> 'inserted'), 'false', 'its offline replay inserts nothing');
select is((select count(*)::int from public.guided_session_completions where session_id = 'q1' and day = current_date), 1,
  'exactly one completion row per user, session and day');

-- ---------------------------------------------------------------- validation
select throws_ok($$select public.complete_guided_session(current_date, 'nap')$$, 'bad session', 'an unknown session is rejected');
select throws_ok($$select public.complete_guided_session(null, 'q1')$$, 'bad day', 'a null day is rejected');
select throws_ok($$select public.complete_guided_session(current_date + 2, 'q1')$$, 'bad day', 'a day two ahead is rejected');
select throws_ok($$select public.complete_guided_session(current_date - 3, 'q1')$$, 'bad day', 'a day more than two back is rejected');
select throws_ok($$select public.save_session_progress(current_date, 'q1', 9)$$, 'bad step', 'a step out of range is rejected');
select throws_ok($$select public.save_session_progress(current_date, 'q3', 1, '[1]')$$, 'bad step', 'a ctx that is not an object is rejected');

-- ---------------------------------------------------------------- goal sessions share the daily-goal row
select is((public.complete_guided_session(current_date, 'love') ->> 'seeds'), '5', 'a goal session pays 5');
select is((select count(*)::int from public.daily_goal_completions where goal_key = 'love' and day = current_date), 1, 'and marks the daily goal');
select is(public.complete_daily_goal(current_date, 'love'), 0, 'the goal path pays nothing after the session did');
select is(public.complete_daily_goal(current_date, 'pray'), 5, 'the goal path first ...');
select is((public.complete_guided_session(current_date, 'pray', '{}') ->> 'seeds'), '0', '... and then the session pays nothing');
select is((select count(*)::int from public.guided_session_completions where session_id = 'pray' and day = current_date), 1,
  'but still records the session');

-- ---------------------------------------------------------------- Resume
select public.save_session_progress(current_date, 'q3', 1, '{"things":["Family","Friends","Food"]}');
select public.save_session_progress(current_date, 'q3', 1, '{"things":["Family","Friends","Rest"]}');
select is((select count(*)::int from public.guided_session_progress where session_id = 'q3'), 1, 'a Resume point is one row per session and day');
select is((select ctx -> 'things' ->> 2 from public.guided_session_progress where session_id = 'q3'), 'Rest', 'last write wins');
select public.complete_guided_session(current_date, 'q3');
select is((select count(*)::int from public.guided_session_progress where session_id = 'q3'), 0, 'finishing clears the Resume point');
select public.save_session_progress(current_date, 'q3', 1, '{}');
select is((select count(*)::int from public.guided_session_progress where session_id = 'q3'), 0, 'a late save for a finished session is dropped');

-- ---------------------------------------------------------------- prayer posts to the Circle
reset role;
insert into public.prayer_requests (id, circle_id, user_id, body) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a2', 'Exam this week');
set local role authenticated;
select pg_temp.as_user(1);
select public.complete_guided_session(current_date - 2, 'qc', '{"who":"Rachel","whoId":"00000000-0000-0000-0000-0000000000a2"}');
select is((select count(*)::int from public.encouragements where from_user = pg_temp.uid(1) and prayer_request_id = '00000000-0000-0000-0000-00000000e001'), 1,
  'a prayer lands on the friend''s open request (the Circle''s "I prayed")');
select public.complete_guided_session(current_date - 2, 'qc', '{"who":"Rachel","whoId":"00000000-0000-0000-0000-0000000000a2"}');
select is((select count(*)::int from public.encouragements where from_user = pg_temp.uid(1)), 1, 'a replay posts nothing more');
reset role;
update public.prayer_requests set answered_at = now();
set local role authenticated;
select pg_temp.as_user(1);
select public.complete_guided_session(current_date - 1, 'pray', '{"whoId":"00000000-0000-0000-0000-0000000000a2"}');
select is((select count(*)::int from public.encouragements where from_user = pg_temp.uid(1) and prayer_request_id is null and kind = 'praying'), 1,
  'a friend with no open request still gets a plain "praying for you"');
select public.complete_guided_session(current_date, 'q0', '{"whoId":"00000000-0000-0000-0000-0000000000a2"}');
select is((select count(*)::int from public.encouragements where from_user = pg_temp.uid(1)), 2, 'only prayer sessions post');
select public.complete_guided_session(current_date - 1, 'qc', '{"whoId":"00000000-0000-0000-0000-0000000000a3"}');
select is((select count(*)::int from public.encouragements where from_user = pg_temp.uid(1)), 2, 'someone outside my circle is never prayed for');
select public.complete_guided_session(current_date - 1, 'q2', '{"whoId":"not-a-uuid"}');
select is((select count(*)::int from public.encouragements where from_user = pg_temp.uid(1)), 2, 'a junk id is ignored without failing the completion');

-- ---------------------------------------------------------------- clients cannot write the tables directly
select throws_ok(
  $$insert into public.guided_session_completions (user_id, session_id, day) values ('00000000-0000-0000-0000-0000000000a1', 'q0', current_date + 1)$$,
  '42501', null, 'direct insert into completions is denied');
select throws_ok(
  $$insert into public.guided_session_progress (user_id, session_id, day, step) values ('00000000-0000-0000-0000-0000000000a1', 'q0', current_date, 1)$$,
  '42501', null, 'direct insert into progress is denied');

-- ---------------------------------------------------------------- another user sees and affects only their own rows
select pg_temp.as_user(4);
select is((select count(*)::int from public.guided_session_completions), 0, 'another user does not see my completions');
select is((public.complete_guided_session(current_date, 'q1') ->> 'inserted'), 'true', 'they complete the same session independently');

-- ---------------------------------------------------------------- the streak counts a session day
reset role;
select is(public.current_streak('00000000-0000-0000-0000-0000000000a4', current_date), 1, 'a session day counts as a streak day');
select ok(public.did_read_on('00000000-0000-0000-0000-0000000000a1', 'UTC', current_date), 'did_read_on sees a session day');
select is(
  (select sum(amount)::int from public.seed_ledger where user_id = '00000000-0000-0000-0000-0000000000a1' and reason in ('goal', 'session')),
  55, 'the ledger holds exactly eleven 5-seed payments for the first user, none doubled');

select * from finish();
rollback;
