-- pgTAP, run by `supabase test db`. At most six in a circle. Two people taking the last seat at once: supabase/tests/concurrency.sh.
begin;
select plan(24);

create function pg_temp.id(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000070' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.id(n)::text, true) $$;
create function pg_temp.heads(p uuid) returns int language sql as $$ select count(*)::int from public.circle_members where circle_id = p $$;
insert into auth.users (id, email) select pg_temp.id(n), 'p' || n || '@example.com' from generate_series(1, 12) n;
insert into public.circles (id, name, created_by, invite_code) values
  (pg_temp.id(90), 'Five', pg_temp.id(1), 'AAAA000001'), (pg_temp.id(91), 'Old and large', pg_temp.id(8), 'AAAA000002');
insert into public.circle_members (circle_id, user_id) select pg_temp.id(90), pg_temp.id(n) from generate_series(1, 5) n;

-- ---------------------------------------------------------------- the sixth, and the seventh
select pg_temp.act(6);
select is(public.join_circle('AAAA000001') ->> 'name', 'Five', 'the sixth comes in');
select is(pg_temp.heads(pg_temp.id(90)), 6, 'and now it is six');
select pg_temp.act(7);
select throws_ok($$ select public.join_circle('AAAA000001') $$, 'P0001', 'This circle is full. Start your own, or ask for another code.', 'the seventh is told in words');
select is(pg_temp.heads(pg_temp.id(90)), 6, 'and did not get in');
select throws_ok(format('insert into public.circle_members (circle_id, user_id) values (%L, %L)', pg_temp.id(90), pg_temp.id(7)), 'P0001', null, 'no other way in either');
select is((select members from public.preview_circle('AAAA000001')), 6::bigint, 'the preview says six, so the app can say so before');
select pg_temp.act(6);
select throws_ok($$ select public.join_circle('AAAA000001') $$, 'P0001', 'You are already in a circle', 'a member who asks again (a lost answer) is told that, not that it is full');
select public.leave_circle();
select pg_temp.act(7);
select is(public.join_circle('AAAA000001') ->> 'name', 'Five', 'a seat that became free can be taken');

-- ---------------------------------------------------------------- signing up with the code of a full circle
insert into auth.users (id, email, raw_user_meta_data) values (pg_temp.id(20), 'late@example.com',
  '{"display_name":"Joy","onboarding":{"path":"join","inviteCode":"aaaa000001","look":{"name":"Clover"}}}');
select is((select display_name from public.profiles where id = pg_temp.id(20)), 'Joy', 'email: the account is made');
select is((select sheep_look ->> 'name' from public.profiles where id = pg_temp.id(20)), 'Clover', 'with the sheep');
select is((select count(*)::int from public.pasture_gifts where user_id = pg_temp.id(20)), 1, 'and the lesson’s reward');
select is((select count(*)::int from public.circle_members where user_id = pg_temp.id(20)), 0, 'without a circle');
select pg_temp.act(20);
select is((public.create_circle('Her own')).name, 'Her own', 'and she can start one');

insert into auth.users (id, email) values (pg_temp.id(21), 'apple@example.com');
select pg_temp.act(21);
select is(public.complete_onboarding('{"path":"join","inviteCode":"AAAA000001"}', 'Ana'), null, 'Apple: no error');
select is(pg_temp.heads(pg_temp.id(90)), 6, 'and still six');

-- ---------------------------------------------------------------- the one who made it goes, and the circle goes on
select pg_temp.act(20);
select set_config('test.code', (select invite_code from public.circles where name = 'Her own'), true);
select pg_temp.act(6);
select is(public.join_circle(current_setting('test.code')) ->> 'name', 'Her own', 'a friend comes in');
select pg_temp.act(20);
select public.leave_circle();
select pg_temp.act(6);
select is((select t ->> 'memberCount' from public.circle_tonight((now() at time zone public.home_tz(pg_temp.id(6)))::date) t), '1', 'the owner left: the friend still has the circle');
select is((select members from public.preview_circle(current_setting('test.code'))), 1::bigint, 'its code still works');
select pg_temp.act(21);
select is(public.join_circle(current_setting('test.code')) ->> 'name', 'Her own', 'so somebody new can come in');
select pg_temp.act(6);
select is((select jsonb_array_length(public.streak_open() -> 'people')), 2, 'and the streak knows them');

-- ---------------------------------------------------------------- a circle from before the limit
alter table public.circle_members disable trigger circle_seat;
insert into public.circle_members (circle_id, user_id, joined_at) select pg_temp.id(91), pg_temp.id(n), now() - interval '2 days' from generate_series(8, 12) n;
insert into auth.users (id, email) select pg_temp.id(n), 'q' || n || '@example.com' from generate_series(30, 33) n;
insert into public.circle_members (circle_id, user_id, joined_at) select pg_temp.id(91), pg_temp.id(n), now() - interval '2 days' from generate_series(30, 32) n;
alter table public.circle_members enable trigger circle_seat;
select is(pg_temp.heads(pg_temp.id(91)), 8, 'keeps everyone');
select pg_temp.act(33);
select throws_ok($$ select public.join_circle('AAAA000002') $$, 'P0001', null, 'but nobody new comes in');
select pg_temp.act(32); -- all came the day before yesterday, studied and have a subscription, so today waits for all of them
insert into public.subscriptions (user_id, entitlement, active) select user_id, 'pro', true from public.circle_members where circle_id = pg_temp.id(91);
insert into public.studied_days (user_id, day) select user_id, current_date - 2 from public.circle_members where circle_id = pg_temp.id(91) on conflict do nothing;
select is((select jsonb_build_array(jsonb_array_length(s -> 'people'), s -> 'of') from public.streak_open() s), '[8, 8]', 'whoever the streak counts is named');
select is((select jsonb_build_array(jsonb_array_length(t -> 'members'), t -> 'memberCount') from public.circle_tonight((now() at time zone public.home_tz(pg_temp.id(32)))::date) t),
  '[8, 8]', 'and has a place at the fire');

select * from finish();
rollback;
