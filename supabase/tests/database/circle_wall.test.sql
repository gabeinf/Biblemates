-- pgTAP. Prayer wall and praise board: post, list, delete, answer, report, the daily limit and who may do what.
begin;
select plan(31);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-0000000000a4'), -- another circle
  ('00000000-0000-0000-0000-0000000000a5'); -- no circle
insert into public.circles (id, name, created_by) values
  ('00000000-0000-0000-0000-0000000000c1', 'Family', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000c2', 'Elsewhere', '00000000-0000-0000-0000-0000000000a4');
insert into public.circle_members (circle_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a4');

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a' || n, true)
$$;
create function pg_temp.post(n int) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid
$$;

select pg_temp.as_user(1);
select is(public.post_circle_prayer(pg_temp.post(1), 'prayer', '  My exam  ') ->> 'inserted', 'true', 'posting inserts');
select is(public.post_circle_prayer(pg_temp.post(1), 'prayer', 'My exam') ->> 'inserted', 'false', 'a retry inserts nothing');
select is(public.circle_wall() -> 0 ->> 'body', 'My exam', 'the wall lists it, trimmed');
select throws_ok($$select public.post_circle_prayer(pg_temp.post(2), 'prayer', '   ')$$, 'P0001', 'bad post', 'blank is rejected');
select throws_ok($$select public.post_circle_prayer(pg_temp.post(2), 'prayer', repeat('a', 281))$$, 'P0001', 'bad post', '281 characters is rejected');
select throws_ok($$select public.post_circle_prayer(pg_temp.post(2), 'song', 'x')$$, 'P0001', 'bad post', 'an unknown kind is rejected');
select is(public.post_circle_prayer(pg_temp.post(2), 'praise', 'Got the job') ->> 'inserted', 'true', 'a praise posts');
select is((select count(*) from public.prayer_requests where id = pg_temp.post(2) and answered_at is not null), 1::bigint,
  'a praise is an answered row, so older apps cheer it as before');
select is((select meta ->> 'post' from public.activity where subject_id = pg_temp.post(2)), 'praise', 'the activity row says praise');

select pg_temp.as_user(5);
select throws_ok($$select public.post_circle_prayer(pg_temp.post(3), 'prayer', 'x')$$, 'P0001', 'not allowed', 'no circle, no post');
select throws_ok($$select public.circle_wall()$$, 'P0001', 'not allowed', 'no circle, no wall');

select pg_temp.as_user(4);
select is(jsonb_array_length(public.circle_wall()), 0, 'another circle sees none of it');
select throws_ok($$select public.delete_circle_post(pg_temp.post(1))$$, 'P0001', 'not allowed', 'an outsider cannot delete');
select throws_ok($$select public.answer_circle_post(pg_temp.post(1))$$, 'P0001', 'not allowed', 'an outsider cannot answer');
select throws_ok($$select public.report_circle_post(pg_temp.post(1))$$, 'P0001', 'not allowed', 'an outsider cannot report');

select pg_temp.as_user(2);
select throws_ok($$select public.delete_circle_post(pg_temp.post(1))$$, 'P0001', 'not allowed', 'only the author deletes');
select throws_ok($$select public.answer_circle_post(pg_temp.post(1))$$, 'P0001', 'not allowed', 'only the author marks answered');
select is(public.report_circle_post(pg_temp.post(1)) ->> 'reported', 'true', 'a member reports another post');
select is(public.report_circle_post(pg_temp.post(1)) ->> 'reported', 'true', 'reporting twice is fine');
select is(jsonb_array_length(public.circle_wall()), 1, 'the reported post is hidden for the reporter');
select is(public.circle_tonight(current_date) -> 'prayer', 'null'::jsonb, 'and left out of tonight');
set local role authenticated;
select is((select count(*) from public.prayer_requests), 1::bigint, 'and from a direct read');
select throws_ok($$insert into public.prayer_reports (user_id, request_id) values ('00000000-0000-0000-0000-0000000000a2', pg_temp.post(2))$$,
  '42501', null, 'reports take no direct writes');
reset role;

select pg_temp.as_user(1);
set local role authenticated;
select throws_ok($$update public.prayer_requests set circle_id = '00000000-0000-0000-0000-0000000000c2' where id = pg_temp.post(1)$$,
  '42501', null, 'a post cannot be moved into another circle');
reset role;
select throws_ok($$select public.report_circle_post(pg_temp.post(1))$$, 'P0001', 'not allowed', 'you cannot report your own');
select is(public.answer_circle_post(pg_temp.post(1)) ->> 'answered', 'true', 'the author marks it answered');
select is((select count(*) from jsonb_array_elements(public.circle_wall()) x where x ->> 'board' = 'praise'), 2::bigint,
  'it moves to the praise board');
select is(public.delete_circle_post(pg_temp.post(1)) ->> 'deleted', 'true', 'the author deletes it');
select is(public.delete_circle_post(pg_temp.post(1)) ->> 'deleted', 'false', 'deleting again is safe');

-- two posts so far; a deleted one still counts toward the day's ten
select public.post_circle_prayer(pg_temp.post(100 + n), 'prayer', 'n') from generate_series(1, 8) n;
select throws_ok($$select public.post_circle_prayer(pg_temp.post(200), 'prayer', 'one more')$$, 'P0001', 'too many posts',
  'the eleventh post in a day is refused');
select is(public.post_circle_prayer(pg_temp.post(101), 'prayer', 'n') ->> 'inserted', 'false', 'a retry at the limit is not an error');

select * from finish();
rollback;
