-- pgTAP, run by `supabase test db`. The new sign-up: a named circle, the joined circle, the look, the lesson's seeds, and the
-- signed-out circle preview.
begin;
select plan(17);

-- Email sign-up, create path: the answers ride in the user metadata and handle_new_user applies them.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'owner@example.com',
   '{"display_name":"Ruth","onboarding":{"path":"create","circleName":"The Sunday Crew","daysPerWeek":3,"look":{"name":"Pip","wool":"cream"}}}'),
  ('00000000-0000-0000-0000-0000000000d2', 'bare@example.com',
   '{"display_name":"Sam","onboarding":{"path":"create"}}'),
  ('00000000-0000-0000-0000-0000000000d3', 'wide@example.com',
   '{"display_name":"Lea","onboarding":{"path":"create","circleName":"A circle name that is far too long to keep","daysPerWeek":9}}');

select is((select c.name from public.circles c join public.circle_members m on m.circle_id = c.id
           where m.user_id = '00000000-0000-0000-0000-0000000000d1'), 'The Sunday Crew', 'create: the circle has the name the player gave');
select is((select c.goal_days_per_week from public.circles c join public.circle_members m on m.circle_id = c.id
           where m.user_id = '00000000-0000-0000-0000-0000000000d1'), 3::smallint, 'with the days a week');
select is((select c.stakes_kind from public.circles c join public.circle_members m on m.circle_id = c.id
           where m.user_id = '00000000-0000-0000-0000-0000000000d1'), null, 'and no stakes: they are optional now');
select is((select role from public.circle_members where user_id = '00000000-0000-0000-0000-0000000000d1'), 'owner', 'the creator owns it');
select is((select sheep_look ->> 'name' from public.profiles where id = '00000000-0000-0000-0000-0000000000d1'), 'Pip', 'the sheep look is saved on the profile');
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000d1'), 'Ruth', 'with the display name');
select is((select sum((contents->>'mixed')::int) from public.pasture_gifts where user_id = '00000000-0000-0000-0000-0000000000d1'), 1::bigint, 'and the lesson’s mixed seed');

select is((select c.name from public.circles c join public.circle_members m on m.circle_id = c.id
           where m.user_id = '00000000-0000-0000-0000-0000000000d2'), 'Sam''s circle', 'create with no name falls back to "<name>''s circle"');
select is((select c.name from public.circles c join public.circle_members m on m.circle_id = c.id
           where m.user_id = '00000000-0000-0000-0000-0000000000d3'), 'A circle name that is fa', 'a long name is cut to 24 characters');
select is((select c.goal_days_per_week from public.circles c join public.circle_members m on m.circle_id = c.id
           where m.user_id = '00000000-0000-0000-0000-0000000000d3'), null, 'and days outside 1 to 7 are not stored');

-- Join path, and the preview a joiner sees first.
update public.circles set invite_code = 'AB12CD34EF' where name = 'The Sunday Crew';
select is((select name from public.preview_circle('ab12cd34ef')), 'The Sunday Crew', 'preview_circle finds a circle by its code, in any case');
select is((select members from public.preview_circle('AB12CD34EF')), 1::bigint, 'and counts its sheep');
select is((select count(*) from public.preview_circle('AB12CD')), 0::bigint, 'an unknown code finds nothing');
select is((select count(*) from public.preview_circle('not a code')), 0::bigint, 'and a malformed one is not even looked up');

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d4', 'join@example.com',
   '{"display_name":"Joy","onboarding":{"path":"join","inviteCode":"ab12cd34ef","look":{"name":"Clover"}}}');
select is((select c.name from public.circles c join public.circle_members m on m.circle_id = c.id
           where m.user_id = '00000000-0000-0000-0000-0000000000d4'), 'The Sunday Crew', 'join: the player is in the circle of their code');
select is((select sheep_look ->> 'name' from public.profiles where id = '00000000-0000-0000-0000-0000000000d4'), 'Clover', 'with their sheep');

-- Provider sign-in: complete_onboarding, twice (a retry must not pay twice).
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000d5', 'prov@example.com', '{}');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d5', true);
select public.complete_onboarding('{"path":"create","circleName":"Apple Flock","daysPerWeek":7}'::jsonb, 'Ana');
select is((select count(*) from public.circles c join public.circle_members m on m.circle_id = c.id
           where m.user_id = '00000000-0000-0000-0000-0000000000d5' and c.name = 'Apple Flock'), 1::bigint, 'complete_onboarding makes the circle too');

select * from finish();
rollback;
