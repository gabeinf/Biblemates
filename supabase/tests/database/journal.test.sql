-- pgTAP, run by scripts/db-test.sh. The journal is its owner's alone; the newest edit wins; a write step is checked.
begin;
select plan(17);

insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000a' || n)::uuid from generate_series(1, 2) n;
create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000a' || n)::uuid $$;
create function pg_temp.as_user(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.uid(n)::text, true) $$;
-- What a phone sends: the same upsert the app makes.
create function pg_temp.send(p_body text, p_min int, p_deleted boolean default false) returns void language sql as $$
  insert into public.journal_entries (id, day, kind, question, body, created_at, edited_at, deleted)
  values ('00000000-0000-0000-0000-0000000000e1', '2027-01-01', 'gratitude', case when p_deleted then '' else 'For what?' end, p_body,
    '2027-01-01 10:00+00', timestamptz '2027-01-01 10:00+00' + p_min * interval '1 minute', p_deleted)
  on conflict (id) do update set body = excluded.body, question = excluded.question, edited_at = excluded.edited_at, deleted = excluded.deleted $$;

-- the two are in one circle: still nothing of the journal is shared
insert into public.circles (id, name, invite_code, created_by) values ('00000000-0000-0000-0000-0000000000c1', 'Us', 'JOURNAL1', pg_temp.uid(1));
insert into public.circle_members (circle_id, user_id) values ('00000000-0000-0000-0000-0000000000c1', pg_temp.uid(1)), ('00000000-0000-0000-0000-0000000000c1', pg_temp.uid(2))
  on conflict do nothing;

set local role authenticated;
select pg_temp.as_user(1);
select lives_ok($$select pg_temp.send('Rain.', 0)$$, 'the owner writes');
select lives_ok($$select pg_temp.send('Rain.', 0)$$, 'and may send it again');
select pg_temp.send('Rain on the roof.', 5);
select pg_temp.send('An older edit.', 2);
select is((select body from public.journal_entries), 'Rain on the roof.', 'the newest edit wins');

select pg_temp.as_user(2);
select is((select count(*)::int from public.journal_entries), 0, 'another member reads nothing');
update public.journal_entries set body = 'mine now', edited_at = now() + interval '1 day';
select throws_ok($$select pg_temp.send('Taken.', 60)$$, '42501', null, 'or writes over it');
select throws_ok($$insert into public.journal_entries (id, user_id, day, kind, body, created_at, edited_at) values (gen_random_uuid(), pg_temp.uid(1), '2027-01-01', 'journal', 'x', now(), now())$$, '42501', null, 'or writes in another name');
select throws_ok($$delete from public.journal_entries$$, '42501', null, 'or deletes');
set local role anon;
select throws_ok($$select * from public.journal_entries$$, '42501', null, 'signed out reads nothing');

set local role authenticated;
select pg_temp.as_user(1);
select is((select body from public.journal_entries), 'Rain on the roof.', 'still the owner''s words');
select throws_ok($$insert into public.journal_entries (id, day, kind, body, created_at, edited_at) values (gen_random_uuid(), '2027-01-01', 'journal', repeat('a', 1001), now(), now())$$, '23514', null, 'at most 1000 characters');
select pg_temp.send('', 10, true);
select is((select deleted::text || ':' || body from public.journal_entries), 'true:', 'a delete keeps no words');
reset role;
delete from auth.users where id = pg_temp.uid(1);
select is((select count(*)::int from public.journal_entries), 0, 'gone with the account');

-- ---------------------------------------------------------------- the write step
create function pg_temp.script(s jsonb) returns void language sql as $$
  select public.check_content_script(jsonb_build_object('quest', 'question', 'color', '#000000', 'bg', '#FFFFFF', 'done', '["a","b"]'::jsonb,
    'steps', jsonb_build_array('{"title": "T", "say": "S", "mood": "happy"}'::jsonb || s))) $$;
select lives_ok($$select pg_temp.script('{"type": "write", "key": "k", "starters": ["I am thankful for…"], "fields": 3, "kind": "gratitude", "ref": "PSA.23.1", "private": true}')$$, 'a write step');
select throws_ok($$select pg_temp.script('{"type": "write"}')$$, 'script step 1: write needs a key', 'a key is needed');
select throws_ok($$select pg_temp.script('{"type": "write", "key": "k", "starters": ["a","b","c","d"]}')$$, 'script step 1: starters must be up to 3 texts', 'three starters at most');
select throws_ok($$select pg_temp.script('{"type": "write", "key": "k", "fields": 4}')$$, 'script step 1: fields must be 1 to 3', 'three fields at most');
select throws_ok($$select pg_temp.script('{"type": "pick", "opts": ["a","b"], "ok": 0, "yes": "y", "no": "n", "sayWhy": true}')$$, 'script step 1: sayWhy is true or false, and not for a quiz', 'no sayWhy on a quiz');

select * from finish();
rollback;
