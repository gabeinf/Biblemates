-- pgTAP, run by `supabase test db`. A solo sign-up makes a profile and no circle, and the lesson's mixed seed is given once.
begin;
select plan(11);

-- Email sign-up: the answers ride in the user metadata and handle_new_user applies them.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'solo@example.com',
   '{"display_name":"Ruth","onboarding":{"path":"solo"}}'),
  ('00000000-0000-0000-0000-0000000000b2', 'bare@example.com', '{}'),
  ('00000000-0000-0000-0000-0000000000b3', 'prov@example.com', '{}');
insert into public.circles (id, name, created_by, invite_code) values
  ('00000000-0000-0000-0000-0000000000c9', 'Home', '00000000-0000-0000-0000-0000000000b2', 'AB12CD');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000b4', 'join@example.com',
   '{"display_name":"Joy","onboarding":{"path":"join","inviteCode":"ab12cd"}}');

select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), 'Ruth',
  'a solo sign-up keeps the display name');
select is((select count(*) from public.circle_members where user_id = '00000000-0000-0000-0000-0000000000b1'), 0::bigint,
  'and has no circle');
select is((select sum((contents->>'mixed')::int) from public.pasture_gifts where user_id = '00000000-0000-0000-0000-0000000000b1'), 1::bigint,
  'and the lesson’s mixed seed');
select is((select source || ':' || ref from public.pasture_gifts where user_id = '00000000-0000-0000-0000-0000000000b1'),
  'session:onboarding-lesson', 'written as the onboarding lesson');

select is((select count(*) from public.pasture_gifts where user_id = '00000000-0000-0000-0000-0000000000b2'), 0::bigint,
  'a sign-up with no onboarding answers gets no gift');

select is((select circle_id from public.circle_members where user_id = '00000000-0000-0000-0000-0000000000b4'),
  '00000000-0000-0000-0000-0000000000c9'::uuid, 'a joiner is in the circle of their code');
select is((select sum((contents->>'mixed')::int) from public.pasture_gifts where user_id = '00000000-0000-0000-0000-0000000000b4'), 1::bigint,
  'and gets the lesson’s seed too');

-- Provider sign-in: complete_onboarding, twice (a retry must not pay twice).
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b3', true);
select is(public.complete_onboarding('{"path":"solo"}'::jsonb, 'Ana'), null, 'complete_onboarding accepts a solo account');
select public.complete_onboarding('{"path":"solo"}'::jsonb, 'Ana');
select is((select sum((contents->>'mixed')::int) from public.pasture_gifts where user_id = '00000000-0000-0000-0000-0000000000b3'), 1::bigint,
  'a retry does not pay twice');
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000b3'), 'Ana',
  'and sets the display name');
select is((select count(*) from public.circle_members where user_id = '00000000-0000-0000-0000-0000000000b3'), 0::bigint,
  'with no circle');

select * from finish();
rollback;
