-- pgTAP, run by scripts/db-test.sh. Seasons, studies and reading plans as planned content: what is refused, who reads what, and that a
-- draft never plays. Then the first month of supabase/content: twice into the database, published, and played.
begin;
select no_plan();

create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000e' || n)::uuid $$;
create function pg_temp.as_user(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(n), 'role', 'authenticated')::text, true) $$;
insert into auth.users (id) select pg_temp.uid(n) from generate_series(1, 4) n;
update public.notification_prefs set timezone = 'UTC';
select set_config('test.now', now()::text, true);
create or replace function public.pasture_now() returns timestamptz language sql stable as $$ select current_setting('test.now')::timestamptz $$;

-- ---------------------------------------------------------------- nothing that was live went away
select is((select status || ' ' || look from public.seasons), 'published night', 'the first season is still on');
select is((select string_agg(id || ' ' || status, ', ' order by position) from public.reading_plans),
  'psalms-30 published, luke-24 published, proverbs-7 published, sermon-5 published', 'and the four plans');
select is((select count(*)::int from pg_proc p where pronamespace = 'public'::regnamespace
   and proname in ('season_art', 'check_season_gift', 'check_season', 'season_published', 'study_complete', 'study_open', 'check_study', 'check_study_day',
     'keep_study_complete', 'check_content_reading', 'reading_plan_complete', 'check_reading_plan', 'check_reading_plan_day', 'keep_reading_plan_complete',
     'check_plan_begun', 'season_step', 'season_give', 'season_catch_up', 'begin_circle_study', 'apply_onboarding')
   and (has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'))), 0, 'none of the helpers can be called');

-- ---------------------------------------------------------------- seasons
create function pg_temp.season(p_id text, p_from interval, p jsonb default '{}') returns void language sql as $$
  insert into public.seasons (id, title, starts, ends, stops, status, look, rewards, levels) values (p_id, coalesce(p ->> 'title', 'S'),
    now() + p_from, now() + p_from + coalesce((p ->> 'days')::int, 2) * interval '1 day', 2, coalesce(p ->> 'status', 'draft'), coalesce(p ->> 'look', 'meadow'),
    coalesce(p -> 'rewards', '[{"coins": 1}, {"wear": "hat:straw"}]'), coalesce(p -> 'levels', '[{"need": 1, "gift": {"rich": 1}}]')) $$;
delete from public.seasons;
select throws_like($$select pg_temp.season('a', '1 day', '{"rewards": [{"coins": 1}, {"snowman": 1}]}')$$, 'rewards, stop 2: the app has no picture of snowman. It has: coins, mixed, %', 'art the app lacks is refused, with the list');
select throws_like($$select pg_temp.season('a', '1 day', '{"rewards": [{"wear": "hat:halo"}, {"coins": 1}]}')$$, 'rewards, stop 1: the app has no picture of hat:halo%', 'clothes likewise');
select throws_like($$select pg_temp.season('a', '1 day', '{"rewards": [{"wear": "coins"}, {"coins": 1}]}')$$, '%no picture of coins%', 'a coin is not worn');
select throws_like($$select pg_temp.season('a', '1 day', '{"rewards": [{"hat:straw": 1}, {"coins": 1}]}')$$, '%no picture of hat:straw%', 'nor a hat counted');
select throws_like($$select pg_temp.season('a', '1 day', '{"rewards": [{"coins": 0}, {"coins": 1}]}')$$, 'rewards, stop 1: coins needs a number%', 'nothing is no gift');
select throws_like($$select pg_temp.season('a', '1 day', '{"rewards": [{"coins": 1, "rich": 1}, {"coins": 1}]}')$$, 'rewards, stop 1: one thing%', 'one thing at each stop');
select throws_like($$select pg_temp.season('a', '1 day', '{"rewards": [{"coins": 1}]}')$$, 'rewards: a list of 2%', 'a reward for each');
select throws_like($$select pg_temp.season('a', '1 day', '{"levels": [{"need": 5, "gift": {"coins": 1}}, {"need": 4, "gift": {"coins": 1}}]}')$$, 'levels, goal 2: need%', 'goals rise');
select throws_like($$select pg_temp.season('a', '1 day', '{"levels": [{"need": 5, "gift": {"snowman": 1}}]}')$$, 'levels, goal 1: the app has no picture%', 'and give what there is');
select throws_like($$select pg_temp.season('a', '1 day', '{"days": 1}')$$, 'stops: a player walks one a day%', 'a road can be walked to its end');
select throws_ok($$select pg_temp.season('a', '1 day', '{"look": "beach"}')$$, '23514', null, 'a look the app does not have');
select throws_ok($$select pg_temp.season('a', '1 day', '{"status": "publish"}')$$, '23514', null, 'an unknown status');
select throws_like($$select pg_temp.season('a', '1 day', jsonb_build_object('title', repeat('x', 37)))$$, 'title: 1 to 36%', 'a long title');

select pg_temp.season('now', '-1 hour');
select pg_temp.season('soon', '3 days');
insert into public.daily_goal_completions (user_id, day, goal_key) values (pg_temp.uid(1), current_date, 'read');
select is((select count(*)::int from public.season_walks), 0, 'nobody walks a draft');
select pg_temp.as_user(1);
select is(public.season_open() -> 'season', 'null', 'or sees it');
select is(public.season_open() -> 'next', 'null', 'also the next one');
update public.seasons set status = 'published';
select is((select cardinality(days) from public.season_walks where season_id = 'now'), 1, 'published late: what was done since its start counts');
select is(public.season_open() -> 'season' ->> 'id', 'now', 'it is on');
select is(public.season_open() -> 'next' ->> 'id', 'soon', 'and the next one is announced');
update public.seasons set starts = starts + interval '5 days', ends = ends + interval '5 days' where id = 'soon';
select is(public.season_open() -> 'next', 'null', 'a week ahead, no sooner');
select throws_like($$update public.seasons set status = 'draft' where id = 'now'$$, 'status: players are on this road%', 'a road with players on it stays');
select lives_ok($$update public.seasons set status = 'draft' where id = 'soon'$$, 'one without can be taken back');
-- a second straw hat
insert into public.sheep_clothes (user_id, kind, id, source) values (pg_temp.uid(1), 'hat', 'straw', 'shop');
update public.season_walks set days = days || (current_date - 1);
select public.season_collect('now', 2), public.season_collect('now', 2);
select is((select contents from public.pasture_gifts where user_id = pg_temp.uid(1) and ref = 'season:now:2'), '{"coins": 100}', 'something to wear that I have is coins, once');

-- ---------------------------------------------------------------- studies
delete from public.studies;
create function pg_temp.study(p_slug text, p_days int, p_pos int default 100) returns void language sql as $$
  insert into public.studies (slug, title, description, total_days, position) values (p_slug, p_slug, 'About it', p_days, p_pos);
  insert into public.study_days (study_id, day_number, title, book_id, chapter, question) select s.id, n, 'D', 'JHN', n, 'Q' from public.studies s, generate_series(1, p_days) n where slug = p_slug $$;
create function pg_temp.sid(p_slug text) returns uuid language sql as $$ select id from public.studies where slug = p_slug $$;
select throws_like($$insert into public.studies (slug, title, description, total_days, status) values ('x', 'X', 'X', 2, 'published')$$, 'status: this study is not complete%', 'a study without days is not published');
select pg_temp.study('one', 2, 2), pg_temp.study('two', 2, 1), pg_temp.study('three', 3, 3);
delete from public.study_days where study_id = pg_temp.sid('three') and day_number = 2;
select throws_like($$update public.studies set status = 'published' where slug = 'three'$$, 'status: this study is not complete%', 'nor one with a gap');
update public.studies set status = 'published' where slug = 'one';
select throws_like($$delete from public.study_days where study_id = pg_temp.sid('one') and day_number = 2$$, 'day_number: this study is published%', 'a published one loses no day');
select throws_like($$update public.studies set total_days = 3 where slug = 'one'$$, 'status: this study is not complete%', 'or gets longer without one');
select lives_ok($$update public.study_days set question = 'Another?' where study_id = pg_temp.sid('one')$$, 'its words can change');
select throws_like($$update public.studies set status = 'draft' where slug = 'one'$$, 'status: this is the only study%', 'the last one stays');
select throws_like($$update public.studies set from_date = current_date + 9 where slug = 'one'$$, 'status: this is the only study%', 'and is not put off');
select throws_like($$update public.study_days set chapter = 22 where study_id = pg_temp.sid('two')$$, 'book_id and chapter:%', 'no such chapter');
select throws_like($$update public.study_days set verse_start = 5 where study_id = pg_temp.sid('two')$$, 'verse_start and verse_end:%', 'half a passage');
select throws_like($$update public.study_days set verse_start = 5, verse_end = 4 where study_id = pg_temp.sid('two')$$, 'verse_start and verse_end:%', 'backwards');
select throws_like($$update public.study_days set question = ' ' where study_id = pg_temp.sid('two')$$, 'question:%', 'no question');

savepoint alone;
select pg_temp.study('later', 1);
update public.studies set status = 'published', from_date = current_date + 9 where slug = 'later';
delete from public.studies where slug = 'one';
select lives_ok($$update public.studies set title = 'Later on' where slug = 'later'$$, 'one that is still to come can be edited, also as the only one');
rollback to alone;
delete from public.circle_members;
insert into public.circles (id, name, created_by) values (pg_temp.uid(9), 'C', pg_temp.uid(2));
insert into public.circle_members (circle_id, user_id, role) values (pg_temp.uid(9), pg_temp.uid(2), 'owner');
create function pg_temp.now_on() returns text language sql as $$ select s.slug from public.circle_studies c join public.studies s on s.id = c.study_id where circle_id = pg_temp.uid(9) order by c.created_at desc limit 1 $$;
select pg_temp.as_user(2);
select throws_ok($$select public.start_study(pg_temp.sid('two'))$$, 'This study is not ready yet', 'an owner cannot begin a draft');
select is(public.keep_circle_study(), true, 'nobody picked');
select is(pg_temp.now_on(), 'one', 'and the draft, although it is first, is passed over');
update public.studies set status = 'published', from_date = current_date + 5 where slug = 'two';
select throws_ok($$select public.start_study(pg_temp.sid('two'))$$, 'This study is not ready yet', 'or one that is not due');
set local role authenticated;
select is((select string_agg(slug, ' ') from public.studies), 'one', 'a player sees what is published and due');
select is((select count(*)::int from public.study_days), 2, 'and its days');
reset role;
update public.studies set from_date = current_date where slug = 'two';
select lives_ok($$update public.studies set status = 'draft' where slug = 'one'$$, 'with another one out, the first can be taken back');
set local role authenticated;
select is((select string_agg(slug, ' ' order by position) from public.studies), 'two one', 'the circle that reads it keeps it');
select is((select count(*)::int from public.study_days), 4, 'with its days');
select pg_temp.as_user(3);
select is((select string_agg(slug, ' ') from public.studies), 'two', 'others do not see it');
select is((public.create_circle('New')).name, 'New', 'a new circle');
reset role;
select is((select s.slug from public.circle_studies c join public.studies s on s.id = c.study_id join public.circles g on g.id = c.circle_id where g.name = 'New'), 'two', 'begins with the first that is open');
select public.apply_onboarding(pg_temp.uid(4), '{"path": "create", "circleName": "Signed up"}', 'Dan');
select is((select s.slug from public.circle_studies c join public.studies s on s.id = c.study_id join public.circles g on g.id = c.circle_id where g.name = 'Signed up'), 'two', 'also at sign-up');
set local role authenticated;
select throws_ok($$insert into public.studies (slug, title, description, total_days) values ('mine', 'M', 'M', 1)$$, '42501', null, 'a player adds no study');
reset role;

-- ---------------------------------------------------------------- reading plans
select throws_like($$insert into public.reading_plans (id, title, blurb, status) values ('new', 'New', 'Words', 'published')$$, 'status: this plan is not complete%', 'a plan without days is not published');
insert into public.reading_plans (id, title, blurb) values ('new', 'New', 'Words');
insert into public.reading_plan_days (plan_id, day_number, book_id, chapter) values ('new', 1, 'JHN', 1), ('new', 3, 'JHN', 3);
select throws_like($$update public.reading_plans set status = 'published' where id = 'new'$$, 'status: this plan is not complete%', 'nor one with a gap');
select throws_like($$insert into public.reading_plan_days (plan_id, day_number, book_id, chapter) values ('new', 2, 'JHN', 22)$$, 'book_id and chapter:%', 'no such chapter');
select throws_like($$update public.reading_plans set title = repeat('x', 21) where id = 'new'$$, 'title: 1 to 20%', 'a long title');
select throws_like($$update public.reading_plans set id = 'other' where id = 'new'$$, 'id: it stays%', 'another id');
insert into public.reading_plan_days (plan_id, day_number, book_id, chapter) values ('new', 2, 'JHN', 2);
set local role authenticated;
select pg_temp.as_user(1);
select is((select count(*)::int from public.reading_plans where id = 'new') + (select count(*)::int from public.reading_plan_days where plan_id = 'new'), 0, 'a draft is not there');
select throws_ok($$select public.start_reading_plan('new', current_date)$$, 'bad plan', 'and is not begun');
select throws_ok($$select public.complete_reading(current_date, 'JHN', 1, 'new', 1)$$, 'bad plan', 'or read');
reset role;
update public.reading_plans set status = 'published' where id = 'new';
select throws_like($$delete from public.reading_plan_days where plan_id = 'new' and day_number = 2$$, 'day_number: this plan is published%', 'a published one has no gap');
select lives_ok($$update public.reading_plan_days set chapter = 5 where plan_id = 'new' and day_number = 2$$, 'until somebody begins, a day can be another');
set local role authenticated;
select is((select count(*)::int from public.reading_plan_days where plan_id = 'new'), 3, 'published it is there');
select public.start_reading_plan('new', current_date);
select throws_ok($$update public.reading_plans set title = 'Mine'$$, '42501', null, 'a player changes no plan');
select throws_ok($$delete from public.reading_plan_days$$, '42501', null, 'or its days');
select throws_ok($$insert into public.reading_plans (id, title, blurb) values ('mine', 'M', 'M')$$, '42501', null, 'or adds one');
set local role anon;
select throws_ok($$select * from public.reading_plans$$, '42501', null, 'signed out there is none');
reset role;
select lives_ok($$update public.reading_plans set title = 'Renamed' where id = 'new'$$, 'with a reader, a plan can be renamed');
select throws_like($$update public.reading_plan_days set chapter = 4 where plan_id = 'new' and day_number = 2$$, 'Somebody has begun%', 'its days not changed');
select throws_like($$insert into public.reading_plan_days (plan_id, day_number, book_id, chapter) values ('new', 4, 'JHN', 4)$$, 'Somebody has begun%', 'or added to');
select throws_like($$delete from public.reading_plans where id = 'new'$$, 'Somebody has begun%', 'or thrown away');
update public.reading_plans set status = 'draft' where id = 'new';
set local role authenticated;
select is((select count(*)::int from public.reading_plan_days where plan_id = 'new'), 3, 'taken back, its reader keeps it');
select lives_ok($$select public.complete_reading(current_date, 'JHN', 1, 'new', 1)$$, 'and reads on');
select pg_temp.as_user(3);
select is((select count(*)::int from public.reading_plans where id = 'new'), 0, 'nobody else is offered it');
reset role;
select is((select string_agg(verse_start || '-' || verse_end, ' ' order by day_number) from public.reading_plan_days where plan_id = 'sermon-5'), '1-26 27-48 1-18 19-34 1-29', 'the verses came along');

-- ---------------------------------------------------------------- the rows to copy from docs/content.md are taken as they are
\set doc `sed -n '/^...sql$/,/^...$/p' docs/content.md | sed '/^...sql$/d; /^...$/d'`
:doc
update public.studies set status = 'published' where slug = 'kindness';
update public.reading_plans set status = 'published' where id = 'ruth-2';
update public.seasons set status = 'published' where id = 'spring-2027';
select is((select count(*)::int from public.studies where slug = 'kindness') + (select count(*)::int from public.reading_plans where id = 'ruth-2')
  + (select count(*)::int from public.seasons where id = 'spring-2027'), 3, 'a study, a plan and a season, and all can be published');

-- ---------------------------------------------------------------- the first month
delete from public.seasons;
delete from public.circle_studies;
delete from public.studies;
-- the draft season of the first January file, which the month asks to make room
insert into public.seasons (id, title, starts, ends, stops, look, rewards, levels) values ('new-beginnings-2027', 'New Beginnings',
  '2027-01-04 05:00+00', '2027-02-01 05:00+00', 1, 'meadow', '[{"coins": 20}]', '[{"need": 30, "gift": {"coins": 50}}]');
-- without their own begin and commit, which would end this test
\set month `sed '/^begin;$/d; /^commit;$/d' supabase/content/2027-01.sql`
\set publish `sed '/^begin;$/d; /^commit;$/d' supabase/content/2027-01.publish.sql`
:month
select is((select string_agg(id, ' ') from public.seasons), 'every-hour-2027', 'the old draft season made room');
update public.content_weekly set quests = jsonb_set(quests, '{0,title}', '"Mine"') where week in ('2027-01-03', '2027-01-10');
update public.content_weekly set status = 'published' where week = '2027-01-03';
:month
select is((select string_agg(quests -> 0 ->> 'title', ', ' order by week) from public.content_weekly where week <= '2027-01-10'), 'Mine, Talk to God 4 times',
  'again: what is published stays, a draft gets the words of the file');
update public.content_weekly set status = 'draft' where week = '2027-01-03';
create function pg_temp.month() returns text language sql as $$
  select (select count(*) from public.content_daily) || ' ' || (select count(*) from public.content_weekly) || ' ' || (select count(*) from public.studies) || ' '
    || (select count(*) from public.study_days) || ' ' || (select count(*) from public.seasons) || ' '
    || (select count(*) from public.reading_plan_days where plan_id in ('who-god-says', 'when-it-is-heavy')) $$;
select is(pg_temp.month(), '28 5 3 21 1 14', 'four weeks of days, five weeks, three studies of seven days, a season and two plans');
create function pg_temp.states() returns text language sql as $$
  select string_agg(distinct status, ' ') from (select status from public.content_daily union all select status from public.content_weekly
    union all select status from public.studies union all select status from public.seasons
    union all select status from public.reading_plans where id in ('who-god-says', 'when-it-is-heavy')) s $$;
select is(pg_temp.states(), 'draft', 'all of it drafts, after two runs');
select is((select string_agg(d::text, ' ') from (select generate_series('2027-01-04'::date, '2027-01-31', '1 day')::date except select day from public.content_daily) x(d)), null, 'no day is missing');

:publish
select is(pg_temp.states(), 'published', 'and all of it can be published');
select is(public.weekly_quests('2027-01-10') -> 1 ->> 'target', '3', 'published, the server counts by the week');
-- the whole road, a stop a day, by somebody new
insert into auth.users (id) values (pg_temp.uid(5));
create function pg_temp.walk(p_day date) returns void language plpgsql as $$ begin
  perform set_config('test.now', p_day::text || ' 12:00+00', true);
  perform public.season_step(pg_temp.uid(5), p_day);
end $$;
select pg_temp.as_user(5);
select set_config('test.now', '2027-01-05 12:00+00', true);
select is(public.season_open() -> 'next' ->> 'title', 'Every Hour', 'announced before it starts');
select pg_temp.walk('2027-01-11'::date + n) from generate_series(0, 13) n;
select is((select count(*)::int from generate_series(1, 12) n, lateral public.season_collect('every-hour-2027', n) c), 12, 'every stop is reached and collected');
select is((select sum((contents ->> 'coins')::int) || ' ' || sum((contents ->> 'rich')::int) || ' ' || count(*) from public.pasture_gifts where user_id = pg_temp.uid(5) and ref like 'season:every-hour-2027:%'),
  '280 3 11', 'coins, packets and a lantern');
select is((select string_agg(kind || ':' || id, ' ' order by id) from public.sheep_clothes where user_id = pg_temp.uid(5)), 'hat:beanie', 'and something to wear');
-- and the study, a day a day
select set_config('test.now', now()::text, true);
insert into public.circles (id, name, created_by) values (pg_temp.uid(8), 'Five', pg_temp.uid(5));
insert into public.circle_members (circle_id, user_id, role) values (pg_temp.uid(8), pg_temp.uid(5), 'owner');
select is((public.start_study(pg_temp.sid('if-you-only-knew'))).status, 'active', 'the circle begins the study');
update public.circle_studies set started_on = current_date - 6 where circle_id = pg_temp.uid(8);
set local role authenticated;
insert into public.day_completions (circle_study_id, day_number) select id, n from public.circle_studies, generate_series(1, 7) n;
reset role;
select is((select status from public.circle_studies where circle_id = pg_temp.uid(8)), 'completed', 'and finishes it');

select * from finish();
rollback;
