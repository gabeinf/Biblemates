-- pgTAP, run by scripts/db-test.sh. One signed-in user with a circle earns everything in a day: the three goal sessions,
-- four quest sessions, a plan day and the three crates, lights the fire and has a streak of 1. Replaying every call pays
-- nothing and changes nothing (offline retries, double taps, a second device).
begin;
select plan(14);

insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000c9');
update public.notification_prefs set timezone = 'UTC' where user_id = '00000000-0000-0000-0000-0000000000c9';
insert into public.circles (id, name, created_by) values ('00000000-0000-0000-0000-0000000000d9', 'Family', '00000000-0000-0000-0000-0000000000c9');
insert into public.circle_members (circle_id, user_id) values ('00000000-0000-0000-0000-0000000000d9', '00000000-0000-0000-0000-0000000000c9');

create function pg_temp.as_user() returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c9', true)
$$;
create function pg_temp.earn() returns int language plpgsql as $$
declare paid int := 0; s text;
begin
  foreach s in array array['read', 'pray', 'love', 'q0', 'q1', 'q2', 'q3'] loop
    paid := paid + (public.complete_guided_session(current_date, s) ->> 'seeds')::int;
  end loop;
  paid := paid + public.complete_reading(current_date, 'PSA', 1, 'psalms-30', 1);
  paid := paid + public.claim_quest_crate(current_date, 0, 2) + public.claim_quest_crate(current_date, 1, 4) + public.claim_quest_crate(current_date, 2, 5);
  return paid;
end $$;
create function pg_temp.waiting() returns text language sql as $$
  select sum((contents->>'mixed')::int) || ' mixed, ' || sum((contents->>'good')::int) || ' good' from public.pasture_gifts where user_id = '00000000-0000-0000-0000-0000000000c9'
$$;

set local role authenticated;
select pg_temp.as_user();

select is(public.light_circle_fire(current_date) ->> 'inserted', 'true', 'the fire is lit');
-- 3 goals + 4 quest sessions + the first chapter + crates 1 + 2 + a good packet
select is(pg_temp.earn(), 12, 'the day gives 12 packets');
select is(pg_temp.waiting(), '11 mixed, 1 good', 'the gifts hold exactly that');
select is(public.current_streak(), 1, 'the day is a streak of 1');
select is((public.circle_tonight(current_date) -> 'members' -> 0 ->> 'lit'), 'true', 'Circle shows you lit');
select is((select count(*) from public.guided_session_completions), 7::bigint, 'seven sessions are recorded');
select is((select count(*) from public.daily_goal_completions), 3::bigint, 'the three goals are recorded');
select is((select completed_days from public.reading_plan_progress where plan_id = 'psalms-30'), array[1], 'the plan day is marked');
select is((select count(*) from public.quest_crate_claims), 3::bigint, 'the three crates are claimed');

-- a replay of everything
select is(public.light_circle_fire(current_date) ->> 'inserted', 'false', 'lighting again inserts nothing');
select is(pg_temp.earn(), 0, 'replaying every call pays nothing');
select is(pg_temp.waiting(), '11 mixed, 1 good', 'the gifts are unchanged');
select is(public.current_streak(), 1, 'the streak is unchanged');
select is((select count(*) from public.guided_session_completions), 7::bigint, 'no session is recorded twice');

select * from finish();
rollback;
