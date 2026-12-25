#!/usr/bin/env bash
# Concurrency check for the Circle writes and the gifts for the farm (run by scripts/db-test.sh, which sets PSQL_Q to a psql on the test database).
# Many sessions race: two members light the fire 10 times each, and 10 sessions pray for the same request.
# Ten phones collect the same gift, ten take a different free thing to wear, and ten claim the same finished week. Two walk the stops that reach a level of the season's shared goal, and each collects a stop on ten phones. Each (member, day) must end with exactly one row, and exactly one call per member must report inserted = true.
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
insert into public.circle_fire_lights (user_id, circle_id, day)
  select '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000d1', public.quest_week((now() at time zone 'UTC')::date, now(), 'UTC') - n
  from generate_series(1, 5) n;
delete from public.seasons;
insert into public.seasons (id, title, starts, ends, stops, rewards, levels) values ('race', 'Race', now() - interval '1 hour', now() + interval '1 day', 1,
  '[{"coins": 20}]', '[{"need": 2, "gift": {"coins": 50}}]');
update public.notification_prefs set timezone = 'UTC' where user_id = '00000000-0000-0000-0000-0000000000b3';
SQL
call() { # call <user suffix> <sql>
  $Q -t -A -c "select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b$1', false)" -c "$2" | tail -1
}
OUT="$(mktemp -d)"
for i in $(seq 1 10); do
  for u in 1 2; do call $u "select public.complete_reading(current_date, 'JHN', 3)" > "$OUT/read-$u-$i" & done
  for u in 1 2; do call $u "select public.light_circle_fire(current_date) ->> 'inserted'" > "$OUT/light-$u-$i" & done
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
season="$($Q -t -A -c "select (select walked from public.season_totals) || ' ' ||
  string_agg(right(user_id::text, 1) || ref, ' ' order by user_id, ref) from public.pasture_gifts where source = 'season'")"
rows="$($Q -t -A -c "select count(*) from public.circle_fire_lights where circle_id = '00000000-0000-0000-0000-0000000000d1' and day = current_date")"
prayers="$($Q -t -A -c "select count(*) from public.encouragements where prayer_request_id = '00000000-0000-0000-0000-00000000e001'")"
first1="$(cat "$OUT"/light-1-* | grep -c true || true)"
first2="$(cat "$OUT"/light-2-* | grep -c true || true)"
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
echo "season: $season (want 2 stops, then for each of the two one stop and one level)"
echo "gift collected by $collected of 10 phones (want 1), coins=$coins (want 70), weekly gifts: $weekly (want one sapling, three rich)"
echo "free clothes=$worn, taken by $took of 10 phones (want 1 / 1)"
echo "session rows=$sess_rows (want 2), gifts=$sess_paid (want 2), calls that paid: $sess_calls (want 2)"
echo "reading payments=$paid (want 2), calls that paid: $read_paid (want 2)"
echo "fire rows=$rows (want 2), inserted=true per member: $first1 / $first2 (want 1 / 1), prayer rows=$prayers, pray inserted=true: $pray_true (want = prayer rows, max 2)"
[ "$season" = "2 1season:race:1 1season:race:goal:1 2season:race:1 2season:race:goal:1" ] && [ "$worn" = 1 ] && [ "$took" = 1 ] && [ "$collected" = 1 ] && [ "$coins" = 70 ] && [ "$weekly" = '{"tree": 1} {"rich": 5} {"rich": 5} {"rich": 5}' ] && [ "$sess_rows" = 2 ] && [ "$sess_paid" = 2 ] && [ "$sess_calls" = 2 ] && [ "$rows" = 2 ] && [ "$first1" = 1 ] && [ "$first2" = 1 ] && [ "$prayers" = "$pray_true" ] && [ "$prayers" -le 2 ] && [ "$paid" = 2 ] && [ "$read_paid" = 2 ]
