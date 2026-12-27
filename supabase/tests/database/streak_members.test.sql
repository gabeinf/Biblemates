-- pgTAP, run by scripts/db-test.sh (or `supabase test db`). Who the circle waits for: from their first study, and not without a
-- subscription. The clock is the test's own.
begin;
select no_plan();

create table public.t_clock (at timestamptz not null);
insert into public.t_clock values ('2027-03-01 12:00+00');
grant select on public.t_clock to public;
create or replace function public.pasture_now() returns timestamptz language sql stable as $$ select at from public.t_clock $$;

create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000d' || lpad(n::text, 4, '0'))::uuid $$;
create function pg_temp.cid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000e' || lpad(n::text, 4, '0'))::uuid $$;
create function pg_temp.clock(t text) returns void language sql as $$ update public.t_clock set at = t::timestamptz $$;
create function pg_temp.pro(n int, ends text) returns void language sql as $$
  select public.apply_revenuecat_event(gen_random_uuid()::text, pg_temp.uid(n), array['pro'], ends::timestamptz, public.pasture_now(), true) $$;
create function pg_temp.study(d text, variadic who int[]) returns void language sql as $$
  insert into public.reading_log (user_id, day, book_id, chapter) select pg_temp.uid(n), d::date, 'JHN', 3 from unnest(who) n $$;
create function pg_temp.open(n int) returns jsonb language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', pg_temp.uid(n)::text, true);
  return public.streak_open('{}');
end $$;
create function pg_temp.short(n int) returns text language sql as $$
  select (o ->> 'n') || ': ' || (o ->> 'in') || ' of ' || (o ->> 'of') || case when (o ->> 'full')::boolean then ', full' else '' end from pg_temp.open(n) o $$;
create function pg_temp.shown(viewer int, n int) returns text language sql as $$
  select 'counts ' || (p ->> 'counts') || ', rest ' || (p ->> 'rest') from jsonb_array_elements(pg_temp.open(viewer) -> 'people') p where p ->> 'id' = pg_temp.uid(n)::text $$;

insert into auth.users (id) select pg_temp.uid(n) from generate_series(1, 9) n;
update public.notification_prefs set timezone = 'UTC';
select pg_temp.pro(n, '2027-12-01') from generate_series(1, 2) n;
insert into public.circles (id, name, created_by) values (pg_temp.cid(1), 'Flock', pg_temp.uid(1));
insert into public.circle_members (circle_id, user_id, joined_at) values
  (pg_temp.cid(1), pg_temp.uid(1), '2027-01-01'), (pg_temp.cid(1), pg_temp.uid(2), '2027-01-01'),
  (pg_temp.cid(1), pg_temp.uid(3), '2027-03-01 09:00+00'), -- never gets past the paywall
  (pg_temp.cid(1), pg_temp.uid(4), '2027-03-01 09:00+00'); -- starts later
select pg_temp.study('2027-03-01', 1, 2);

-- ---------------------------------------------------------------- a friend who never came in
select pg_temp.clock('2027-03-02 12:00+00');
select pg_temp.study('2027-03-02', 1);
select is(pg_temp.short(1), '1: 1 of 2', 'the day after they joined, the circle waits for the one who studies, not for them');
select is(pg_temp.shown(1, 3), 'counts false, rest true', 'they are shown at rest');
select pg_temp.study('2027-03-02', 2);
select is(pg_temp.short(1), '2: 2 of 2, full', 'and the day is complete without them');
select pg_temp.clock('2027-03-04 00:01+00');
select is(pg_temp.open(1) -> 'repair' ->> 'day', '2027-03-03', 'a day the others miss is still missed');
select is((select absent from public.streak_days where gid = pg_temp.cid(1) and day = '2027-03-03'), array[pg_temp.uid(1), pg_temp.uid(2)], 'by them alone');
select set_config('request.jwt.claim.sub', pg_temp.uid(1)::text, true);
insert into public.streak_people (user_id, repairs) values (pg_temp.uid(1), 1) on conflict (user_id) do update set repairs = 1;
select public.repair_streak('2027-03-03');

-- ---------------------------------------------------------------- from the first study
select pg_temp.clock('2027-03-04 12:00+00');
select pg_temp.pro(4, '2027-03-20 10:00+00');
select is(pg_temp.short(1), '2: 0 of 2', 'a subscription alone makes nobody wait');
select pg_temp.study('2027-03-04', 4);
select is(pg_temp.short(1), '2: 1 of 3', 'the first study counts at once');
select pg_temp.study('2027-03-04', 1, 2);
select pg_temp.clock('2027-03-05 12:00+00');
select pg_temp.study('2027-03-05', 1, 2);
select is(pg_temp.short(1), '3: 2 of 3', 'and from the next day the circle waits for them');
select pg_temp.clock('2027-03-06 00:01+00');
select is(pg_temp.open(1) -> 'repair' ->> 'day', '2027-03-05', 'missed is missed');
select set_config('request.jwt.claim.sub', pg_temp.uid(4)::text, true);
insert into public.streak_people (user_id, repairs) values (pg_temp.uid(4), 1) on conflict (user_id) do update set repairs = 1;
select public.repair_streak('2027-03-05');

-- ---------------------------------------------------------------- when it ends
select pg_temp.clock('2027-03-06 08:00+00');
select pg_temp.pro(4, '2027-03-07 10:00+00');
select pg_temp.study('2027-03-06', 1, 2, 4);
select pg_temp.clock('2027-03-07 09:00+00');
select pg_temp.study('2027-03-07', 1, 2);
select is(pg_temp.short(1), '4: 2 of 3', 'until the hour it ends they are waited for');
select pg_temp.clock('2027-03-07 10:30+00');
select is(pg_temp.short(1), '4: 2 of 3', 'and a little longer, while the renewal may be on its way');
select pg_temp.clock('2027-03-07 11:01+00');
select is(pg_temp.short(1), '5: 2 of 2, full', 'then not, also for the day it ended on');
select is(pg_temp.shown(1, 4), 'counts false, rest true', 'they rest');
select pg_temp.clock('2027-03-08 12:00+00');
select pg_temp.study('2027-03-08', 1, 2);
select is(pg_temp.short(1), '6: 2 of 2, full', 'nor afterwards');
select is(public.streak_reminder(pg_temp.uid(4)) ->> 'waiting', 'false', 'and nobody reminds them that the circle waits');
select pg_temp.pro(4, '2027-03-10 10:00+00');
select is(pg_temp.short(1), '6: 2 of 2, full', 'bought again: the day itself is not spoilt');
select pg_temp.clock('2027-03-09 12:00+00');
select pg_temp.study('2027-03-09', 1, 2);
select is(pg_temp.short(1), '6: 2 of 3', 'and from the next one they are waited for again');

-- ---------------------------------------------------------------- the event that takes it away
select public.apply_revenuecat_event('x1', pg_temp.uid(4), array['pro'], '2027-03-09 12:00+00', '2027-03-09 12:00+00', true);
select is(pg_temp.short(1), '7: 2 of 2, full', 'refunded or expired: not waited for from then on');

-- ---------------------------------------------------------------- a circle nobody paid for yet, and a player alone
insert into public.circles (id, name, created_by) values (pg_temp.cid(2), 'New', pg_temp.uid(5));
insert into public.circle_members (circle_id, user_id, joined_at) values (pg_temp.cid(2), pg_temp.uid(5), '2027-03-01'), (pg_temp.cid(2), pg_temp.uid(6), '2027-03-01');
select is(pg_temp.short(5), '0: 0 of 0', 'nobody is waited for');
select pg_temp.pro(7, '2027-03-10 10:00+00');
select pg_temp.study('2027-03-09', 7);
select is(pg_temp.short(7), '1: 1 of 1, full', 'alone: my own first day');
select pg_temp.clock('2027-03-13 12:00+00');
select is(pg_temp.short(7), '1: 0 of 0', 'and the days without a subscription do not end my streak');
select pg_temp.pro(7, '2027-04-09 10:00+00');
select pg_temp.study('2027-03-13', 7);
select is(pg_temp.short(7), '2: 1 of 1, full', 'it goes on where it was');

-- ---------------------------------------------------------------- an end just before midnight, heard after it
select pg_temp.clock('2027-05-01 23:00+00');
select pg_temp.pro(8, '2027-05-02 23:30+00');
select pg_temp.clock('2027-05-02 23:45+00');
select ok(public.had_pro(pg_temp.uid(8), '2027-05-02'), 'today has its hour more');
select pg_temp.clock('2027-05-03 00:05+00');
select ok(not public.had_pro(pg_temp.uid(8), '2027-05-02'), 'yesterday has not, so nobody is held to it');

-- ---------------------------------------------------------------- who may ask
select ok(not has_function_privilege(r, f, 'execute'), f || ' is not for ' || r)
  from unnest(array['anon', 'authenticated']) r, unnest(array['public.had_pro(uuid, date)', 'public.streak_day(uuid, date)']) f;

select * from finish();
rollback;
