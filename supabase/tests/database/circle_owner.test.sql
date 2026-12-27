-- pgTAP, run by `supabase test db`. What the owner of a circle can do and nobody else, one owner always, and the way in once a code is
-- replaced or the circle closed. Everyone leaving at once: supabase/tests/concurrency.sh.
begin;
select plan(76);

create function pg_temp.id(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000080' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.id(n)::text, true) $$;
create function pg_temp.heads(c int) returns int language sql as $$ select count(*)::int from public.circle_members where circle_id = pg_temp.id(c) $$;
create function pg_temp.owners(c int) returns uuid[] language sql as $$
  select coalesce(array_agg(user_id), '{}') from public.circle_members where circle_id = pg_temp.id(c) and role = 'owner' $$;
create function pg_temp.code(c int) returns text language sql as $$ select invite_code from public.circles where id = pg_temp.id(c) $$;
create function pg_temp.news(n int) returns text language sql as $$ select kind from public.circle_news where user_id = pg_temp.id(n) and not seen $$;

insert into auth.users (id, email) select pg_temp.id(n), 'o' || n || '@example.com' from generate_series(1, 30) n;
-- 90: owner 1, then 2, 3, 4 by age. 91: somebody else's.
insert into public.circles (id, name, created_by, invite_code) values
  (pg_temp.id(90), 'Flock', pg_temp.id(1), 'BBBB000001'), (pg_temp.id(91), 'Others', pg_temp.id(9), 'BBBB000002');
insert into public.circle_members (circle_id, user_id, role, joined_at) values
  (pg_temp.id(90), pg_temp.id(1), 'owner', now() - interval '9 days'), (pg_temp.id(90), pg_temp.id(3), 'member', now() - interval '7 days'),
  (pg_temp.id(90), pg_temp.id(2), 'member', now() - interval '8 days'), (pg_temp.id(90), pg_temp.id(4), 'member', now() - interval '6 days'),
  (pg_temp.id(91), pg_temp.id(9), 'owner', now() - interval '9 days'), (pg_temp.id(91), pg_temp.id(10), 'member', now() - interval '8 days');

-- ---------------------------------------------------------------- nobody else
select pg_temp.act(2);
select throws_ok($$ select public.rename_circle('Mine') $$, 'P0001', 'Only the owner can change the circle', 'a member cannot rename');
select throws_ok($$ select public.refresh_invite_code() $$, 'P0001', 'Only the owner can change the circle', 'or make a new code');
select throws_ok($$ select public.set_circle_open(false) $$, 'P0001', 'Only the owner can change the circle', 'or close it');
select throws_ok($$ select public.remove_member(pg_temp.id(3)) $$, 'P0001', 'Only the owner can change the circle', 'or remove someone');
select throws_ok($$ select public.remove_member(pg_temp.id(1)) $$, 'P0001', 'Only the owner can change the circle', 'least of all the owner');
select pg_temp.act(20);
select throws_ok($$ select public.rename_circle('Mine') $$, 'P0001', 'Only the owner can change the circle', 'somebody with no circle: no name');
select throws_ok($$ select public.refresh_invite_code() $$, 'P0001', 'Only the owner can change the circle', 'no code');
select throws_ok($$ select public.set_circle_open(false) $$, 'P0001', 'Only the owner can change the circle', 'no closing');
select throws_ok($$ select public.remove_member(pg_temp.id(3)) $$, 'P0001', 'Only the owner can change the circle', 'no removing');
select ok(not has_function_privilege('anon', f, 'execute'), f || ' is not for the signed out')
  from unnest(array['public.rename_circle(text)', 'public.refresh_invite_code()', 'public.set_circle_open(boolean)', 'public.remove_member(uuid)']) f;
select ok(not has_function_privilege('authenticated', f, 'execute'), f || ' is not for the app')
  from unnest(array['public.owned_circle()', 'public.replace_invite_code(uuid)', 'public.circle_member_gone()', 'public.circle_member_named()', 'public.circle_seat()']) f;

-- The tables themselves, as the app reaches them.
insert into public.circle_news values (pg_temp.id(1), 'owner', true), (pg_temp.id(2), 'removed', false);
select pg_temp.act(1), set_config('request.jwt.claim.role', 'authenticated', true);
set local role authenticated;
with x as (update public.circles set invite_code = 'AAAAAA', open = false returning 1) select is((select count(*) from x), 0::bigint, 'even the owner cannot write the row directly');
with x as (update public.circle_members set role = 'owner' returning 1) select is((select count(*) from x), 0::bigint, 'nor a role');
with x as (delete from public.circle_members returning 1) select is((select count(*) from x), 0::bigint, 'nor delete a member past the function');
select throws_ok($$ select * from public.old_invite_codes $$, '42501', null, 'old codes cannot be read');
select is((select count(*) from public.circle_news), 1::bigint, 'news is read by the one it is for');
with x as (update public.circle_news set seen = true returning user_id) select is((select array_agg(user_id) from x), array['00000000-0000-0000-0000-000000008001'::uuid], 'and marked by them');
select throws_ok($$ insert into public.circle_news values (auth.uid(), 'owner') $$, '42501', null, 'nobody writes news');
select throws_ok($$ update public.circle_news set kind = 'owner' $$, '42501', null, 'or changes it');
select throws_ok($$ delete from public.circle_news $$, '42501', null, 'or deletes it');
reset role;
delete from public.circle_news;

-- ---------------------------------------------------------------- the owner
select is((public.rename_circle('  Sunday Flock ')).name, 'Sunday Flock', 'the owner renames');
select throws_ok($$ select public.rename_circle('   ') $$, 'P0001', null, 'not to nothing');
select throws_ok(format('select public.rename_circle(%L)', repeat('x', 61)), 'P0001', null, 'not to 61 letters');
select throws_ok($$ select public.rename_circle(null) $$, 'P0001', null, 'not to null');
select is((select name from public.circles where id = pg_temp.id(91)), 'Others', 'and another circle keeps its name');

select isnt((public.refresh_invite_code()).invite_code, 'BBBB000001', 'a new code');
select matches(pg_temp.code(90), '^[0-9A-F]{10}$', 'as good as the first');
select throws_ok($$ select * from public.preview_circle('bbbb000001') $$, 'P0001', 'This code no longer works. Ask for a new one.', 'the preview tells of the old one');
select is((select name from public.preview_circle(pg_temp.code(90))), 'Sunday Flock', 'and the new one works');
select pg_temp.act(20);
select throws_ok($$ select public.join_circle('BBBB000001') $$, 'P0001', 'This code no longer works. Ask for a new one.', 'joining with the old one says the same');
select is((select count(*) from public.join_failures where user_id = pg_temp.id(20)), 0::bigint, 'and is not a wrong guess');

-- The other phones hear of a changed row: a new one of this circle's is written.
create temp table row_was as select id, ctid as at from public.circles;
update public.profiles set display_name = 'Ruthie' where id = pg_temp.id(2);
select is((select array_agg(c.id) from public.circles c join row_was w using (id) where c.ctid <> w.at), array[pg_temp.id(90)], 'a new name of a member touches their circle, and no other');

-- ---------------------------------------------------------------- closed
select pg_temp.act(1);
select is((public.set_circle_open(false)).open, false, 'the owner closes the circle');
select throws_ok(format('select * from public.preview_circle(%L)', pg_temp.code(90)), 'P0001', 'This circle is not taking new people right now.', 'the preview says so');
select pg_temp.act(20);
select throws_ok(format('select public.join_circle(%L)', pg_temp.code(90)), 'P0001', 'This circle is not taking new people right now.', 'and so does joining');
insert into auth.users (id, email, raw_user_meta_data) values
  (pg_temp.id(40), 'c@example.com', jsonb_build_object('display_name', 'Joy', 'onboarding', jsonb_build_object('path', 'join', 'inviteCode', pg_temp.code(90), 'look', '{"name":"Clover"}'::jsonb))),
  (pg_temp.id(41), 'd@example.com', '{"display_name":"Lea","onboarding":{"path":"join","inviteCode":"bbbb000001"}}');
select is((select array_agg(display_name order by id) from public.profiles where id in (pg_temp.id(40), pg_temp.id(41))), '{Joy,Lea}', 'signing up with a closed circle’s code or an old one still makes the account');
select is((select sheep_look ->> 'name' from public.profiles where id = pg_temp.id(40)), 'Clover', 'with the sheep');
select is((select count(*) from public.circle_members where user_id in (pg_temp.id(40), pg_temp.id(41))), 0::bigint, 'and no circle');
select pg_temp.act(21);
select is(public.complete_onboarding('{"path":"join","inviteCode":"BBBB000001"}', 'Ana'), null, 'Apple, an old code: no error');
select is((select display_name from public.profiles where id = pg_temp.id(21)), 'Ana', 'the answers are kept');
select pg_temp.act(1);
select is((public.set_circle_open(true)).open, true, 'the owner opens it again');
select pg_temp.act(20);
select is(public.join_circle(pg_temp.code(90)) ->> 'name', 'Sunday Flock', 'and somebody comes in');
select pg_temp.act(22);
select public.join_circle(pg_temp.code(90));
select is(pg_temp.heads(90), 6, 'six');
select pg_temp.act(23);
select throws_ok(format('select public.join_circle(%L)', pg_temp.code(90)), 'P0001', 'This circle is full. Start your own, or ask for another code.', 'full');
select pg_temp.act(1);
select public.set_circle_open(false);
select pg_temp.act(23);
select throws_ok(format('select public.join_circle(%L)', pg_temp.code(90)), 'P0001', 'This circle is not taking new people right now.', 'full and closed is closed');
select pg_temp.act(1);
select public.set_circle_open(true);

-- ---------------------------------------------------------------- removing. A streak of 5, and today waits for number 4 alone.
update public.notification_prefs set timezone = 'UTC';
insert into public.subscriptions (user_id, entitlement, active) select pg_temp.id(n), 'pro', true from generate_series(1, 4) n;
insert into public.studied_days (user_id, day)
  select pg_temp.id(n), (now() at time zone 'UTC')::date - d from unnest(array[1, 2, 3, 4]) n, generate_series(0, 1) d where not (n = 4 and d = 0) on conflict do nothing;
delete from public.streak_days where gid = pg_temp.id(90);
update public.streaks set base = 5, n = 5, mended = 5, pend = '{}', through = (now() at time zone 'UTC')::date - 1, started = (now() at time zone 'UTC')::date - 9 where gid = pg_temp.id(90);
select is((public.streak_settle(pg_temp.id(90))).n, 5, 'before: 5');
select set_config('test.old', pg_temp.code(90), true);
select throws_ok($$ select public.remove_member(pg_temp.id(1)) $$, 'P0001', 'The owner leaves the circle instead', 'the owner cannot remove themself');
select is((public.remove_member(pg_temp.id(10))).invite_code, current_setting('test.old'), 'somebody of another circle: nothing happens');
select is(pg_temp.heads(91), 2, 'not to them either');
select isnt((public.remove_member(pg_temp.id(4))).invite_code, current_setting('test.old'), 'the owner removes someone, and that makes a new code');
select is(pg_temp.heads(90), 5, 'they are out');
select is((public.streak_settle(pg_temp.id(90))).n, 6, 'the streak goes on, and no longer waits for them');
select is((public.streak_of(pg_temp.id(4))).n, 5, 'they keep the count');
select is(pg_temp.news(4), 'removed', 'and are told');
select is((select count(*) from public.activity where circle_id = pg_temp.id(90) and kind not in ('joined', 'lit_day')), 0::bigint, 'nothing that sends a push');
select set_config('test.new', pg_temp.code(90), true);
select is((public.remove_member(pg_temp.id(4))).invite_code, current_setting('test.new'), 'asked again: the same answer, no other code');
select pg_temp.act(4);
select throws_ok(format('select public.join_circle(%L)', current_setting('test.old')), 'P0001', 'This code no longer works. Ask for a new one.', 'they cannot return with the old code');
select is((public.create_circle('Her own')).name, 'Her own', 'they can start one');
select is(pg_temp.news(4), null, 'and are not told any more');

-- ---------------------------------------------------------------- the owner goes
select pg_temp.act(1);
select public.leave_circle();
select is(pg_temp.owners(90), array[pg_temp.id(2)], 'the longest member owns it');
select is((select created_by from public.circles where id = pg_temp.id(90)), pg_temp.id(2), 'also as its creator, so deleting the old owner’s account takes nothing along');
select is(pg_temp.news(2), 'owner', 'and is told');
select throws_ok(format('update public.circle_members set role = %L where user_id = %L', 'owner', pg_temp.id(3)), '23505', null, 'two owners cannot be');
select pg_temp.act(2);
select is((public.rename_circle('Ours')).name, 'Ours', 'the new owner can do what an owner can');
select public.delete_account();
select is(pg_temp.owners(90), array[pg_temp.id(3)], 'an owner who deletes the account: the next one');
select pg_temp.act(20);
select public.leave_circle();
select is(pg_temp.owners(90), array[pg_temp.id(3)], 'a member who leaves changes nothing');
select pg_temp.act(22);
select public.leave_circle();
select pg_temp.act(3);
select public.leave_circle();
select is(pg_temp.heads(90), 0, 'the last one leaves');
select is(pg_temp.news(3), null, 'with no news waiting for them');
select pg_temp.act(20);
select public.join_circle(pg_temp.code(90));
select is(pg_temp.owners(90), array[pg_temp.id(20)], 'whoever comes into the empty circle owns it');

select * from finish();
rollback;
