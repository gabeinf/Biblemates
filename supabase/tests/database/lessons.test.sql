-- pgTAP, run by scripts/db-test.sh. The steps of 2027: what is refused, that an app from before them never gets one, that a month
-- written as a file can be saved, published and swapped, and that a circle gets the next study before it reads one twice.
begin;
select plan(37);

insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000d' || n)::uuid from generate_series(1, 2) n;
create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000d' || n)::uuid $$;
create function pg_temp.as_user(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.uid(n)::text, true) $$;
delete from public.content_daily;
delete from public.content_weekly;

create function pg_temp.session(p_steps jsonb) returns jsonb language sql as $$
  select jsonb_build_object('quest', 'question', 'color', '#6FA8DC', 'bg', '#DCEBFA', 'done', '["Done", "Well"]'::jsonb, 'steps',
    (select jsonb_agg('{"title": "T", "say": "S", "mood": "happy"}'::jsonb || s) from jsonb_array_elements(p_steps) s)) $$;
create function pg_temp.put(p_day date, p_steps jsonb, p_goals jsonb default null) returns int language sql as $$
  insert into public.content_daily (day, kind, theme, quests, scripts, goals, status) values (p_day, 'Meet God', 'quiet',
    '[{"kind": "read", "title": "Read"}, {"kind": "question", "title": "Answer"}, {"kind": "verse", "title": "Learn"}, {"kind": "gratitude", "title": "Thank"}]',
    jsonb_build_array(pg_temp.session(p_steps)), p_goals, 'published')
  on conflict (day) do update set scripts = excluded.scripts, goals = excluded.goals returning min_app $$;
create function pg_temp.step(p jsonb) returns int language sql as $$ select pg_temp.put('2030-01-01', jsonb_build_array(p)) $$;

-- ---------------------------------------------------------------- the steps
select is(pg_temp.step(s), 1, s ->> 'type' || ' is saved, and needs an app that has it') from unnest(array[
  '{"type": "story", "pages": ["A", "B"]}', '{"type": "letter", "lines": ["Dear God,", "Thank You."]}', '{"type": "still", "ref": "PSA.46.10", "seconds": 60}',
  '{"type": "order", "items": ["A", "B", "C"], "yes": "Y"}', '{"type": "match", "pairs": [["A", "1"], ["B", "2"], ["C", "3"]], "yes": "Y"}',
  '{"type": "truth", "text": "A", "ok": false, "yes": "Y", "no": "N", "why": "W", "ref": "PSA.1.1"}', '{"type": "scale"}', '{"type": "do", "body": "Call"}',
  '{"type": "write", "key": "k"}']::jsonb[]) s;
select throws_like(format('select pg_temp.step(%L)', s), '%step 1: ' || (s::jsonb ->> 'type') || ' needs%', s) from unnest(array[
  '{"type": "story", "pages": ["A"]}', '{"type": "letter", "lines": "Dear God,"}', '{"type": "still", "ref": "PSA.46.10", "seconds": 45}',
  '{"type": "still", "ref": "PSA.151.1", "seconds": 60}', '{"type": "order", "items": ["A", "B", "B"], "yes": "Y"}',
  '{"type": "match", "pairs": [["A", "1"], ["B", "1"], ["C", "3"]], "yes": "Y"}', '{"type": "match", "pairs": [["A", "1"], ["B"], ["C", "3"]], "yes": "Y"}',
  '{"type": "truth", "text": "A", "ok": "no", "yes": "Y", "no": "N", "why": "W", "ref": "PSA.1.1"}', '{"type": "do"}', '{"type": "do", "body": "Call", "note": 5}']) s;
create function pg_temp.holds(n int) returns jsonb language sql as $$ select jsonb_agg('{"type": "hold", "label": "H"}'::jsonb) from generate_series(1, n) $$;
select is(pg_temp.put('2030-01-01', pg_temp.holds(6)), 0, 'six of the first steps play everywhere');
select is(pg_temp.put('2030-01-01', pg_temp.holds(8)), 1, 'eight need a new app');
select throws_like($$select pg_temp.put('2030-01-01', pg_temp.holds(9))$$, '%1 to 8 steps are needed', 'nine are too many');
update public.content_daily set min_app = 0 where day = '2030-01-01';
select is((select min_app from public.content_daily where day = '2030-01-01'), 1, 'nobody can type it by hand');
select throws_ok($$update public.content_daily set kind = 'Fun'$$, '23514', null, 'a kind the app has no word for');

-- ---------------------------------------------------------------- what an old app gets
select pg_temp.put(current_date, pg_temp.holds(1));
select pg_temp.put(current_date + 1, '[{"type": "still", "ref": "PSA.46.10", "seconds": 60}]');
select pg_temp.put(current_date + 2, pg_temp.holds(1), jsonb_build_object('pray', jsonb_build_object('title', 'Pray', 'tag', 'Now', 'session', pg_temp.session('[{"type": "scale"}]') - 'quest')));
select pg_temp.put(current_date + 3, pg_temp.holds(1));
update public.content_daily set status = 'draft' where day = current_date + 3;
update public.content_daily set min_app = 0; -- what the owner types there does not count
set local role authenticated;
select pg_temp.as_user(1);
-- word for word what services/content.ts of the build in review asks for
create temp table old_reader as select day, quests, passage, scripts, goals from public.content_daily where day >= current_date - 1 and day <= current_date + 7;
select is((select array_agg(day) from old_reader), array[current_date], 'the old app gets the day it can play, and neither of the others');
select is((select count(*)::int from old_reader, jsonb_path_query(coalesce(scripts, '[]') || jsonb_build_array(goals), '$.**.type') t
  where t #>> '{}' not in ('cards', 'pick', 'multi', 'hold', 'fill', 'confirm')), 0, 'and no step it has never heard of');
select is((select array_agg(day order by day) from public.content_days(0)), array[current_date], 'an app that says it can do no more gets the same');
select is((select array_agg(day order by day) from public.content_days(1)), array[current_date, current_date + 1, current_date + 2], 'a new one gets all that is published');
select is((select kind from public.content_days(1) limit 1), 'Meet God', 'with the kind for its card');
set local role anon;
select throws_ok($$select * from public.content_days(1)$$, '42501', null, 'signed out there is nothing');
reset role;
select is((select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and proname in ('content_texts_ok', 'content_min_app', 'check_content_script', 'check_content_daily', 'begin_circle_study')
  and (has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'))), 0, 'none of the helpers can be called');

-- ---------------------------------------------------------------- the next study before an old one
delete from public.circle_studies;
delete from public.studies;
create function pg_temp.study(p_slug text, p_from date) returns void language sql as $$
  insert into public.studies (slug, title, description, total_days, from_date) values (p_slug, p_slug, 'About it', 1, p_from);
  insert into public.study_days (study_id, day_number, title, book_id, chapter, question) select id, 1, 'D', 'JHN', 1, 'Q' from public.studies where slug = p_slug;
  update public.studies set status = 'published' where slug = p_slug $$;
select pg_temp.study('first', null), pg_temp.study('far', current_date + 60), pg_temp.study('near', current_date + 30);
insert into public.circles (id, name, created_by) values (pg_temp.uid(9), 'C', pg_temp.uid(2));
insert into public.circle_members (circle_id, user_id, role) values (pg_temp.uid(9), pg_temp.uid(2), 'owner');
select pg_temp.as_user(2);
create function pg_temp.next_study() returns text language plpgsql as $$ begin
  update public.circle_studies set started_on = started_on - 10, created_at = created_at - interval '10 days';
  perform public.keep_circle_study();
  return (select s.slug from public.circle_studies c join public.studies s on s.id = c.study_id where circle_id = pg_temp.uid(9) order by c.created_at desc limit 1);
end $$;
select throws_ok($$select public.start_study((select id from public.studies where slug = 'near'))$$, 'This study is not ready yet', 'an owner cannot pick one that is not due');
select is(pg_temp.next_study(), 'first', 'first what is there');
select is(pg_temp.next_study(), 'near', 'all read: the next one that is planned, before its day');
set local role authenticated;
select is((select count(*)::int from public.study_days d join public.studies s on s.id = d.study_id where slug = 'near'), 1, 'and the circle can read it');
reset role;
select is(pg_temp.next_study(), 'far', 'then the one after it');
select is(pg_temp.next_study(), 'first', 'and only with nothing left the one read longest ago');

select * from finish();
rollback;
