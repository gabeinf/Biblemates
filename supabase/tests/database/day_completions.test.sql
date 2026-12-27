-- pgTAP, run by `supabase test db`. Client inserts are validated; completed_at is server time.
begin;
select plan(9);

insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a2');
insert into public.studies (id, slug, title, description, total_days)
  values ('00000000-0000-0000-0000-0000000000b2', 'guard-test', 'T', 'T', 10);
insert into public.study_days (study_id, day_number, title, book_id, chapter, question)
  select '00000000-0000-0000-0000-0000000000b2', n, 'D' || n, 'JHN', 1, 'Q' from generate_series(1, 10) n;
update public.studies set status = 'published' where slug = 'guard-test';
insert into public.circles (id, name, created_by)
  values ('00000000-0000-0000-0000-0000000000c2', 'C', '00000000-0000-0000-0000-0000000000a2');
insert into public.circle_members (circle_id, user_id, role)
  values ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a2', 'owner');
update public.notification_prefs set timezone = 'UTC' where user_id = '00000000-0000-0000-0000-0000000000a2';
-- Started yesterday (UTC): day 2 is today, day 3 is the one-day slack, day 4+ is not open.
insert into public.circle_studies (id, circle_id, study_id, started_on)
  values ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c2',
          '00000000-0000-0000-0000-0000000000b2', (now() at time zone 'UTC')::date - 1);

-- Act as the signed-in user, as PostgREST does.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);

create function pg_temp.complete(d int, at timestamptz default now()) returns void language sql as $$
  insert into public.day_completions (circle_study_id, day_number, completed_at)
  values ('00000000-0000-0000-0000-0000000000d2', d, at)
  on conflict do nothing -- what the client's upsert(ignoreDuplicates) sends
$$;

select lives_ok($$select pg_temp.complete(1)$$, 'a past day is accepted');
select lives_ok($$select pg_temp.complete(2)$$, 'today is accepted');
select throws_ok($$select pg_temp.complete(0)$$, '23514', null, 'day 0 is rejected');
select throws_ok($$select pg_temp.complete(11)$$, '23514', null, 'a day past the study is rejected');
select throws_ok($$select pg_temp.complete(5)$$, '23514', null, 'a day that is not open yet is rejected');

select pg_temp.complete(3, now() - interval '30 days');
select ok(
  (select abs(extract(epoch from now() - completed_at)) < 5 from public.day_completions where day_number = 3),
  'forged past completed_at is replaced by server time');

select pg_temp.complete(1, now() + interval '30 days'); -- replay of a done day: no-op
select is(
  (select count(*)::int from public.day_completions where day_number = 1), 1, 'replayed check-in is accepted without a duplicate');

select is(public.current_streak(), 1, 'forged old completed_at does not extend the streak');

reset role;
select is(
  (select count(*)::int from public.pasture_gifts where user_id = '00000000-0000-0000-0000-0000000000a2'), 0,
  'study days give nothing: the time spent reading does');

select * from finish();
rollback;
