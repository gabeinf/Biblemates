-- pgTAP, run by scripts/db-test.sh. Push events: joined, nudge and plan_completed write one activity row each (the push
-- webhook listens to activity); circle_tonight.nudged is the caller's own nudges; goal sessions replay for 7 days.
begin;
select plan(23);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000b1'), -- You
  ('00000000-0000-0000-0000-0000000000b2'), -- Rachel
  ('00000000-0000-0000-0000-0000000000b3'), -- Gideon
  ('00000000-0000-0000-0000-0000000000b4'); -- no circle at all
update public.notification_prefs set timezone = 'UTC' where user_id::text like '00000000-0000-0000-0000-0000000000b%';
insert into public.circles (id, name, created_by) values ('00000000-0000-0000-0000-0000000000d1', 'Family', '00000000-0000-0000-0000-0000000000b1');
insert into public.circle_members (circle_id, user_id, joined_at) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1', now() - interval '3 days'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b2', now() - interval '2 days'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b3', now() - interval '1 day');

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b' || n, true)
$$;
create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000b' || n)::uuid $$;
create function pg_temp.acts(k text) returns bigint language sql as $$ select count(*) from public.activity where kind = k $$;

-- ---------------------------------------------------------------- joined
select is(pg_temp.acts('joined'), 3::bigint, 'each join inserted one joined activity row');
select is((select actor_id from public.activity where kind = 'joined' order by created_at desc, id limit 1) is not null, true, 'the joiner is the actor');

set local role authenticated;

-- ---------------------------------------------------------------- nudge
select pg_temp.as_user(1);
select is(public.bleat_circle_member(pg_temp.uid(2), current_date) ->> 'inserted', 'true', 'the first nudge inserts');
reset role;
select is(pg_temp.acts('nudge'), 1::bigint, 'a nudge wrote one activity row');
select is((select target_user_id from public.activity where kind = 'nudge'), pg_temp.uid(2), 'the row is aimed at the nudged member');
select is((select actor_id from public.activity where kind = 'nudge'), pg_temp.uid(1), 'the sender is the actor (never pushed)');
set local role authenticated;
select is(public.bleat_circle_member(pg_temp.uid(2), current_date) ->> 'inserted', 'false', 'a repeat nudge inserts nothing');
reset role;
select is(pg_temp.acts('nudge'), 1::bigint, 'a repeat nudge wrote no second activity row');
set local role authenticated;
select is(public.bleat_circle_member(pg_temp.uid(2), current_date + 1) ->> 'inserted', 'true', 'the next local day is a new nudge');
reset role;
select is(pg_temp.acts('nudge'), 2::bigint, 'and a new activity row');

-- circle_tonight.nudged: only the sender''s own nudges, only for that day
set local role authenticated;
select pg_temp.as_user(1);
select is((public.circle_tonight(current_date) -> 'members' -> 1 ->> 'nudged'), 'true', 'the sender sees the nudged member as nudged');
select is((public.circle_tonight(current_date) -> 'members' -> 2 ->> 'nudged'), 'false', 'a member the sender did not nudge is not');
select is((public.circle_tonight(current_date) -> 'members' -> 0 ->> 'nudged'), 'false', 'you are never nudged by yourself');
select pg_temp.as_user(2);
select is((public.circle_tonight(current_date) -> 'members' -> 1 ->> 'nudged'), 'false', 'the nudged member does not see the sender as nudged');
select pg_temp.as_user(3);
select is((public.circle_tonight(current_date) -> 'members' -> 1 ->> 'nudged'), 'false', 'a third member sees nobody nudged');

-- ---------------------------------------------------------------- plan finished (sermon-5: five days, days 1 and 2 are both Matthew 5)
select pg_temp.as_user(1);
select public.complete_reading(current_date, 'MAT', 5, 'sermon-5', 1);
select public.complete_reading(current_date, 'MAT', 5, 'sermon-5', 2);
select public.complete_reading(current_date, 'MAT', 6, 'sermon-5', 3);
select public.complete_reading(current_date, 'MAT', 6, 'sermon-5', 4);
reset role;
select is(pg_temp.acts('plan_completed'), 0::bigint, 'four of five days: no plan event yet');
set local role authenticated;
select public.complete_reading(current_date, 'MAT', 7, 'sermon-5', 5);
reset role;
select is(pg_temp.acts('plan_completed'), 1::bigint, 'the last day writes one plan event');
select is((select meta ->> 'plan_id' from public.activity where kind = 'plan_completed'), 'sermon-5', 'the event names the plan');
set local role authenticated;
select public.complete_reading(current_date, 'MAT', 7, 'sermon-5', 5);
reset role;
select is(pg_temp.acts('plan_completed'), 1::bigint, 'replaying the last day does not fire it again');

-- a reader with no circle still finishes the plan, with no event
set local role authenticated;
select pg_temp.as_user(4);
select public.complete_reading(current_date, 'MAT', 5, 'sermon-5', 1);
select public.complete_reading(current_date, 'MAT', 6, 'sermon-5', 3);
select public.complete_reading(current_date, 'MAT', 7, 'sermon-5', 5);
select public.complete_reading(current_date, 'MAT', 5, 'sermon-5', 2);
select public.complete_reading(current_date, 'MAT', 6, 'sermon-5', 4);
reset role;
select is(pg_temp.acts('plan_completed'), 1::bigint, 'a user with no circle writes no plan event');

-- ---------------------------------------------------------------- goal sessions replay for 7 days, quest sessions for 2
set local role authenticated;
select pg_temp.as_user(1);
select is(public.complete_guided_session(current_date - 6, 'pray') ->> 'inserted', 'true', 'a goal session finished six days ago is accepted');
select throws_ok($$select public.complete_guided_session(current_date - 8, 'pray')$$, 'bad day', 'a goal session eight days back is refused');
select throws_ok($$select public.complete_guided_session(current_date - 3, 'q1')$$, 'bad day', 'a quest session three days back is still refused');

select * from finish();
rollback;
