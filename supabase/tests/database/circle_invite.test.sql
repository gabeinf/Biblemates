-- pgTAP, run by `supabase test db`. Wrong invite codes are counted per user and blocked after 5.
begin;
select plan(17);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'), -- circle owner
  ('00000000-0000-0000-0000-0000000000a2'), -- joins with an old 6-char code
  ('00000000-0000-0000-0000-0000000000a3'), -- joins with a new code
  ('00000000-0000-0000-0000-0000000000a4'), -- guesses wrong
  ('00000000-0000-0000-0000-0000000000a5'); -- provider sign-in (complete_onboarding)
insert into public.circles (id, name, created_by, invite_code) values
  ('00000000-0000-0000-0000-0000000000c1', 'Old', '00000000-0000-0000-0000-0000000000a1', 'AB12CD');
insert into public.circles (id, name, created_by) values
  ('00000000-0000-0000-0000-0000000000c2', 'New', '00000000-0000-0000-0000-0000000000a1');

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a' || n, true)
$$;
create function pg_temp.failures(n int) returns bigint language sql as $$
  select count(*) from public.join_failures where user_id = ('00000000-0000-0000-0000-0000000000a' || n)::uuid
$$;

select is(
  length((select invite_code from public.circles where id = '00000000-0000-0000-0000-0000000000c2')),
  10, 'new circles get a 10-character code');

-- Old 6-character code still joins; success returns the circle row JSON.
select pg_temp.as_user(2);
select is((public.join_circle('ab12cd') ->> 'id')::uuid, '00000000-0000-0000-0000-0000000000c1'::uuid,
  'old 6-char code joins (case-insensitive) and returns the circle row');
select is((select circle_id from public.circle_members where user_id = '00000000-0000-0000-0000-0000000000a2'),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'member row written');
select is(pg_temp.failures(2), 0::bigint, 'a successful join records no failure');

-- New 10-character code joins too.
select pg_temp.as_user(3);
select is((public.join_circle((select invite_code from public.circles where name = 'New')) ->> 'name'), 'New',
  'new 10-char code joins');

-- A wrong code does not raise: it returns an error body and the failure row is kept.
select pg_temp.as_user(4);
select lives_ok($$select public.join_circle('FFFFFF')$$, 'a wrong code does not raise (so the failure row can commit)');
select is(public.join_circle('EEEEEE') ->> 'message', 'No circle found for that code', 'error body carries the message');
select is(current_setting('response.status', true), '404', 'PostgREST status is set to 404');
select is(pg_temp.failures(4), 2::bigint, 'each wrong code leaves a failure row');

-- Fifth failure, then the limit trips, even for a correct code.
select public.join_circle('DDDDDD');
select public.join_circle('CCCCCC');
select public.join_circle('BBBBBB');
select is(pg_temp.failures(4), 5::bigint, 'five failures recorded');
select throws_ok($$select public.join_circle('AB12CD')$$, 'P0001', 'Too many wrong codes. Try again in a few minutes.',
  'blocked after 5 wrong codes, even with a correct one');
select is(pg_temp.failures(4), 5::bigint, 'blocked attempts add no rows');

-- Failures older than the window no longer count.
update public.join_failures set at = now() - interval '16 minutes' where user_id = '00000000-0000-0000-0000-0000000000a4';
select is((public.join_circle('AB12CD') ->> 'id')::uuid, '00000000-0000-0000-0000-0000000000c1'::uuid,
  'the limit lifts after the window');

-- complete_onboarding: same limit, same non-raising error body, success unchanged.
select pg_temp.as_user(5);
select is(public.complete_onboarding('{"path":"join","inviteCode":"000000"}'::jsonb) ->> 'message',
  'No circle found for that code', 'complete_onboarding returns the error body for a wrong code');
select is(pg_temp.failures(5), 1::bigint, 'and counts it');
select is(public.complete_onboarding('{"path":"join","inviteCode":"ab12cd","intent":"habit"}'::jsonb), null,
  'a correct code still joins and returns null');
select is((select circle_id from public.circle_members where user_id = '00000000-0000-0000-0000-0000000000a5'),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'complete_onboarding wrote the member row');

select * from finish();
rollback;
