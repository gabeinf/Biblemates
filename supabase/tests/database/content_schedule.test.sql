-- pgTAP, run by scripts/db-test.sh. Who reads and writes the schedule, what is refused, and that the week's quests are counted by it.
begin;
select plan(75);

insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000a' || n)::uuid from generate_series(1, 5) n;
update public.notification_prefs set timezone = 'UTC';
delete from public.pasture_gifts;
create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000a' || n)::uuid $$;
create function pg_temp.as_user(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.uid(n)::text, true) $$;
create function pg_temp.four() returns jsonb language sql as $$
  select '[{"kind": "read", "title": "Read"}, {"kind": "question", "title": "Answer"}, {"kind": "verse", "title": "Learn"}, {"kind": "gratitude", "title": "Thank"}]'::jsonb $$;
create function pg_temp.three(p text default 'circle-fire', n int default 2) returns jsonb language sql as $$
  select jsonb_build_array('{"kind": "read-word", "target": 7, "title": "Read"}'::jsonb, '{"kind": "pray", "target": 7, "title": "Pray"}'::jsonb,
    jsonb_build_object('kind', p, 'target', n, 'title', 'Third')) $$;

-- ---------------------------------------------------------------- the example
select is((select string_agg(status, ' ') from (select status from public.content_daily union all select status from public.content_weekly) s), 'draft draft', 'one day and one week come as drafts');

select is((select jsonb_array_length(scripts) || ' ' || (select string_agg(k, ' ' order by k) from jsonb_object_keys(goals) k) from public.content_daily), '4 love pray', 'the day with a session for each quest and both goals');
select hasnt_column('public', 'content_daily', 'script', 'the single session is gone');

-- the two weeks to copy from docs/content.md are taken as they are
\set two_weeks `sed -n '/^insert into content_daily/,/^...$/p' docs/content.md | sed '/^...$/d'`
:two_weeks
select is((select string_agg(n, ' ') from (select count(*) || ' drafts' as n from public.content_daily where status = 'draft' union all select count(*) || ' weeks' from public.content_weekly) s), '8 drafts 3 weeks', 'seven days and two weeks more');

-- ---------------------------------------------------------------- what players read
delete from public.content_daily;
delete from public.content_weekly;
insert into public.content_daily (day, quests, status) select current_date + n, pg_temp.four(), 'published' from generate_series(-3, 10) n;
update public.content_daily set status = 'draft' where day = current_date + 2;
create table public.t_sun as select current_date - extract(dow from current_date)::int as s;
insert into public.content_weekly (week, quests, status) select s + 7 * n, pg_temp.three(), case n when 1 then 'draft' else 'published' end from public.t_sun, generate_series(-3, 3) n;
grant select on public.t_sun to authenticated;
set local role authenticated;
select pg_temp.as_user(1);
select is((select min(day) from public.content_daily), current_date - 2, 'from two days ago, which is yesterday in the west and may count today');
select is((select max(day) from public.content_daily), current_date + 7, 'to seven days ahead');
select is((select count(*)::int from public.content_daily where day = current_date + 2), 0, 'a draft is not there');
select ok((select bool_and(week between current_date - 8 and current_date + 7) from public.content_weekly), 'weeks likewise');
select ok(exists (select 1 from public.content_weekly, public.t_sun where week = s - 7 and s = current_date) or exists (select 1 from public.content_weekly, public.t_sun where week = s), 'the running week is there');
select is((select count(*)::int from public.content_weekly, public.t_sun where week = s + 7), 0, 'a draft week is not');
select throws_ok(format($$insert into public.content_daily (day, quests) values ('2030-01-01', '%s')$$, pg_temp.four()), '42501', null, 'a player adds no day');
select throws_ok($$update public.content_daily set status = 'published'$$, '42501', null, 'or changes one');
select throws_ok($$delete from public.content_daily$$, '42501', null, 'or deletes one');
select throws_ok(format($$insert into public.content_weekly (week, quests) values ('2030-01-06', '%s')$$, pg_temp.three()), '42501', null, 'nor a week');
select throws_ok($$update public.content_weekly set status = 'published'$$, '42501', null, 'or changes one');
select throws_ok($$delete from public.content_weekly$$, '42501', null, 'or deletes one');
select throws_ok($$select public.weekly_quests(current_date)$$, '42501', null, 'or asks for another week');
set local role anon;
select throws_ok($$select * from public.content_daily$$, '42501', null, 'signed out there is no day');
select throws_ok($$select * from public.content_weekly$$, '42501', null, 'and no week');
reset role;
select is((select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'content\_%' or proname like 'check\_content%' or proname = 'weekly_quests')
  and (has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'))), 0, 'none of the helpers can be called');

-- ---------------------------------------------------------------- what is refused
create function pg_temp.day(p jsonb, p_passage text default null, p_script jsonb default null) returns void language sql as $$
  insert into public.content_daily (day, quests, passage, scripts) values ('2030-01-01', p, p_passage, case when p_script is not null then jsonb_build_array(p_script) end) on conflict (day) do update
    set quests = excluded.quests, passage = excluded.passage, scripts = excluded.scripts $$;
create function pg_temp.week(p_week date, p jsonb) returns void language sql as $$ insert into public.content_weekly (week, quests) values (p_week, p) $$;
select lives_ok($$select pg_temp.day(pg_temp.four(), 'PSA.150')$$, 'a day with a passage');
select throws_ok($$select pg_temp.day(pg_temp.four(), 'PSA.151')$$, 'passage: a chapter like PSA.23 is needed', 'no such chapter');
select throws_ok($$select pg_temp.day(pg_temp.four(), 'Psalm 23')$$, 'passage: a chapter like PSA.23 is needed', 'no such book');
select throws_ok($$select pg_temp.day(pg_temp.four(), 'PSA.23.1')$$, 'passage: a chapter like PSA.23 is needed', 'not a verse');
select throws_ok($$select pg_temp.day('{}')$$, 'quests: a list of 4 is needed', 'no list');
select throws_ok($$select pg_temp.day(pg_temp.four() - 0)$$, 'quests: a list of 4 is needed', 'three quests');
select throws_ok($$select pg_temp.day(jsonb_set(pg_temp.four(), '{0,kind}', '"raed"'))$$, 'quests: kind must be one of read, question, verse, gratitude, not raed', 'a typo in a kind');
select throws_ok($$select pg_temp.day(pg_temp.four() #- '{0,kind}')$$, 'quests: kind must be one of read, question, verse, gratitude, not nothing', 'no kind');
select throws_ok($$select pg_temp.day(jsonb_set(pg_temp.four(), '{0,kind}', '"verse"'))$$, 'quests: each kind once', 'a kind twice');
select throws_ok($$select pg_temp.day(jsonb_set(pg_temp.four(), '{0,title}', '" "'))$$, 'quests: read needs a title of 1 to 36 characters', 'an empty title');
select throws_ok($$select pg_temp.day(jsonb_set(pg_temp.four(), '{0,title}', to_jsonb(repeat('x', 37))))$$, 'quests: read needs a title of 1 to 36 characters', 'a long title');
select throws_ok($$insert into public.content_daily (day, quests, status) values ('2030-01-02', pg_temp.four(), 'publish')$$, '23514', null, 'an unknown status');
select lives_ok($$select pg_temp.week('2030-01-06', pg_temp.three('verse', 1))$$, 'a week');
select throws_ok($$select pg_temp.week('2030-01-07', pg_temp.three())$$, '23514', null, 'a week begins on a Sunday');
select throws_ok($$select pg_temp.week('2030-01-13', pg_temp.three('love'))$$, 'quests: kind must be one of read-word, pray, circle-fire, gratitude, verse, question, not love', 'a kind the server cannot count');
select throws_ok($$select pg_temp.week('2030-01-13', pg_temp.three('verse', 8))$$, 'quests: verse needs a target of 1 to 7', 'eight days in a week');
select throws_ok($$select pg_temp.week('2030-01-13', pg_temp.three('pray'))$$, 'quests: each kind once', 'a kind twice');

create function pg_temp.play(p jsonb) returns void language sql as $$ select pg_temp.day(pg_temp.four(), null, p) $$;
create function pg_temp.script(p_step jsonb) returns jsonb language sql as $$
  select jsonb_build_object('quest', 'verse', 'color', '#6FA8DC', 'bg', '#DCEBFA', 'done', '["Done", "Well"]'::jsonb,
    'steps', jsonb_build_array('{"title": "T", "say": "S", "mood": "happy"}'::jsonb || p_step)) $$;
select lives_ok($$select pg_temp.play(pg_temp.script(s)) from unnest(array[
  '{"type": "cards", "cards": "passage"}', '{"type": "cards", "cards": ["LUK.2.8", "1JN.4.16-19"]}', '{"type": "pick", "key": "a", "opts": ["A", "B"]}',
  '{"type": "pick", "key": "a", "opts": "friends"}', '{"type": "pick", "ok": 1, "yes": "Y", "no": "N", "opts": ["A", "B"]}',
  '{"type": "multi", "key": "a", "n": 2, "opts": ["A", "B", "C"]}', '{"type": "hold", "label": "Hold"}',
  '{"type": "fill", "ref": "PSA.23.1", "blanks": ["want"], "bank": ["want", "need"]}', '{"type": "confirm", "ref": "PSA.23.1"}']::jsonb[]) s$$, 'every step type');
select throws_like($$select pg_temp.play('[]')$$, 'scripts, session 1: an object%', 'a script is an object');
select throws_like($$select pg_temp.play(pg_temp.script('{"type": "hold", "label": "H"}') || '{"quest": "pray"}')$$, 'scripts, session 1: quest must be%', 'for one of the four');
select throws_like($$select pg_temp.play(pg_temp.script('{"type": "hold", "label": "H"}') - 'color')$$, 'scripts, session 1: color%', 'with its colors');
select throws_like($$select pg_temp.play(pg_temp.script('{"type": "hold", "label": "H"}') || '{"done": ["One"]}')$$, 'scripts, session 1: done%', 'two closing lines');
select throws_like($$select pg_temp.play(pg_temp.script('{"type": "hold", "label": "H"}') || '{"steps": []}')$$, 'scripts, session 1: 1 to 6%', 'and steps');
select throws_like($$select pg_temp.play(pg_temp.script('{"type": "dance"}'))$$, 'scripts, session 1: step 1: unknown type', 'of a known type');
select throws_like($$select pg_temp.play(pg_temp.script('{"type": "hold", "label": "H", "mood": "hapy"}'))$$, 'scripts, session 1: step 1: unknown mood', 'and mood');
select throws_like($$select pg_temp.play(pg_temp.script('{"type": "hold", "label": "H", "title": 5}'))$$, 'scripts, session 1: step 1: title and say%', 'words are text');
select throws_like($$select pg_temp.play(pg_temp.script('{"type": "cards", "cards": ["PSA.23"]}'))$$, 'scripts, session 1: step 1: cards%', 'cards name verses');
select throws_like($$select pg_temp.play(pg_temp.script('{"type": "pick", "ok": 2, "yes": "Y", "no": "N", "opts": ["A", "B"]}'))$$, 'scripts, session 1: step 1: ok%', 'the right answer is one of them');
select throws_like($$select pg_temp.play(pg_temp.script('{"type": "fill", "ref": "PSA.23.1", "blanks": ["want"], "bank": ["need"]}'))$$, 'scripts, session 1: step 1: fill%', 'the bank holds every blank');

create function pg_temp.many(p jsonb) returns void language sql as $$ update public.content_daily set scripts = p where day = '2030-01-01' $$;
create function pg_temp.of(p_quest text) returns jsonb language sql as $$ select pg_temp.script('{"type": "hold", "label": "H"}') || jsonb_build_object('quest', p_quest) $$;
select lives_ok($$select pg_temp.many(jsonb_build_array(pg_temp.of('read'), pg_temp.of('question'), pg_temp.of('verse'), pg_temp.of('gratitude')))$$, 'a session for each quest');
select lives_ok($$select pg_temp.many('[]')$$, 'or none');
select throws_ok($$select pg_temp.many(pg_temp.of('read'))$$, 'scripts: a list of 0 to 4 sessions is needed', 'one that is not in a list');
select throws_ok($$select pg_temp.many(jsonb_build_array(pg_temp.of('read'), pg_temp.of('question'), pg_temp.of('verse'), pg_temp.of('gratitude'), pg_temp.of('read')))$$, 'scripts: a list of 0 to 4 sessions is needed', 'five');
select throws_ok($$select pg_temp.many(jsonb_build_array(pg_temp.of('read'), pg_temp.of('read')))$$, 'scripts: one session for each quest, read has more', 'two for one quest');
select throws_ok($$select pg_temp.many(jsonb_build_array(pg_temp.of('read'), pg_temp.script('{"type": "dance"}')))$$, 'scripts, session 2: step 1: unknown type', 'the reason names the session');

create function pg_temp.goals(p jsonb) returns void language sql as $$ update public.content_daily set goals = p where day = '2030-01-01' $$;
create function pg_temp.goal(p jsonb default '{}') returns jsonb language sql as $$ select jsonb_build_object('pray', '{"title": "Pray", "tag": "Now"}'::jsonb || p) $$;
select lives_ok($$select pg_temp.goals(pg_temp.goal())$$, 'one goal without a session');
select lives_ok($$select pg_temp.goals(pg_temp.goal(jsonb_build_object('session', pg_temp.of('read') - 'quest')) || '{"love": {"title": "Love", "tag": "Later"}}')$$, 'both, and a session that names no quest');
select throws_ok($$select pg_temp.goals('[]')$$, 'goals: an object with pray and love is needed', 'a list');
select throws_ok($$select pg_temp.goals('{"read": {"title": "Read", "tag": "Now"}}')$$, 'goals: only pray and love can be set, not read', 'read follows the study');
select throws_ok($$select pg_temp.goals('{"pray": "Pray"}')$$, 'goals: pray needs a title and a tag', 'only words');
select throws_ok($$select pg_temp.goals(pg_temp.goal(jsonb_build_object('title', repeat('x', 37))))$$, 'goals: pray needs a title of 1 to 36 characters', 'a long title');
select throws_ok($$select pg_temp.goals(pg_temp.goal(jsonb_build_object('tag', repeat('x', 29))))$$, 'goals: pray needs a tag of 1 to 28 characters', 'a long tag');
select throws_ok($$select pg_temp.goals(pg_temp.goal('{"sesion": {}}'))$$, 'goals: pray has title, tag and session, not sesion', 'a typo in a name');
select throws_ok($$select pg_temp.goals(pg_temp.goal('{"session": null}'))$$, 'goals, session of pray: an object is needed', 'no session in its place');
select throws_ok($$select pg_temp.goals(pg_temp.goal(jsonb_build_object('session', pg_temp.script('{"type": "hold"}'))))$$, 'goals, session of pray: step 1: hold needs a label', 'a session is checked like the others');

-- ---------------------------------------------------------------- the week is counted by its row
-- last week, whose days are all over
create table public.t_week as select public.quest_week((now() at time zone 'UTC')::date, now(), 'UTC') - 7 as w;
grant select on public.t_week to authenticated;
delete from public.content_weekly;
insert into public.content_weekly (week, quests, status) select w, pg_temp.three(), 'published' from public.t_week;
insert into public.circles (id, name, created_by, invite_code) values ('00000000-0000-0000-0000-0000000000c1', 'Family', pg_temp.uid(1), 'ABCDEF0091');
insert into public.circles (id, name, created_by, invite_code) values ('00000000-0000-0000-0000-0000000000c2', 'Alone', pg_temp.uid(3), 'ABCDEF0092');
delete from public.circle_members;
insert into public.circle_members (circle_id, user_id) select '00000000-0000-0000-0000-0000000000c1', pg_temp.uid(n) from generate_series(1, 2) n;
insert into public.circle_members (circle_id, user_id) values ('00000000-0000-0000-0000-0000000000c2', pg_temp.uid(3));
-- everyone gave thanks on two days; only the first lit the fire, on two nights
insert into public.guided_session_completions (user_id, session_id, day, created_at)
  select pg_temp.uid(u), 'q3', w + n, (w + n) + time '09:00' from public.t_week, generate_series(1, 2) n, generate_series(1, 4) u;
delete from public.circle_fire_lights; -- a finished session lit them
insert into public.circle_fire_lights (user_id, circle_id, day, lit_at)
  select pg_temp.uid(1), '00000000-0000-0000-0000-0000000000c1', w + n, (w + n) + time '09:00' from public.t_week, generate_series(1, 2) n;
create function pg_temp.paid(n int) returns text language plpgsql as $$
begin
  perform pg_temp.as_user(n);
  perform public.claim_weekly_quests();
  perform public.claim_weekly_quests();
  return (select string_agg(replace(ref, w::text, 'W') || contents, ' ' order by ref) from public.pasture_gifts, public.t_week where source = 'weekly');
end $$;
set local role authenticated;
select is(pg_temp.paid(1), 'weekly:W:circle-fire{"mixed": 5}', 'two nights are enough when the row says two');
select is(pg_temp.paid(2), null, 'gratitude is not the third quest in a circle of two');
select is(pg_temp.paid(3), 'weekly:W:circle-fire{"mixed": 5}', 'alone in a circle it is, once');
select is(pg_temp.paid(4), 'weekly:W:circle-fire{"mixed": 5}', 'and without one');
reset role;

-- Today's prayer counts, for whoever has no circle
insert into public.daily_goal_completions (user_id, day, goal_key, created_at) select pg_temp.uid(5), w + 1, 'pray', (w + 1) + time '09:00' from public.t_week;
insert into public.guided_session_completions (user_id, session_id, day, created_at) select pg_temp.uid(5), s, w + 1, (w + 1) + time '09:00' from public.t_week, unnest(array['pray', 'q1', 'q2']) s;
select is(public.weekly_progress(pg_temp.uid(5), (select w from public.t_week)),
  '{"read-word": 0, "pray": 1, "circle-fire": 0, "gratitude": 0, "verse": 1, "question": 1}', 'a day of each kind counts once');

-- nothing published: the evergreen weeks take turns
delete from public.content_weekly;
insert into public.content_weekly (week, quests) values ('2027-01-03', pg_temp.three());
create function pg_temp.kinds(p date) returns text language sql as $$ select string_agg(q ->> 'kind', ' ') from jsonb_array_elements(public.weekly_quests(p)) q $$;
select is(pg_temp.kinds('2026-12-20') || '/' || pg_temp.kinds('2026-12-27'), 'read-word pray circle-fire/read-word pray circle-fire', 'the first set, and before it');
select is(pg_temp.kinds('2027-01-03'), 'gratitude verse circle-fire', 'then the second: a draft changes nothing');
select is(pg_temp.kinds('2027-01-24'), pg_temp.kinds('2026-12-27'), 'the fifth week is the first again');

-- ---------------------------------------------------------------- crates at 2, 3 and 4
set local role authenticated;
select pg_temp.as_user(5);
select throws_ok($$select public.claim_quest_crate(current_date, 2, 3)$$, 'crate not ready', 'three quests do not open the third');
select is(public.claim_quest_crate(current_date, 1, 3) + public.claim_quest_crate(current_date, 2, 4), 2, 'three open the second and four the third');
reset role;

select * from finish();
rollback;
