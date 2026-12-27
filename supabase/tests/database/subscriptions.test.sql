-- pgTAP, run by `supabase test db`. What the RevenueCat webhook writes: a sandbox (TestFlight) purchase counts and says so, its end turns
-- Pro off and leaves it buyable, and nobody but the webhook writes.
begin;
select plan(32);

create function pg_temp.id(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000090' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.row_of(n int) returns text language sql as $$
  select active || ' ' || sandbox from public.subscriptions where user_id = pg_temp.id(n) and entitlement = 'pro' $$;
create function pg_temp.event(e text, n int, ends interval, at interval, test boolean) returns boolean language sql as $$
  select public.apply_revenuecat_event(e, pg_temp.id(n), array['pro'], now() + ends, now() + at, test) $$;
insert into auth.users (id, email) select pg_temp.id(n), 's' || n || '@example.com' from generate_series(1, 3) n;

-- ---------------------------------------------------------------- a tester: buys, renews, ends, buys again
select ok(pg_temp.event('a1', 1, '1 day', '0', true), 'a sandbox purchase is written');
select is(pg_temp.row_of(1), 'true true', 'it is on, and says it is a test');
select ok(not pg_temp.event('a1', 1, '-1 day', '0', true), 'the same event again is a duplicate');
select is(pg_temp.row_of(1), 'true true', 'and changes nothing');
select pg_temp.event('a2', 1, '2 days', '1 day', true);
select is((select expires_at from public.subscriptions where user_id = pg_temp.id(1)), now() + interval '2 days', 'it renews');
select pg_temp.event('a3', 1, '2 days', '2 days', true);
select is(pg_temp.row_of(1), 'false true', 'its end turns it off');
select pg_temp.event('a4', 1, '4 days', '3 days', true);
select is(pg_temp.row_of(1), 'true true', 'and it can be bought again');

-- ---------------------------------------------------------------- the real thing beside a test
select pg_temp.event('b1', 1, '1 year', '3 days 1 hour', false);
select is(pg_temp.row_of(1), 'true false', 'a real purchase takes the place of a test');
select ok(pg_temp.event('b2', 1, '4 days', '4 days', true), 'the end of the test is taken in');
select is(pg_temp.row_of(1), 'true false', 'and does not end what is paid for');
select pg_temp.event('b3', 1, '1 year', '1 year', false);
select is(pg_temp.row_of(1), 'false false', 'its own end does');
select pg_temp.event('b4', 1, '1 year 2 days', '1 year 1 day', true);
select is(pg_temp.row_of(1), 'true true', 'after which a test counts again');

-- ---------------------------------------------------------------- the webhook that does not know the argument yet
select ok(public.apply_revenuecat_event(p_event_id => 'c1', p_user_id => pg_temp.id(2), p_entitlements => array['pro'],
  p_expires_at => now() + interval '1 day', p_event_at => now()), 'the older webhook still works');
select is(pg_temp.row_of(2), 'true false', 'and writes a real purchase');

-- ---------------------------------------------------------------- a gift for good
select ok(public.apply_revenuecat_event('d1', pg_temp.id(3), array['pro'], null, now(), false), 'a gift without an end is written');
select is(pg_temp.row_of(3), 'true false', 'and is on');
select pg_temp.event('d2', 3, '1 day', '1 day', true);
select is(pg_temp.row_of(3), 'true false', 'the end of a test does not end it');
select pg_temp.event('d3', 3, '2 days', '2 days', false);
select is(pg_temp.row_of(3), 'false false', 'taking it back does');

-- a gift beside a purchase, under its own name
select pg_temp.event('d4', 3, '1 year', '3 days', false);
select ok(public.apply_revenuecat_event('d5', pg_temp.id(3), array['pro:gift'], now() + interval '5 days', now() + interval '4 days', false), 'a week as a gift');
select is(pg_temp.row_of(3) || ' ' || (select expires_at > now() + interval '300 days' from public.subscriptions where user_id = pg_temp.id(3) and entitlement = 'pro'),
  'true false true', 'does not shorten the year they paid for');

-- ---------------------------------------------------------------- moved to another account
insert into auth.users (id, email) select pg_temp.id(n), 's' || n || '@example.com' from generate_series(4, 5) n;
select pg_temp.event('e1', 4, '1 day', '0', true);
select ok(public.transfer_subscriptions('e2', array[pg_temp.id(4)], pg_temp.id(5), now() + interval '1 hour'), 'a subscription moves');
select is(pg_temp.row_of(5), 'true true', 'to the new account, still a test');
select is(pg_temp.row_of(4), 'false true', 'and away from the old one');
select ok(not public.transfer_subscriptions('e2', array[pg_temp.id(5)], pg_temp.id(4), now()), 'once');
select pg_temp.event('e3', 5, '2 days', '1 day', true);
select is(pg_temp.row_of(5), 'true true', 'it goes on renewing there');
select is((select expires_at from public.subscriptions where user_id = pg_temp.id(5)), now() + interval '2 days', 'to the new end');

-- ---------------------------------------------------------------- who may
select ok(not has_function_privilege(r, 'public.transfer_subscriptions(text, uuid[], uuid, timestamptz)', 'execute'), r || ' cannot move one')
  from unnest(array['anon', 'authenticated']) r;
select ok(not has_function_privilege(r, 'public.apply_revenuecat_event(text, uuid, text[], timestamptz, timestamptz, boolean)', 'execute'), r || ' cannot call it')
  from unnest(array['anon', 'authenticated']) r;
select set_config('request.jwt.claim.sub', pg_temp.id(2)::text, true), set_config('request.jwt.claim.role', 'authenticated', true);
set local role authenticated;
select is((select count(*) from public.subscriptions), 1::bigint, 'a player reads their own row only');
with x as (update public.subscriptions set active = true, sandbox = false returning 1) select is((select count(*) from x), 0::bigint, 'and writes none');
reset role;

select * from finish();
rollback;
