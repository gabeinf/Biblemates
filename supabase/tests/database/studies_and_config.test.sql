-- pgTAP, run by `supabase test db`. The circle's next study: who may pick it, when it begins, and what the server does when nobody
-- picks; and app_config. Two phones asking at once: supabase/tests/concurrency.sh.
begin;
select plan(48);

create function pg_temp.id(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000090' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.id(n)::text, true) $$;
-- The clock of the whole test: noon UTC, so it is the same date in New York and, from here, already the next one in Kiritimati.
create function pg_temp.at(d date, h int default 12) returns void language sql as $$ select set_config('test.now', (d + make_interval(hours => h))::text || '+00', true) $$;
create or replace function public.pasture_now() returns timestamptz language sql stable as $$ select current_setting('test.now')::timestamptz $$;
/** What the circle reads on a date, as services/study.ts chooses it: "title day". */
create function pg_temp.reads(c int, d date) returns text language sql as $$
  select s.title || ' ' || least(greatest(d - c.started_on + 1, 1), s.total_days)
    from public.circle_studies c join public.studies s on s.id = c.study_id
   where c.circle_id = pg_temp.id($1) order by (c.started_on <= d) desc, c.created_at desc limit 1 $$;
create function pg_temp.rows(c int) returns int language sql as $$ select count(*)::int from public.circle_studies where circle_id = pg_temp.id(c) $$;

select pg_temp.at('2027-03-01');
delete from public.studies;
insert into public.studies (id, slug, title, description, total_days) values
  (pg_temp.id(51), 't-a', 'Abide', 'A', 7), (pg_temp.id(52), 't-f', 'Fear', 'F', 7), (pg_temp.id(53), 't-r', 'Rest', 'R', 3),
  (pg_temp.id(54), 't-0', 'Aaa empty', '', 7);
insert into public.study_days (study_id, day_number, title, book_id, chapter, question)
  select s.id, n, 'D' || n, 'JHN', n, 'Q' from public.studies s, generate_series(1, s.total_days) n where s.slug <> 't-0';
update public.studies set status = 'published' where slug <> 't-0';
insert into auth.users (id, email) select pg_temp.id(n), 's' || n || '@example.com' from generate_series(1, 9) n;
update public.notification_prefs set timezone = 'UTC' where user_id in (select pg_temp.id(n) from generate_series(1, 9) n);
insert into public.circles (id, name, created_by) values (pg_temp.id(90), 'Two', pg_temp.id(1)), (pg_temp.id(91), 'One', pg_temp.id(3)), (pg_temp.id(92), 'Zones', pg_temp.id(4));
insert into public.circle_members (circle_id, user_id, role) values
  (pg_temp.id(90), pg_temp.id(1), 'owner'), (pg_temp.id(90), pg_temp.id(2), 'member'), (pg_temp.id(91), pg_temp.id(3), 'owner'),
  (pg_temp.id(92), pg_temp.id(4), 'owner'), (pg_temp.id(92), pg_temp.id(5), 'member');
insert into public.circle_studies (circle_id, study_id, started_on, created_at)
  select pg_temp.id(c), pg_temp.id(52), '2027-03-01', '2026-01-01' from unnest(array[90, 91, 92]) c;

-- ---------------------------------------------------------------- who may
select ok(not has_function_privilege('anon', f, 'execute'), f || ' is not for the signed out')
  from unnest(array['public.start_study(uuid)', 'public.keep_circle_study()', 'public.begin_circle_study(uuid, uuid)']) f;
select ok(not has_function_privilege('authenticated', 'public.begin_circle_study(uuid, uuid)', 'execute'), 'beginning any circle''s study is not for the app');
select pg_temp.at('2027-03-07');
select pg_temp.act(2);
select throws_ok($$ select public.start_study(pg_temp.id(51)) $$, 'P0001', 'Only the owner can change the circle', 'a member does not pick');
select pg_temp.act(9);
select throws_ok($$ select public.start_study(pg_temp.id(51)) $$, 'P0001', 'Only the owner can change the circle', 'nor somebody without a circle');
select is(public.keep_circle_study(), false, 'who has nothing to keep');
select pg_temp.act(1);
select throws_ok($$ select public.start_study(pg_temp.id(54)) $$, 'P0001', 'This study is not ready yet', 'a study without its days cannot be picked');
select throws_ok($$ select public.start_study(pg_temp.id(1)) $$, 'P0001', 'This study is not ready yet', 'nor one that is not there');
select is(pg_temp.rows(90), 1, 'and nothing changed');

-- ---------------------------------------------------------------- the owner picks on the last day
select set_config('request.jwt.claim.sub', '', true);
insert into public.day_completions (user_id, circle_study_id, day_number)
  select pg_temp.id(1), id, 7 from public.circle_studies where circle_id = pg_temp.id(90);
select pg_temp.act(1);
create temp table kept as select (select count(*) from public.day_completions) as days, (select count(*) from public.studied_days) as studied;
select is((public.start_study(pg_temp.id(51))).started_on, '2027-03-08'::date, 'it begins tomorrow');
select is((public.start_study(pg_temp.id(51))).started_on, '2027-03-08'::date, 'the same pick again');
select is(pg_temp.rows(90), 2, 'is the same study');
select is(pg_temp.reads(90, '2027-03-07'), 'Fear 7', 'today everyone still has the last day');
select is(pg_temp.reads(90, '2027-03-08'), 'Abide 1', 'and tomorrow the new first one');
select is((public.start_study(pg_temp.id(53))).started_on, '2027-03-08'::date, 'the owner thinks again');
select is(pg_temp.reads(90, '2027-03-08'), 'Rest 1', 'and the last word counts');
select is((select count(*)::int from public.circle_studies where circle_id = pg_temp.id(90) and status = 'active'), 1, 'one study is on');
select is(public.keep_circle_study(), false, 'with a study to come there is nothing to do');

-- ---------------------------------------------------------------- the owner changes it half way
select pg_temp.at('2027-03-09');
select is((public.start_study(pg_temp.id(51))).started_on, '2027-03-10'::date, 'half way: today''s reading stays');
select is(pg_temp.reads(90, '2027-03-09'), 'Rest 2', 'that is day 2');
select ok(days = (select count(*) from public.day_completions) and studied = (select count(*) from public.studied_days), 'finished days and the streak''s days are all there')
  from kept;

-- ---------------------------------------------------------------- nobody picks
select pg_temp.act(3);
select pg_temp.at('2027-03-07', 23);
select is(public.keep_circle_study(), false, 'on the last day it waits');
select pg_temp.at('2027-03-08', 23);
select is(public.keep_circle_study(), false, 'and the whole day after');
select pg_temp.at('2027-03-09', 0);
select is(public.keep_circle_study(), true, 'then it begins by itself');
select is(public.keep_circle_study(), false, 'once');
select is(pg_temp.reads(91, '2027-03-09'), 'Abide 1', 'with the first study not done yet, at its first day; one without days is passed over');
select pg_temp.at('2027-04-20');
select is(public.keep_circle_study(), true, 'after weeks away too');
select is(pg_temp.reads(91, '2027-04-20'), 'Rest 1', 'at day 1 of the next, not somewhere in the middle');
select pg_temp.at('2027-04-24');
select is(public.keep_circle_study(), true, 'all done');
select is(pg_temp.reads(91, '2027-04-24'), 'Fear 1', 'the one done longest ago');
select pg_temp.at('2027-04-26');
select ok((public.start_study(pg_temp.id(51))).id is not null, 'swapped on its third day for Abide');
select pg_temp.at('2027-05-10');
select is(public.keep_circle_study(), true, 'and later');
select is(pg_temp.reads(91, '2027-05-10'), 'Fear 1', 'a swapped study was not done again: it is still the oldest'); -- done 03-01; Rest 04-20, Abide 04-27
delete from public.circle_studies where circle_id = pg_temp.id(91);
select is(public.keep_circle_study(), true, 'a circle that has none at all gets one');
select is(pg_temp.reads(91, '2027-05-10'), 'Abide 1', 'too');

-- ---------------------------------------------------------------- two time zones: Kiritimati is a day ahead of New York
update public.notification_prefs set timezone = 'America/New_York' where user_id = pg_temp.id(4);
update public.notification_prefs set timezone = 'Pacific/Kiritimati' where user_id = pg_temp.id(5);
select pg_temp.act(5);
select pg_temp.at('2027-03-08', 12);
select is(public.keep_circle_study(), false, 'the 9th for one, the 8th for the other: the owner still has time');
select pg_temp.at('2027-03-09', 12);
select is(public.keep_circle_study(), true, 'the 10th and the 9th');
select is(pg_temp.reads(92, '2027-03-10'), 'Abide 1', 'who is ahead begins at day 1');
select is(pg_temp.reads(92, '2027-03-09'), 'Fear 7', 'and who is behind has a reading until they are there');

-- ---------------------------------------------------------------- a new circle, in an American evening
select pg_temp.at('2027-03-09', 4); -- 8 PM on the 8th in Los Angeles, 11 PM in New York
update public.notification_prefs set timezone = 'America/Los_Angeles' where user_id = pg_temp.id(9);
select pg_temp.act(9);
select public.create_circle('Evening');
select is((select c.started_on from public.circles g join public.circle_studies c on c.circle_id = g.id where g.name = 'Evening'), '2027-03-08'::date, 'its first day is the player''s today');
select set_config('request.jwt.claim.sub', '', true);
insert into auth.users (id, email, raw_user_meta_data) values (pg_temp.id(10), 's10@example.com', '{"onboarding": {"path": "create", "circleName": "Signed up"}}');
select is((select c.started_on from public.circles g join public.circle_studies c on c.circle_id = g.id where g.created_by = pg_temp.id(10)), '2027-03-08'::date, 'also at sign-up');

-- ---------------------------------------------------------------- app_config
select is((select count(*)::int from public.app_config), 1, 'one row');
select throws_ok($$ insert into public.app_config (id) values (false) $$, '23514', null, 'and never a second');
select throws_ok($$ update public.app_config set install_url = 'javascript:x' $$, '23514', null, 'the link is a web address');
select throws_ok($$ update public.app_config set help_email = 'a@b.co?bcc=x' $$, '23514', null, 'the address is only an address');
set local role anon;
select is((select count(*)::int from public.app_config), 1, 'the signed out may read it');
set local role authenticated;
select throws_ok($$ update public.app_config set help_email = 'a@b.co' $$, '42501', null, 'and a player not write it');
reset role;

select * from finish();
rollback;
