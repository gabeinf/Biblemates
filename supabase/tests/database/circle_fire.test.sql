-- pgTAP, run by scripts/db-test.sh (or `supabase test db`). Circle tab: light the fire, bleat, pray, cheer, and the read model.
begin;
select plan(51);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'), -- You
  ('00000000-0000-0000-0000-0000000000a2'), -- Rachel
  ('00000000-0000-0000-0000-0000000000a3'), -- Gideon
  ('00000000-0000-0000-0000-0000000000a4'), -- in another circle
  ('00000000-0000-0000-0000-0000000000a5'); -- no circle at all
update public.profiles set display_name = 'You' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set display_name = 'Rachel' where id = '00000000-0000-0000-0000-0000000000a2';
update public.profiles set display_name = 'Gideon' where id = '00000000-0000-0000-0000-0000000000a3';
insert into public.circles (id, name, created_by) values
  ('00000000-0000-0000-0000-0000000000c1', 'Family', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000c2', 'Elsewhere', '00000000-0000-0000-0000-0000000000a4');
insert into public.circle_members (circle_id, user_id, joined_at) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', now() - interval '3 days'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a2', now() - interval '2 days'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a3', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a4', now());

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a' || n, true)
$$;
create function pg_temp.nobody() returns void language sql as $$ select set_config('request.jwt.claim.sub', '', true) $$;
create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000a' || n)::uuid $$;

-- ---------------------------------------------------------------- light the fire
select pg_temp.as_user(1);
select is((public.light_circle_fire(current_date)) ->> 'inserted', 'true', 'lighting the fire the first time inserts');
select is((public.light_circle_fire(current_date)) ->> 'inserted', 'false', 'double submit: the second light inserts nothing');
select is((select count(*) from public.circle_fire_lights where user_id = pg_temp.uid(1) and day = current_date), 1::bigint,
  'double submit leaves exactly one row');
select is((public.light_circle_fire(current_date)) ->> 'count', '1', 'the count stays 1 after repeats');

select pg_temp.nobody();
select throws_ok($$select public.light_circle_fire(current_date)$$, 'P0001', 'not allowed', 'signed-out callers are rejected');
select pg_temp.as_user(5);
select throws_ok($$select public.light_circle_fire(current_date)$$, 'P0001', 'not allowed', 'a user with no circle is rejected');
select pg_temp.as_user(1);
select throws_ok($$select public.light_circle_fire(current_date + 5)$$, 'P0001', 'bad day', 'a day far ahead is rejected');
select throws_ok($$select public.light_circle_fire(current_date - 3)$$, 'P0001', 'bad day', 'a day far behind is rejected');
select throws_ok($$select public.light_circle_fire(null)$$, 'P0001', 'bad day', 'a null day is rejected');

-- ---------------------------------------------------------------- day boundary (the member's local day)
select is((public.light_circle_fire(current_date - 1)) ->> 'inserted', 'true', 'yesterday (a local day behind UTC) is accepted as its own day');
select is((public.light_circle_fire(current_date + 1)) ->> 'inserted', 'true', 'tomorrow (a local day ahead of UTC) is accepted as its own day');
select is((select count(*) from public.circle_fire_lights where user_id = pg_temp.uid(1)), 3::bigint, 'each local day is its own row');
select is((public.circle_tonight(current_date - 1) -> 'members' -> 0 ->> 'lit'), 'true', 'a member lit on day D shows lit when D is the viewer''s day');
select is((select (public.circle_tonight(current_date) -> 'members' -> 0 ->> 'lit')), 'true', 'still lit on today');
delete from public.circle_fire_lights where user_id = pg_temp.uid(1) and day <> current_date;
select pg_temp.as_user(2);
select is((public.circle_tonight(current_date) -> 'members' -> 1 ->> 'lit'), 'true', 'a different viewer sees the same member lit tonight (you are always first, so index 1 is the next by join date)');

-- ---------------------------------------------------------------- two members at once, circles are isolated
select is((public.light_circle_fire(current_date)) ->> 'count', '2', 'two members lighting the same night count 2');
select pg_temp.as_user(4);
select is((public.light_circle_fire(current_date)) ->> 'count', '1', 'another circle''s fire is counted separately');
select is((select count(*) from public.circle_fire_lights where circle_id = '00000000-0000-0000-0000-0000000000c1' and day = current_date), 2::bigint,
  'the first circle still has 2 lights');

-- ---------------------------------------------------------------- bleats
select pg_temp.as_user(1);
select is((public.bleat_circle_member(pg_temp.uid(3), current_date)) ->> 'inserted', 'true', 'bleating a sleeping member inserts');
select is((public.bleat_circle_member(pg_temp.uid(3), current_date)) ->> 'inserted', 'false', 'a repeat bleat the same day inserts nothing');
select is((select count(*) from public.circle_bleats where from_user = pg_temp.uid(1)), 1::bigint, 'one bleat row per sender, target and day');
select throws_ok($$select public.bleat_circle_member(pg_temp.uid(1), current_date)$$, 'P0001', 'not allowed', 'you cannot bleat yourself');
select throws_ok($$select public.bleat_circle_member(pg_temp.uid(4), current_date)$$, 'P0001', 'not allowed', 'you cannot bleat someone outside your circle');
select throws_ok($$select public.bleat_circle_member(pg_temp.uid(2), current_date)$$, 'P0001', 'already lit', 'a member who already lit is not bleated');
select pg_temp.as_user(5);
select throws_ok($$select public.bleat_circle_member(pg_temp.uid(3), current_date)$$, 'P0001', 'not allowed', 'a user with no circle cannot bleat');
select pg_temp.as_user(1);
select is((public.bleat_circle_member(pg_temp.uid(3), current_date - 1)) ->> 'inserted', 'true', 'the bleat key includes the day, so a new day allows a new bleat');

-- ---------------------------------------------------------------- pray
insert into public.prayer_requests (id, circle_id, user_id, body, created_at) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000c1', pg_temp.uid(2), 'Old request', now() - interval '2 days'),
  ('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-0000000000c1', pg_temp.uid(2), 'Pray for my exam on Friday', now() - interval '1 hour'),
  ('00000000-0000-0000-0000-00000000f003', '00000000-0000-0000-0000-0000000000c1', pg_temp.uid(1), 'My own request', now()),
  ('00000000-0000-0000-0000-00000000f004', '00000000-0000-0000-0000-0000000000c2', pg_temp.uid(4), 'Other circle request', now());
select is(public.circle_tonight(current_date) -> 'prayer' ->> 'body', 'Pray for my exam on Friday', 'the wall shows the newest request by someone else');
select is(public.circle_tonight(current_date) -> 'prayer' ->> 'newCount', '2', 'newCount is how many requests you have not prayed for (own excluded)');
select is((public.pray_for_request('00000000-0000-0000-0000-00000000f002')) ->> 'inserted', 'true', 'praying inserts');
select is((public.pray_for_request('00000000-0000-0000-0000-00000000f002')) ->> 'inserted', 'false', 'a double tap inserts nothing');
select is((public.pray_for_request('00000000-0000-0000-0000-00000000f002')) ->> 'count', '1', 'the prayer count stays 1');
select is(public.circle_tonight(current_date) -> 'prayer' ->> 'body', 'Old request', 'after praying, the wall moves to the next request');
select throws_ok($$select public.pray_for_request('00000000-0000-0000-0000-00000000f003')$$, 'P0001', 'not allowed', 'you cannot pray for your own request');
select throws_ok($$select public.pray_for_request('00000000-0000-0000-0000-00000000f004')$$, 'P0001', 'not allowed', 'a request in another circle is rejected');
select throws_ok($$select public.pray_for_request('00000000-0000-0000-0000-00000000ffff')$$, 'P0001', 'not allowed', 'an unknown request is rejected');
select pg_temp.as_user(3);
select is((public.pray_for_request('00000000-0000-0000-0000-00000000f002')) ->> 'count', '2', 'a second member praying makes the count 2');

-- ---------------------------------------------------------------- cheer
update public.prayer_requests set answered_at = now() where id = '00000000-0000-0000-0000-00000000f001';
select pg_temp.as_user(3);
select is(public.circle_tonight(current_date) -> 'prayer' ->> 'id', '00000000-0000-0000-0000-00000000f003',
  'an answered request leaves the prayer wall (for Gideon the newest open request is shown)');
select is(public.circle_tonight(current_date) -> 'prayer' ->> 'newCount', '1', 'and answered requests are not counted as new');
select pg_temp.as_user(1);
select throws_ok($$select public.cheer_praise('00000000-0000-0000-0000-00000000f002')$$, 'P0001', 'not allowed', 'only an answered request can be cheered');
select is((public.cheer_praise('00000000-0000-0000-0000-00000000f001')) ->> 'inserted', 'true', 'cheering an answered request inserts');
select is((public.cheer_praise('00000000-0000-0000-0000-00000000f001')) ->> 'inserted', 'false', 'a double cheer inserts nothing');
select is((public.pray_for_request('00000000-0000-0000-0000-00000000f001')) ->> 'inserted', 'true', 'you can both pray for and cheer the same request');
select is(public.circle_tonight(current_date) -> 'praise' ->> 'cheered', 'true', 'the praise card knows you cheered');

-- ---------------------------------------------------------------- read model: streak, members, direct writes
delete from public.circle_fire_lights;
insert into public.circle_fire_lights (user_id, circle_id, day) values
  (pg_temp.uid(2), '00000000-0000-0000-0000-0000000000c1', current_date - 1),
  (pg_temp.uid(2), '00000000-0000-0000-0000-0000000000c1', current_date - 2),
  (pg_temp.uid(3), '00000000-0000-0000-0000-0000000000c1', current_date - 2),
  (pg_temp.uid(3), '00000000-0000-0000-0000-0000000000c1', current_date - 4);
select is((public.circle_tonight(current_date) ->> 'streak'), '3', 'nobody lit yet today: yesterday''s run of 2 makes tonight day 3');
insert into public.circle_fire_lights (user_id, circle_id, day) values (pg_temp.uid(3), '00000000-0000-0000-0000-0000000000c1', current_date);
select is((public.circle_tonight(current_date) ->> 'streak'), '3', 'lit tonight: the run ending today is 3 days');
select is((public.circle_tonight(current_date) -> 'members' -> 0 ->> 'userId'), pg_temp.uid(1)::text, 'the caller is the first member');

select pg_temp.as_user(4);
select is((public.circle_tonight(current_date) ->> 'streak'), '1', 'a circle with no lit fires starts at day 1');

-- RLS: the new tables take no direct writes, and are readable only by members.
set local role authenticated;
select pg_temp.as_user(1);
select is((select count(*) from public.circle_fire_lights), 5::bigint, 'a member reads their circle''s lights through RLS (and none of another circle)');
select throws_ok($$insert into public.circle_fire_lights (user_id, circle_id, day) values (pg_temp.uid(1), '00000000-0000-0000-0000-0000000000c1', current_date)$$,
  '42501', null, 'direct inserts into circle_fire_lights are blocked');
select throws_ok($$insert into public.circle_bleats (from_user, to_user, circle_id, day) values (pg_temp.uid(1), pg_temp.uid(2), '00000000-0000-0000-0000-0000000000c1', current_date)$$,
  '42501', null, 'direct inserts into circle_bleats are blocked');
select pg_temp.as_user(4);
select is((select count(*) from public.circle_fire_lights where circle_id = '00000000-0000-0000-0000-0000000000c1'), 0::bigint, 'a non-member reads none of another circle''s lights');
reset role;

select * from finish();
rollback;
