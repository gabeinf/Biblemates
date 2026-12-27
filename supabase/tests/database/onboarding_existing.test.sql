-- pgTAP, run by `supabase test db`. complete_onboarding never writes over an account that has played.
begin;
select plan(8);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'solo@example.com',
   '{"display_name":"Ruth","onboarding":{"path":"solo","look":{"name":"Pip"}}}'),
  ('00000000-0000-0000-0000-0000000000e2', 'new@example.com', '{}');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', true);
select public.complete_onboarding('{"path":"create","circleName":"Draft","look":{"name":"Other"}}'::jsonb, 'Draft');
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000e1'), 'Ruth', 'no circle: the name stays');
select is((select sheep_look ->> 'name' from public.profiles where id = '00000000-0000-0000-0000-0000000000e1'), 'Pip', 'and the sheep');
select is((select count(*) from public.circle_members where user_id = '00000000-0000-0000-0000-0000000000e1'), 0::bigint, 'and no circle is made');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e2', true);
select public.complete_onboarding('{"path":"create","circleName":"First","look":{"name":"Fern"}}'::jsonb, 'Ana');
select public.complete_onboarding('{"path":"create","circleName":"Second","look":{"name":"Other"}}'::jsonb, 'Again');
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000e2'), 'Ana', 'a new account gets the draft once');
select is((select sheep_look ->> 'name' from public.profiles where id = '00000000-0000-0000-0000-0000000000e2'), 'Fern', 'with its sheep');
select is((select count(*) from public.circle_members where user_id = '00000000-0000-0000-0000-0000000000e2'), 1::bigint, 'and one circle');

select ok(not has_function_privilege('authenticated', 'public.has_played(uuid)', 'execute'), 'has_played is not callable');
select ok(not has_function_privilege('anon', 'public.complete_onboarding(jsonb, text)', 'execute'), 'signed out cannot complete onboarding');

select * from finish();
rollback;
