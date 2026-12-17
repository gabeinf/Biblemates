-- pgTAP, run by `supabase test db`. Deleting an account keeps a shared circle alive.
begin;
select plan(10);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000b1'), -- creator of the shared circle
  ('00000000-0000-0000-0000-0000000000b2'), -- oldest other member
  ('00000000-0000-0000-0000-0000000000b3'), -- newer member
  ('00000000-0000-0000-0000-0000000000b4'); -- creator of a solo circle
insert into public.circles (id, name, created_by) values
  ('00000000-0000-0000-0000-0000000000d1', 'Shared', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-0000000000d2', 'Solo', '00000000-0000-0000-0000-0000000000b4');
insert into public.circle_members (circle_id, user_id, role, joined_at) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1', 'owner', '2026-01-01'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b3', 'member', '2026-03-01'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b2', 'member', '2026-02-01'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000b4', 'owner', '2026-01-01');

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-0000000000b' || n, 'role', 'authenticated')::text, true)
$$;

-- A non-creator leaving leaves the circle untouched.
select pg_temp.as_user(3);
select public.delete_account();
select is((select created_by from public.circles where id = '00000000-0000-0000-0000-0000000000d1'),
  '00000000-0000-0000-0000-0000000000b1'::uuid, 'non-creator leaving keeps created_by');
select is((select count(*) from public.circle_members where circle_id = '00000000-0000-0000-0000-0000000000d1'),
  2::bigint, 'non-creator leaving removes only their membership');
select is((select role from public.circle_members where user_id = '00000000-0000-0000-0000-0000000000b1'),
  'owner', 'creator keeps the owner role');

-- Re-add the newer member so the hand-over has a tie to break on age.
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000b3');
insert into public.circle_members (circle_id, user_id, joined_at) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b3', '2026-03-01');

-- The creator leaving hands the circle to the oldest other member.
select pg_temp.as_user(1);
select public.delete_account();
select is((select count(*) from public.circles where id = '00000000-0000-0000-0000-0000000000d1'),
  1::bigint, 'circle survives its creator');
select is((select created_by from public.circles where id = '00000000-0000-0000-0000-0000000000d1'),
  '00000000-0000-0000-0000-0000000000b2'::uuid, 'created_by moves to the oldest other member');
select is((select role from public.circle_members where user_id = '00000000-0000-0000-0000-0000000000b2'),
  'owner', 'that member becomes owner');
select is((select role from public.circle_members where user_id = '00000000-0000-0000-0000-0000000000b3'),
  'member', 'the other member stays a member');
select is((select count(*) from public.circle_members where circle_id = '00000000-0000-0000-0000-0000000000d1'),
  2::bigint, 'the other members stay');

-- A creator alone in the circle takes it with them.
select pg_temp.as_user(4);
select public.delete_account();
select is((select count(*) from public.circles where id = '00000000-0000-0000-0000-0000000000d2'),
  0::bigint, 'solo circle is deleted');
select is((select count(*) from auth.users where id = '00000000-0000-0000-0000-0000000000b4'),
  0::bigint, 'solo creator account is gone');

select * from finish();
rollback;
