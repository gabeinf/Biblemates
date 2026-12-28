#!/usr/bin/env bash
# Concurrency check for the Circle writes and the gifts for the farm (run by scripts/db-test.sh, which sets PSQL_Q to a psql on the test database).
# Many sessions race: two members study 10 times each and send the same minutes of reading from ten phones, and 10 sessions pray for the same request.
# Ten phones collect the same gift, ten take a different free thing to wear, and ten claim the same finished week. Two walk the stops that reach a level of the season's shared goal, and each collects a stop on ten phones. Two members finish the circle's day at once, and it counts once. Then two pay for the same repair on ten phones each: one of them pays, once. Then ten people take the one free seat of a circle. Last, all of its six leave but one, at once, the owner among them: the one who stays owns it. And ten phones of a circle whose study is long over ask for the next one: it begins once. And goals arrive as a session and as a goal at once: neither is refused.
set -euo pipefail
Q="${PSQL_Q:?run through scripts/db-test.sh}"
$Q -v ON_ERROR_STOP=1 <<'SQL' >/dev/null
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000b1'), ('00000000-0000-0000-0000-0000000000b2'), ('00000000-0000-0000-0000-0000000000b3');
insert into public.circles (id, name, created_by) values ('00000000-0000-0000-0000-0000000000d1', 'Race', '00000000-0000-0000-0000-0000000000b1');
insert into public.circle_members (circle_id, user_id) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b3');
insert into public.prayer_requests (id, circle_id, user_id, body) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b3', 'race');
insert into public.pasture_gifts (user_id, source, ref, contents) values ('00000000-0000-0000-0000-0000000000b3', 'quest', 'purse', '{"coins": 50}');
insert into public.pasture_farms (user_id, tz, farm_day) select id, 'UTC', public.pasture_day('UTC') from auth.users where id::text like '%0b_';
insert into public.guided_session_completions (user_id, session_id, day, created_at)
  select '00000000-0000-0000-0000-0000000000b3', s, public.quest_week((now() at time zone 'UTC')::date, now(), 'UTC') - n, now()
  from generate_series(1, 5) n, unnest(array['q0', 'qc']) s;
insert into public.content_weekly (week, status, quests) select public.quest_week((now() at time zone 'UTC')::date, now(), 'UTC') + n, 'published',
  '[{"kind": "read-word", "target": 5, "title": "Read"}, {"kind": "pray", "target": 3, "title": "Pray"}, {"kind": "circle-fire", "target": 5, "title": "Fire"}]'
  from unnest(array[-7, 0]) n;
delete from public.seasons;
insert into public.seasons (status, id, title, starts, ends, stops, rewards, levels) values ('published', 'race', 'Race', now() - interval '1 hour', now() + interval '1 day', 1,
  '[{"coins": 20}]', '[{"need": 2, "gift": {"coins": 50}}]');
-- publishing it counted b3's days of last week, on some days of the week: the race starts at zero
delete from public.season_walks;
update public.season_totals set walked = 0;
update public.notification_prefs set timezone = 'UTC';
-- the streak waits for b1 and b2 only: b3 comes in later, and today is the day that is still open
update public.circle_members set joined_at = now() - interval '2 days' where user_id::text not like '%0b3';
insert into public.studied_days select id, current_date - 1 from auth.users where id::text like '%0b_' on conflict do nothing;
delete from public.streak_days;
update public.streaks set base = 5, n = 5, mended = 5, through = current_date - 1, started = current_date - 9 where circle_id is not null;
SQL
call() { # call <user suffix> <sql>
  $Q -t -A -c "select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b$1', false)" -c "$2" | tail -1
}
OUT="$(mktemp -d)"
for i in $(seq 1 10); do
  for u in 1 2; do call $u "select public.reading_tick((now() at time zone 'UTC')::date, '[[600, 400]]') ->> 'gave'" > "$OUT/read-$u-$i" & done
  for u in 1 2; do call $u "select public.complete_guided_session(current_date, 'q1') ->> 'seeds'" > "$OUT/sess-$u-$i" & done
  call 3 "select public.pasture_commit(0, jsonb_build_object('day', 1, 'fd', public.pasture_day('UTC'), 'ch', 1, 'coins', 70, 'earned', 0),
    '[{\"t\": \"gift\", \"d\": 1, \"id\": \"purse\", \"c\": 50}]') ->> 'ok'" > "$OUT/gift-$i" &
  wear=(hat:beanie neck:bow glasses:round neck:bandana)
  call 2 "select public.pasture_commit(0, jsonb_build_object('day', 1, 'fd', public.pasture_day('UTC'), 'ch', 1, 'coins', 20, 'earned', 0),
    '[{\"t\": \"wear\", \"d\": 1, \"k\": \"${wear[$((i % 4))]}\", \"c\": 0}]') ->> 'ok'" > "$OUT/wear-$i" &
  call 3 "select public.claim_weekly_quests() ->> 'week'" > "$OUT/week-$i" &
  call $((i % 2 + 1)) "select public.pray_for_request('00000000-0000-0000-0000-00000000e001') ->> 'inserted'" > "$OUT/pray-$i" &
done
wait
for i in $(seq 1 10); do
  for u in 1 2; do call $u "select public.season_collect('race', 1) -> 'got'" > "$OUT/stop-$u-$i" & done
  for u in 1 2; do call $u "select public.season_open() ->> 'total'" > "$OUT/road-$u-$i" & done
done
wait
# yesterday goes missing, and both have the coins
$Q -v ON_ERROR_STOP=1 <<'SQL' >/dev/null
update public.streaks set base = 5, through = current_date - 2 where circle_id is not null;
insert into public.streak_days (gid, day, state, absent, stake) select gid, current_date - 1, 'missed', array[gen_random_uuid()], 5 from public.streaks where circle_id is not null
  on conflict (gid, day) do update set state = 'missed', absent = excluded.absent, stake = 5;
update public.pasture_farms set coins = 500, rev = 0 where user_id::text not like '%0b3';
SQL
for i in $(seq 1 10); do
  for u in 1 2; do call $u "select public.pasture_commit(0, jsonb_build_object('day', 1, 'fd', public.pasture_day('UTC'), 'ch', 1, 'coins', 200, 'earned', 0),
    jsonb_build_array(jsonb_build_object('t', 'repair', 'd', 1, 'id', current_date - 1, 'c', 300))) ->> 'ok'" > "$OUT/mend-$u-$i" 2>&1 & done
done
wait
$Q -v ON_ERROR_STOP=1 <<'SQL' >/dev/null
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000' || p || n)::uuid from unnest(array['e1', 'e2', 'e3', 'e4', 'e5', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9', 'ba', 'bb', 'bc', 'bd']) p(p), (values ('')) v(n);
insert into public.circles (id, name, created_by, invite_code) values ('00000000-0000-0000-0000-0000000000d2', 'One seat', '00000000-0000-0000-0000-0000000000e1', 'ABCDEF0001');
insert into public.circle_members (circle_id, user_id) select '00000000-0000-0000-0000-0000000000d2', id from auth.users where id::text like '%0e_';
SQL
for u in 4 5 6 7 8 9 a b c d; do call $u "select public.join_circle('ABCDEF0001') ->> 'name'" > "$OUT/seat-$u" 2>&1 & done
wait
seats="$($Q -t -A -c "select count(*) from public.circle_members where circle_id = '00000000-0000-0000-0000-0000000000d2'")"
sat="$(cat "$OUT"/seat-* | grep -c '^One seat$' || true)"
refused="$(cat "$OUT"/seat-* | grep -c 'This circle is full' || true)"
gone="$($Q -t -A -c "select string_agg(right(user_id::text, 1), ' ' order by joined_at, user_id) from public.circle_members where circle_id = '00000000-0000-0000-0000-0000000000d2'")"
for u in ${gone% *}; do
  $Q -t -A -c "select set_config('request.jwt.claim.sub', user_id::text, false) from public.circle_members where circle_id = '00000000-0000-0000-0000-0000000000d2' and right(user_id::text, 1) = '$u'" -c "select public.leave_circle()" > "$OUT/leave-$u" 2>&1 &
done
wait
left="$($Q -t -A -c "select string_agg(m.role || (m.user_id = c.created_by), ' ') from public.circle_members m join public.circles c on c.id = circle_id where circle_id = '00000000-0000-0000-0000-0000000000d2'")"
$Q -v ON_ERROR_STOP=1 <<'SQL' >/dev/null
insert into public.studies (slug, title, description, total_days) values ('race-a', 'Race A', 'A', 1), ('race-b', 'Race B', 'B', 1);
insert into public.study_days (study_id, day_number, title, book_id, chapter, question) select id, 1, 'D', 'JHN', 1, 'Q' from public.studies where slug like 'race-%';
update public.studies set status = 'published' where slug like 'race-%';
insert into public.circle_studies (circle_id, study_id, started_on, created_at)
  select '00000000-0000-0000-0000-0000000000d1', id, current_date - 30, now() - interval '30 days' from public.studies where slug = 'race-a';
SQL
for i in $(seq 1 10); do call $((i % 2 + 1)) "select public.keep_circle_study()" > "$OUT/next-$i" & done
wait
next="$(cat "$OUT"/next-* | grep -c '^t$' || true) $($Q -t -A -c "select string_agg(s.slug, ' ' order by c.created_at) from public.circle_studies c join public.studies s on s.id = c.study_id where circle_id = '00000000-0000-0000-0000-0000000000d1'")"
streak="$($Q -t -A -c "select n || ' ' || (select string_agg(state, ' ' order by day) from public.streak_days d where d.gid = s.gid) || ' ' ||
  (select string_agg(coins::text, ' ' order by coins) from public.pasture_farms where user_id::text not like '%0b3') from public.streaks s where circle_id = '00000000-0000-0000-0000-0000000000d1'")"
mended="$(cat "$OUT"/mend-* | grep -c '^true$' || true)"
season="$($Q -t -A -c "select (select walked from public.season_totals) || ' ' ||
  string_agg(right(user_id::text, 1) || ref, ' ' order by user_id, ref) from public.pasture_gifts where source = 'season'")"
rows="$($Q -t -A -c "select count(*) from public.circle_fire_lights where circle_id = '00000000-0000-0000-0000-0000000000d1' and day = current_date")"
prayers="$($Q -t -A -c "select count(*) from public.encouragements where prayer_request_id = '00000000-0000-0000-0000-00000000e001'")"
pray_true="$(cat "$OUT"/pray-* | grep -c true || true)"
paid="$($Q -t -A -c "select count(*) from public.pasture_gifts where source = 'reading'")"
read_paid="$(cat "$OUT"/read-* | grep -c '^1$' || true)"
sess_rows="$($Q -t -A -c "select count(*) from public.guided_session_completions where session_id = 'q1'")"
sess_paid="$($Q -t -A -c "select count(*) from public.pasture_gifts where source = 'session' and ref like '%:q1'")"
sess_calls="$(cat "$OUT"/sess-* | grep -c '^1$' || true)"
coins="$($Q -t -A -c "select coins from public.pasture_farms where user_id = '00000000-0000-0000-0000-0000000000b3'")"
collected="$(cat "$OUT"/gift-* | grep -c true || true)"
worn="$($Q -t -A -c "select count(*) from public.sheep_clothes where source = 'gift'")"
took="$(cat "$OUT"/wear-* | grep -c true || true)"
weekly="$($Q -t -A -c "select string_agg(contents::text, ' ' order by ref) from public.pasture_gifts where source = 'weekly'")"
# the app sends a finished goal as a session and as a goal at the same time
for i in 0 1 2; do
  for u in 1 2; do for g in pray love read; do
    call $u "select public.complete_guided_session(current_date - $i, '$g') ->> 'seeds'" > "$OUT/both-$u-$g-$i-s" 2>&1 &
    call $u "select public.complete_daily_goal(current_date - $i, '$g')" > "$OUT/both-$u-$g-$i-g" 2>&1 &
  done; done
  wait
done
both="$(cat "$OUT"/both-* | grep -c '^1$' || true) $(cat "$OUT"/both-* | grep -vcE '^[01]$' || true)"
echo "season: $season (want 2 stops, then for each of the two one stop and one level)"
echo "gift collected by $collected of 10 phones (want 1), coins=$coins (want 70), weekly gifts: $weekly (want five mixed twice and one rich)"
echo "free clothes=$worn, taken by $took of 10 phones (want 1 / 1)"
echo "session rows=$sess_rows (want 2), gifts=$sess_paid (want 2), calls that paid: $sess_calls (want 2)"
read_secs="$($Q -t -A -c "select sum(public.span_secs(spans))::int from public.reading_days")"
echo "reading payments=$paid (want 2), calls that paid: $read_paid (want 2), seconds: $read_secs (want about 200 each)"
echo "streak: $streak (want 6, a repaired and a complete day, and one of two purses lighter), saves that paid: $mended (want 1)"
echo "the last seat: $seats members (want 6), taken by $sat of 10 (want 1), told it is full: $refused (want 9)"
echo "after five of six left at once: $left (want ownertrue)"
echo "the next study: $next (want 1 race-a race-b)"
echo "a goal sent twice at once: $both (want 18 paid and 0 errors)"
echo "fire rows=$rows (want 2), prayer rows=$prayers, pray inserted=true: $pray_true (want = prayer rows, max 2)"
[ "$both" = "18 0" ] && [ "$next" = "1 race-a race-b" ] && [ "$seats $sat $refused" = "6 1 9" ] && [ "$left" = ownertrue ] && [ "$season" = "2 1season:race:1 1season:race:goal:1 2season:race:1 2season:race:goal:1" ] && [ "$worn" = 1 ] && [ "$took" = 1 ] && [ "$collected" = 1 ] && [ "$coins" = 70 ] && [ "$weekly" = '{"mixed": 5} {"mixed": 5} {"rich": 1}' ] && [ "$sess_rows" = 2 ] && [ "$sess_paid" = 2 ] && [ "$sess_calls" = 2 ] && [ "$rows" = 2 ] && [ "$streak" = "6 repaired complete 200 500" ] && [ "$mended" = 1 ] && [ "$prayers" = "$pray_true" ] && [ "$prayers" -le 2 ] && [ "$paid" = 2 ] && [ "$read_paid" = 2 ] && [ "$read_secs" -ge 400 ] && [ "$read_secs" -le 440 ]
