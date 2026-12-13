-- pgTAP, run by `supabase test db`. Mirrors apps/mobile/src/lib/streak.test.ts case for case.
begin;
select plan(6);

insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a1');
insert into public.studies (id, slug, title, description, total_days)
  values ('00000000-0000-0000-0000-0000000000b1', 'streak-test', 'T', 'T', 30);
insert into public.circles (id, name, created_by)
  values ('00000000-0000-0000-0000-0000000000c1', 'C', '00000000-0000-0000-0000-0000000000a1');
insert into public.circle_studies (id, circle_id, study_id, started_on)
  values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', '2026-10-01');
-- handle_new_user already created the prefs row.
update public.notification_prefs set timezone = 'UTC' where user_id = '00000000-0000-0000-0000-0000000000a1';

create function pg_temp.done(days text[]) returns void language sql as $$
  insert into public.day_completions (user_id, circle_study_id, day_number, completed_at)
  select '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000d1', row_number() over (), (d || 'T12:00:00Z')::timestamptz
  from unnest(days) d
$$;
create function pg_temp.streak(today date) returns int language sql as $$
  select public.current_streak('00000000-0000-0000-0000-0000000000a1', today)
$$;

select is(pg_temp.streak('2026-11-20'), 0, 'no completions');

select pg_temp.done(array['2026-11-18', '2026-11-19', '2026-11-20']);
select is(pg_temp.streak('2026-11-20'), 3, 'consecutive days ending today');
select is(pg_temp.streak('2026-11-21'), 3, 'yesterday still counts');
select is(pg_temp.streak('2026-11-22'), 0, 'two days ago does not');

delete from public.day_completions;
select pg_temp.done(array['2026-11-20', '2026-11-20', '2026-11-18']);
select is(pg_temp.streak('2026-11-20'), 1, 'gap breaks the run');

delete from public.day_completions;
select pg_temp.done(array['2026-10-31', '2026-11-01']);
select is(pg_temp.streak('2026-11-01'), 2, 'crosses a month boundary');

select * from finish();
rollback;
