#!/usr/bin/env bash
# Concurrency check for the Circle writes (run by scripts/db-test.sh, which sets PSQL_Q to a psql on the test database).
# Many sessions race: two members light the fire 10 times each, and 10 sessions pray for the same request.
# Each (member, day) must end with exactly one row, and exactly one call per member must report inserted = true.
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
SQL
call() { # call <user suffix> <sql>
  $Q -t -A -c "select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b$1', false)" -c "$2" | tail -1
}
OUT="$(mktemp -d)"
for i in $(seq 1 10); do
  for u in 1 2; do call $u "select public.complete_reading(current_date, 'JHN', 3)" > "$OUT/read-$u-$i" & done
  for u in 1 2; do call $u "select public.light_circle_fire(current_date) ->> 'inserted'" > "$OUT/light-$u-$i" & done
  for u in 1 2; do call $u "select public.complete_guided_session(current_date, 'q1') ->> 'seeds'" > "$OUT/sess-$u-$i" & done
  call $((i % 2 + 1)) "select public.pray_for_request('00000000-0000-0000-0000-00000000e001') ->> 'inserted'" > "$OUT/pray-$i" &
done
wait
rows="$($Q -t -A -c "select count(*) from public.circle_fire_lights where circle_id = '00000000-0000-0000-0000-0000000000d1'")"
prayers="$($Q -t -A -c "select count(*) from public.encouragements where prayer_request_id = '00000000-0000-0000-0000-00000000e001'")"
first1="$(cat "$OUT"/light-1-* | grep -c true || true)"
first2="$(cat "$OUT"/light-2-* | grep -c true || true)"
pray_true="$(cat "$OUT"/pray-* | grep -c true || true)"
paid="$($Q -t -A -c "select count(*) from public.seed_ledger where reason = 'study'")"
read_paid="$(cat "$OUT"/read-* | grep -c '^15$' || true)"
sess_rows="$($Q -t -A -c "select count(*) from public.guided_session_completions where session_id = 'q1'")"
sess_paid="$($Q -t -A -c "select count(*) from public.seed_ledger where reason = 'session'")"
sess_calls="$(cat "$OUT"/sess-* | grep -c '^5$' || true)"
echo "session rows=$sess_rows (want 2), ledger payments=$sess_paid (want 2), calls that paid 5: $sess_calls (want 2)"
echo "reading payments=$paid (want 2), calls that paid 15: $read_paid (want 2)"
echo "fire rows=$rows (want 2), inserted=true per member: $first1 / $first2 (want 1 / 1), prayer rows=$prayers, pray inserted=true: $pray_true (want = prayer rows, max 2)"
[ "$sess_rows" = 2 ] && [ "$sess_paid" = 2 ] && [ "$sess_calls" = 2 ] && [ "$rows" = 2 ] && [ "$first1" = 1 ] && [ "$first2" = 1 ] && [ "$prayers" = "$pray_true" ] && [ "$prayers" -le 2 ] && [ "$paid" = 2 ] && [ "$read_paid" = 2 ]
