-- pgTAP. The circle's news and the notes shared with it: who may read and write them, and what never gets in.
begin;
select plan(34);

create function pg_temp.id(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000090' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.id(n)::text, true) $$;
create function pg_temp.share(note int, body text default 'Still waters') returns text language sql as $$
  select public.share_circle_note(pg_temp.id(note), 'PSA', 23, array[2], body) ->> 'shared' $$;
create function pg_temp.kinds() returns text[] language sql as $$
  select coalesce(array_agg(i ->> 'kind' order by i ->> 'kind'), '{}') from jsonb_array_elements(public.circle_feed() -> 'items') i $$;
create function pg_temp.pushed() returns bigint language sql as $$
  select count(*) from public.activity where actor_id = pg_temp.id(1) and kind = 'shared_note' and meta ->> 'quiet' = 'false' $$;

insert into auth.users (id, email) select pg_temp.id(n), 'n' || n || '@example.com' from generate_series(1, 9) n;
insert into public.circles (id, name, created_by, invite_code) values
  (pg_temp.id(90), 'Flock', pg_temp.id(1), 'CCCC000001'), (pg_temp.id(91), 'Others', pg_temp.id(9), 'CCCC000002');
insert into public.circle_members (circle_id, user_id, role) values
  (pg_temp.id(90), pg_temp.id(1), 'owner'), (pg_temp.id(90), pg_temp.id(2), 'member'), (pg_temp.id(91), pg_temp.id(9), 'owner');
delete from public.activity;

-- A private note and a highlight never become news.
insert into public.verse_notes (user_id, book_id, chapter, verse, body) values (pg_temp.id(1), 'PSA', 23, 1, 'private');
insert into public.highlights (user_id, book_id, chapter, verse, color) values (pg_temp.id(1), 'PSA', 23, 1, 'gold');
select pg_temp.act(2);
select is(pg_temp.kinds(), '{}'::text[], 'a private note and a highlight are not news');

select pg_temp.act(1);
select is(pg_temp.share(50, '  Still waters  '), 'true', 'a note is shared');
select is(pg_temp.share(50), 'false', 'a retry shares nothing twice');
select is((select body from public.circle_notes), 'Still waters', 'trimmed');
select throws_ok($$ select pg_temp.share(51, repeat('x', 281)) $$, 'P0001', 'bad post', 'no more than 280 letters');
select throws_ok($$ select pg_temp.share(51, '   ') $$, 'P0001', 'bad post', 'not empty');
select throws_ok($$ select public.share_circle_note(pg_temp.id(51), 'PSA', 151, array[1], 'x') $$, 'P0001', 'bad post', 'a chapter that exists');
select throws_ok($$ select public.share_circle_note(pg_temp.id(51), 'PSA', 23, '{}', 'x') $$, 'P0001', 'bad post', 'a verse');
select is(pg_temp.share(52), 'true', 'a second note');
select is(pg_temp.pushed(), 1::bigint, 'one push a day, however many notes');

update public.verse_notes set body = 'changed' where user_id = pg_temp.id(1);
select pg_temp.act(2);
select is(public.circle_feed() -> 'items' -> 0 ->> 'body', 'Still waters', 'the copy does not change with the note');
select is(public.circle_feed() ->> 'alone', 'false', 'two are not alone');
select throws_ok($$ select public.delete_circle_note(pg_temp.id(50)) $$, 'P0001', 'not allowed', 'only its writer deletes a note');
select is(public.report_circle_note(pg_temp.id(50)) ->> 'reported', 'true', 'a member reports');
select is(cardinality(pg_temp.kinds()), 1, 'and it is gone for them');
select pg_temp.act(1);
select throws_ok($$ select public.report_circle_note(pg_temp.id(50)) $$, 'P0001', 'not allowed', 'nobody reports their own');
select is(public.delete_circle_note(pg_temp.id(52)) ->> 'deleted', 'true', 'the writer deletes');
select is(public.delete_circle_note(pg_temp.id(52)) ->> 'deleted', 'false', 'twice is fine');

-- Studying, and the last flame of the day.
select pg_temp.act(1);
insert into public.reading_log (user_id, day, book_id, chapter) values (pg_temp.id(1), current_date, 'PSA', 23);
insert into public.reading_log (user_id, day, book_id, chapter) values (pg_temp.id(2), current_date, 'PSA', 23);
select ok(pg_temp.kinds() @> array['studied', 'studied'], 'who finished today is news');
select ok(not exists (select 1 from jsonb_array_elements(public.circle_feed() -> 'items') i
  where i ->> 'kind' in ('studied', 'lit') and (i ? 'at' or i ->> 'day' <> current_date::text)), 'by the day, never the time');
select ok(not exists (select 1 from public.activity where kind = 'lit_day' and (created_at at time zone 'UTC')::time <> '12:00'),
  'nor in the row the circle can read');
insert into public.plan_completions (user_id, plan_id, circle_id) values (pg_temp.id(2), 'proverbs-7', pg_temp.id(90));
select ok((select bool_and(i ? 'day' and not i ? 'at') from jsonb_array_elements(public.circle_feed() -> 'items') i
  where i ->> 'kind' = 'plan'), 'a finished plan by the day too');

-- Another circle sees none of it and can touch none of it.
select pg_temp.act(9);
select is(public.circle_feed() ->> 'alone', 'true', 'alone in their own');
select is(pg_temp.kinds(), '{}'::text[], 'nothing of the other circle');
select throws_ok($$ select public.delete_circle_note(pg_temp.id(50)) $$, 'P0001', 'not allowed', 'no deleting from outside');
select throws_ok($$ select public.report_circle_note(pg_temp.id(50)) $$, 'P0001', 'not allowed', 'no reporting from outside');

-- Removed: nothing more, in either direction.
delete from public.circle_members where user_id = pg_temp.id(2);
select pg_temp.act(2);
select throws_ok($$ select public.circle_feed() $$, 'P0001', 'not allowed', 'a removed member sees nothing');
select throws_ok($$ select pg_temp.share(53) $$, 'P0001', 'not allowed', 'and shares nothing');
select pg_temp.act(1);
select ok(not exists (select 1 from jsonb_array_elements(public.circle_feed() -> 'items') i where i ->> 'userId' = pg_temp.id(2)::text),
  'and is no longer in the news');

select ok(not has_function_privilege('anon', f, 'execute'), f || ' is not for the signed out')
  from unnest(array['public.circle_feed()', 'public.share_circle_note(uuid,text,int,int[],text)',
                    'public.delete_circle_note(uuid)', 'public.report_circle_note(uuid)']) f;
select ok(not has_table_privilege('authenticated', 'public.circle_notes', 'select'), 'the table itself is closed');
