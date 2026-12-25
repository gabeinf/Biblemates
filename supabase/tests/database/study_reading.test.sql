-- pgTAP, run by scripts/db-test.sh. Study tab: one gift per user and day, for the first chapter; plan days validated and
-- marked once; reading days count toward the streak; clients cannot write the tables or the ledger directly.
begin;
select plan(30);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000f1'),
  ('00000000-0000-0000-0000-0000000000f2');
update public.notification_prefs set timezone = 'UTC' where user_id in ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2');

create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"sub":"' || u || '","role":"authenticated"}', true)
$$;

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');

-- the first chapter of a day pays; a repeat (double tap, reopen, offline replay) and every later chapter pay nothing
select is(public.complete_reading(current_date, 'JHN', 3), 1, 'the first chapter of the day gives a mixed seed');
select is(public.complete_reading(current_date, 'JHN', 3), 0, 'the same chapter the same day pays nothing');
select is(public.complete_reading(current_date, 'JHN', 4), 0, 'the second chapter of the day pays nothing');
select is(public.complete_reading(current_date - 1, 'JHN', 3), 1, 'the same chapter on another day pays again');
select is(public.complete_reading(current_date - 1, 'JHN', 3), 0, 'its offline retry pays nothing');

-- validation
select throws_ok($$select public.complete_reading(null, 'JHN', 3)$$, 'bad day', 'null day is rejected');
select throws_ok($$select public.complete_reading(current_date + 2, 'JHN', 3)$$, 'bad day', 'a day two ahead is rejected');
select throws_ok($$select public.complete_reading(current_date - 3, 'JHN', 3)$$, 'bad day', 'a day more than two back is rejected');
select throws_ok($$select public.complete_reading(current_date, 'john', 3)$$, 'bad chapter', 'a bad book id is rejected');
select throws_ok($$select public.complete_reading(current_date, 'JHN', 0)$$, 'bad chapter', 'chapter 0 is rejected');
select throws_ok($$select public.complete_reading(current_date, 'AAA', 1)$$, 'bad chapter', 'a book that does not exist is rejected');
select throws_ok($$select public.complete_reading(current_date, 'JHN', 22)$$, 'bad chapter', 'a chapter past the end of the book is rejected');

-- plan days: the passage must be the plan day's chapter; the day is marked once
select throws_ok($$select public.complete_reading(current_date, 'PSA', 22, 'psalms-30', 6)$$, 'bad plan day', 'a chapter that is not that plan day is rejected');
select throws_ok($$select public.complete_reading(current_date, 'PSA', 23, 'nope-1', 6)$$, 'bad plan day', 'an unknown plan is rejected');
select is(public.complete_reading(current_date, 'PSA', 23, 'psalms-30', 6), 0, 'a plan day read later in the day pays nothing more');
select is(public.complete_reading(current_date, 'PSA', 23, 'psalms-30', 6), 0, 'finishing it again pays nothing');
select is((select completed_days from public.reading_plan_progress where plan_id = 'psalms-30'), array[6], 'the plan day is marked once');
-- read from the Bible first, then opened from the plan: the day completes with no second payment
select is(public.complete_reading(current_date, 'PSA', 24), 0, 'nor does a chapter outside the plan');
select is(public.complete_reading(current_date, 'PSA', 24, 'psalms-30', 7), 0, 'the same chapter as a plan day pays nothing more');
select is((select completed_days from public.reading_plan_progress where plan_id = 'psalms-30'), array[6, 7], 'but the plan day still completes');
select is((select plan_day from public.reading_log where day = current_date and book_id = 'PSA' and chapter = 24), 7, 'and that reading is marked as the plan day');

-- one active plan at a time
select public.start_reading_plan('luke-24', current_date);
select public.start_reading_plan('psalms-30', current_date);
select is((select array_agg(plan_id order by plan_id) from public.reading_plan_progress where active), array['psalms-30'], 'starting a plan switches the active one');
select is((select completed_days from public.reading_plan_progress where plan_id = 'psalms-30'), array[6, 7], 'switching back keeps the progress');
select throws_ok($$select public.start_reading_plan('nope-1', current_date)$$, 'bad plan', 'an unknown plan cannot be started');

-- clients cannot write the log, the progress or the ledger directly
select throws_ok(
  $$insert into public.reading_log (user_id, day, book_id, chapter) values ('00000000-0000-0000-0000-0000000000f1', current_date, 'GEN', 1)$$,
  '42501', null, 'direct insert into the reading log is denied');

-- one gift a day, however many chapters
select is((select sum(public.complete_reading(current_date - 2, 'PSA', n)) from generate_series(1, 25) n)::int, 1, 'only the first chapter of a day pays');

-- another user sees and affects only their own rows
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select is((select count(*)::int from public.reading_log), 0, 'another user does not see my reading');
select is(public.complete_reading(current_date, 'JHN', 3), 1, 'another user reads the same chapter independently');

reset role;
select is(
  (select sum((contents->>'mixed')::int)::int from public.pasture_gifts where source = 'reading' and user_id = '00000000-0000-0000-0000-0000000000f1'),
  3, 'three days read, three mixed seeds');

-- streak: reading days count like finished study days (current_streak only answers for the caller)
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select is(public.current_streak('00000000-0000-0000-0000-0000000000f1', current_date), 3, 'reading today, yesterday and the day before is a 3-day streak');

select * from finish();
rollback;
