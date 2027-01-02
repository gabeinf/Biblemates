-- pgTAP, run by scripts/db-test.sh. Who is told what, and how often: a flame, the whole circle, a prayer with its tag; and the phone that
-- changes hands. Each push is one `activity` row; the words are in supabase/functions/_shared/words.ts. The clock is the test's own.
begin;
select no_plan();
select is((select goals #> '{pray,session,steps,1,opts}' from public.content_daily where day = '2027-01-04'),
  '["Healing", "Strength", "Wisdom", "Guidance", "Peace", "Joy"]', 'the example day asks with the same words');

create table public.t_clock (at timestamptz not null);
insert into public.t_clock values ('2027-03-01 12:00+00');
grant select on public.t_clock to public;
create or replace function public.pasture_now() returns timestamptz language sql stable as $$ select at from public.t_clock $$;

create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000b' || lpad(n::text, 4, '0'))::uuid $$;
create function pg_temp.cid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000d' || lpad(n::text, 4, '0'))::uuid $$;
create function pg_temp.clock(t text) returns void language sql as $$ update public.t_clock set at = t::timestamptz $$;
create function pg_temp.as_user(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.uid(n)::text, true) $$;
create function pg_temp.circle(c int, a int, b int, joined text default '2027-01-01') returns void language plpgsql as $$
begin
  insert into auth.users (id) select pg_temp.uid(n) from generate_series(a, b) n;
  insert into public.subscriptions (user_id, entitlement, active) select pg_temp.uid(n), 'pro', true from generate_series(a, b) n;
  update public.notification_prefs set timezone = 'UTC';
  insert into public.circles (id, name, created_by) values (pg_temp.cid(c), 'C' || c, pg_temp.uid(a));
  insert into public.circle_members (circle_id, user_id, joined_at) select pg_temp.cid(c), pg_temp.uid(n), joined::timestamptz from generate_series(a, b) n;
end $$;
create function pg_temp.study(n int, d text, chapter int default 3) returns void language sql as $$
  insert into public.reading_log (user_id, day, book_id, chapter) values (pg_temp.uid(n), d::date, 'JHN', chapter) $$;
/* The flames of a circle's day, as 'kind:who'. */
create function pg_temp.told(c int, d text) returns text[] language sql as $$
  select coalesce(array_agg(kind || ':' || right(actor_id::text, 2)::int order by kind desc, actor_id), '{}') from public.activity
   where circle_id = pg_temp.cid(c) and kind in ('lit', 'all_in') and meta ->> 'day' = d $$;

-- ---------------------------------------------------------------- a flame, and the whole circle
select pg_temp.circle(1, 1, 3);
select pg_temp.circle(2, 11, 16);
select pg_temp.circle(3, 21, 21);
select pg_temp.study(n, '2027-03-01') from unnest(array[1, 2]) n;
select is(pg_temp.told(1, '2027-03-01'), array['lit:1', 'all_in:2'], 'nobody waits for somebody who never studied: two of three are everyone');
select pg_temp.study(3, '2027-03-01');
select is(pg_temp.told(1, '2027-03-01'), array['lit:1', 'lit:3', 'all_in:2'], 'whoever comes after that is one more flame, and everyone is in only once');

select pg_temp.clock('2027-03-02 12:00+00');
select pg_temp.study(1, '2027-03-02');
select pg_temp.study(1, '2027-03-02', 4);
insert into public.daily_goal_completions (user_id, day, goal_key) values (pg_temp.uid(1), '2027-03-02', 'love');
select is(pg_temp.told(1, '2027-03-02'), array['lit:1'], 'only the first thing of the day lights it');
select pg_temp.study(2, '2027-03-02');
select is(pg_temp.told(1, '2027-03-02'), array['lit:1', 'lit:2'], 'two of three are not everyone');
select pg_temp.study(3, '2027-03-02');
select is(pg_temp.told(1, '2027-03-02'), array['lit:1', 'lit:2', 'all_in:3'], 'the last one in is told as everyone, not twice');
select is((select count(*)::int from public.activity where kind in ('lit', 'all_in') and target_user_id is not null), 0, 'to the circle, not to one');
select ok(not exists (select 1 from public.activity where kind in ('lit', 'all_in') and (created_at at time zone 'UTC')::time <> '12:00'),
  'the row does not say when somebody studied');

select is(pg_temp.told(2, '2027-03-02'), '{}'::text[], 'another circle hears nothing');
select pg_temp.study(n, '2027-03-01') from generate_series(11, 16) n;
select pg_temp.study(n, '2027-03-02') from generate_series(11, 15) n;
select is(pg_temp.told(2, '2027-03-02'), array['lit:11', 'lit:12', 'lit:13'], 'three flames a day at most');
select pg_temp.study(16, '2027-03-02');
select is(pg_temp.told(2, '2027-03-02'), array['lit:11', 'lit:12', 'lit:13', 'all_in:16'], 'and everyone being in on top');

select pg_temp.study(21, '2027-03-02');
select is(pg_temp.told(3, '2027-03-02'), array['lit:21'], 'one person alone is never everyone');

select pg_temp.clock('2027-03-05 12:00+00');
select pg_temp.study(1, '2027-03-04');
select is(pg_temp.told(1, '2027-03-04'), array['lit:1'], 'yesterday, finished offline, is told');
select pg_temp.study(1, '2027-03-03');
select is(pg_temp.told(1, '2027-03-03'), '{}'::text[], 'the day before it is not');

-- somebody who joined today is not "in" before they are
select pg_temp.circle(4, 31, 33, '2027-03-05');
select pg_temp.study(n, '2027-03-05') from unnest(array[31, 32]) n;
select is(pg_temp.told(4, '2027-03-05'), array['lit:31', 'lit:32'], 'a first day waits for everyone who came');
select pg_temp.study(33, '2027-03-05');
select is(pg_temp.told(4, '2027-03-05'), array['lit:31', 'lit:32', 'all_in:33'], 'and is told when they are in');

-- ---------------------------------------------------------------- the reading and the flame are one act
insert into public.studies (id, slug, title, description, total_days) values (pg_temp.cid(90), 'push-test', 'Push test', '', 7);
insert into public.circle_studies (id, circle_id, study_id, started_on) values (pg_temp.cid(91), pg_temp.cid(1), pg_temp.cid(90), '2027-03-01');
select pg_temp.clock('2027-03-06 12:00+00');
create function pg_temp.quiet(n int) returns text language sql as $$
  select meta ->> 'quiet' from public.activity where kind = 'completed_reading' and actor_id = pg_temp.uid(n) $$;
insert into public.day_completions (circle_study_id, user_id, day_number, completed_at) values (pg_temp.cid(91), pg_temp.uid(1), 1, pasture_now());
select is(pg_temp.told(1, '2027-03-06'), array['lit:1'], 'the reading lit the flame');
select is(pg_temp.quiet(1), 'true', 'so the reading is not pushed as well');
select pg_temp.study(2, '2027-03-06');
select pg_temp.clock('2027-03-06 15:00+00');
insert into public.day_completions (circle_study_id, user_id, day_number, completed_at) values (pg_temp.cid(91), pg_temp.uid(2), 1, pasture_now());
select is(pg_temp.quiet(2), 'false', 'a reading hours after the flame is pushed');

-- ---------------------------------------------------------------- a prayer with a tag
-- complete_guided_session() checks the day by the server's own clock
update public.t_clock set at = now();
create function pg_temp.pray(who int, whom int, session text, ago int, ctx jsonb) returns text language plpgsql as $$
begin
  perform pg_temp.as_user(who);
  return public.complete_guided_session((now() at time zone 'UTC')::date - ago, session, ctx || jsonb_build_object('whoId', pg_temp.uid(whom))) ->> 'inserted';
end $$;
/* What `whom` was told of prayers, newest day first: tag, or '-' for none, and '!' when it is not pushed. */
create function pg_temp.prayers(whom int) returns text[] language sql as $$
  select coalesce(array_agg(coalesce(meta ->> 'tag', '-') || case when meta ? 'quiet' then '!' else '' end order by meta ->> 'day' desc), '{}')
    from public.activity where kind = 'encouraged' and target_user_id = pg_temp.uid(whom) $$;

select is(pg_temp.pray(1, 2, 'pray', 0, '{"ask": "Healing", "askId": "healing"}'), 'true', 'a prayer for a friend');
select is(pg_temp.prayers(2), array['healing'], 'the friend is told, with the tag');
select is((select tag from public.encouragements where to_user = pg_temp.uid(2)), 'healing', 'and it is on the encouragement');
select is(pg_temp.prayers(1) || pg_temp.prayers(3), '{}'::text[], 'nobody else is');
select pg_temp.pray(1, 2, 'qc', 0, '{"ask": "Joy"}');
select is(pg_temp.prayers(2), array['healing'], 'a second prayer that day is not told again');
select pg_temp.pray(1, 2, 'qc', 1, '{"ask": "Peace"}');
select is(pg_temp.prayers(2), array['healing', 'peace'], 'another day is; the word of an older app is a tag');
select pg_temp.pray(1, 2, 'qc', 2, '{"ask": "Money", "askId": "money"}');
select is(pg_temp.prayers(2), array['healing', 'peace', '-!'], 'a tag that is not on the list is none, and the day before yesterday is not pushed');
select pg_temp.pray(3, 2, 'pray', 0, '{}');
select is(cardinality(pg_temp.prayers(2)), 4, 'another friend''s prayer is their own');

select pg_temp.pray(1, 11, 'pray', 1, '{"askId": "joy"}');
select is(pg_temp.prayers(11), '{}'::text[], 'not across circles');
select pg_temp.pray(3, 3, 'pray', 1, '{"askId": "joy"}');
select is(pg_temp.prayers(3), '{}'::text[], 'not to oneself');

-- their request had my prayer yesterday: today's is told all the same. "I prayed" on the wall has no tag, and takes one that follows
insert into public.prayer_requests (id, circle_id, user_id, body) values (pg_temp.cid(92), pg_temp.cid(2), pg_temp.uid(12), 'Exam');
select pg_temp.pray(11, 12, 'pray', 1, '{"askId": "wisdom"}');
select pg_temp.as_user(11);
select is(public.pray_for_request(pg_temp.cid(92)) ->> 'inserted', 'false', 'one prayer on a request, ever');
select pg_temp.pray(11, 12, 'pray', 0, '{"askId": "guidance"}');
select is(pg_temp.prayers(12), array['guidance', 'wisdom'], 'and still one told each day');
select pg_temp.as_user(13);
select public.pray_for_request(pg_temp.cid(92));
select is((select meta ? 'tag' from public.activity where kind = 'encouraged' and actor_id = pg_temp.uid(13)), false, 'the wall has no tag');
select pg_temp.pray(13, 12, 'pray', 0, '{"askId": "strength"}');
select is((select array_agg(meta ->> 'tag') from public.activity where kind = 'encouraged' and actor_id = pg_temp.uid(13)), array['strength'],
  'a tag that follows is added to the one row');

-- ---------------------------------------------------------------- the news: only mine, and nothing an older app has no words for
select pg_temp.as_user(2);
select is((select array_agg(i ->> 'tag' order by i ->> 'tag') from jsonb_array_elements(public.circle_feed() -> 'mine') i where i ->> 'kind' = 'prayed'),
  array['healing', 'peace', null, null], 'I see who prayed for me, pushed or not');
select ok(not exists (select 1 from jsonb_array_elements(public.circle_feed() -> 'items') i
  where i ->> 'kind' not in ('studied', 'lit', 'repaired', 'plan', 'joined', 'prayer', 'praise', 'note')), 'items has only the kinds of before');
select pg_temp.as_user(3);
select is(public.circle_feed() -> 'mine', '[]', 'others do not see it');
insert into public.circle_bleats (from_user, to_user, circle_id, day) values (pg_temp.uid(1), pg_temp.uid(3), pg_temp.cid(1), current_date);
select is(public.circle_feed() -> 'mine' -> 0 ->> 'kind', 'nudged', 'a nudge lost to quiet hours is there');

-- ---------------------------------------------------------------- the phone that changes hands
set local role authenticated;
select pg_temp.as_user(1);
insert into public.push_tokens (token, platform) values ('tok', 'ios');
insert into public.push_tokens (token, platform) values ('tok', 'ios') on conflict (token) do update set updated_at = now();
select is((select count(*)::int from public.push_tokens), 1, 'the same player again keeps the row');
select pg_temp.as_user(2);
insert into public.push_tokens (token, platform) values ('tok', 'ios')
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
select is((select count(*)::int from public.push_tokens), 1, 'the next player on the phone has it');
select throws_ok('select * from public.push_log', '42501', null, 'what became of a push is not for players');
reset role;
select is((select array_agg(user_id) from public.push_tokens), array[pg_temp.uid(2)], 'and the one before no longer does');

select * from finish();
rollback;
