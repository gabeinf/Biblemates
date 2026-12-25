-- pgTAP, run by `supabase test db`. Today's goals: one completion and one gift (a mixed seed) per user, day and goal.
begin;
select plan(16);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000e1'),
  ('00000000-0000-0000-0000-0000000000e2');

create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"sub":"' || u || '","role":"authenticated"}', true)
$$;

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');

-- first completion pays, double submit pays nothing
select is(public.complete_daily_goal(current_date, 'read'), 1, 'first completion gives a mixed seed');
select is(public.complete_daily_goal(current_date, 'read'), 0, 'double submit pays nothing');
select is(public.complete_daily_goal(current_date, 'pray'), 1, 'a different goal pays on its own');
select is(public.complete_daily_goal(current_date + 1, 'read'), 1, 'the same goal on another day pays again');

-- validation
select throws_ok($$select public.complete_daily_goal(current_date, 'nap')$$, 'bad goal', 'unknown goal is rejected');
select throws_ok($$select public.complete_daily_goal(null, 'read')$$, 'bad day', 'null day is rejected');
select throws_ok($$select public.complete_daily_goal(current_date + 2, 'love')$$, 'bad day', 'a day two ahead is rejected');
select throws_ok($$select public.complete_daily_goal(current_date - 8, 'love')$$, 'bad day', 'a day more than a week back is rejected');

-- retry after offline: a goal finished yesterday offline lands later, once
select is(public.complete_daily_goal(current_date - 1, 'love'), 1, 'an offline completion from yesterday is accepted late');
select is(public.complete_daily_goal(current_date - 1, 'love'), 0, 'its retry pays nothing');

-- clients cannot write the tables or the ledger directly
select throws_ok(
  $$insert into public.daily_goal_completions (user_id, day, goal_key) values ('00000000-0000-0000-0000-0000000000e1', current_date, 'love')$$,
  '42501', null, 'direct insert into completions is denied');

-- weather: one row per day, last write wins, range checked
select public.set_heart_weather(current_date, 3);
select public.set_heart_weather(current_date, 1);
select is((select weather::int from public.daily_heart_weather where day = current_date), 1, 'last weather write wins');
select throws_ok($$select public.set_heart_weather(current_date, 5)$$, 'bad weather', 'weather out of range is rejected');

-- another user sees and affects only their own rows
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
select is((select count(*)::int from public.daily_goal_completions), 0, 'another user does not see my completions');
select is(public.complete_daily_goal(current_date, 'read'), 1, 'another user completes the same goal independently');

reset role;
select is(
  (select sum((contents->>'mixed')::int)::int from public.pasture_gifts where source = 'goal' and user_id = '00000000-0000-0000-0000-0000000000e1'),
  4, 'exactly four gifts wait for the first user');

select * from finish();
rollback;
