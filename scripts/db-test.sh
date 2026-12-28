#!/usr/bin/env bash
# Runs the pgTAP tests in supabase/tests/database against a THROWAWAY local Postgres (no Docker, no remote database).
#   Needs Postgres 15+ binaries (PGBIN, default: brew's postgresql@17) and a pgTAP checkout built with `make`
#   (PGTAP_DIR, default $PGTAP_DIR or ../pgtap). The server runs in UTC, like Supabase's. Applies every migration, then each *.test.sql, then a concurrency check.
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN="${PGBIN:-/opt/homebrew/opt/postgresql@17/bin}"
PGTAP_SQL="${PGTAP_DIR:?set PGTAP_DIR to a pgTAP checkout built with make}/sql/pgtap.sql"
export PATH="$PGBIN:$PATH" LC_ALL="${LC_ALL:-en_US.UTF-8}" # macOS: the postmaster aborts without a valid locale
DATA="$(mktemp -d)"
PORT="${PGPORT:-54329}"
trap 'pg_ctl -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"' EXIT
initdb -D "$DATA" -U postgres -A trust >/dev/null
pg_ctl -D "$DATA" -o "-p $PORT -k $DATA -c listen_addresses='' -c timezone=UTC" -l "$DATA/log" -w start >/dev/null
Q() { psql -h "$DATA" -p "$PORT" -U postgres -X -q -v ON_ERROR_STOP=1 "$@"; }
Q -d postgres -c 'create database test' >/dev/null
Q -d test -f supabase/tests/bootstrap.sql >/dev/null
HAS_VECTOR="$(Q -d test -t -A -c "select count(*) from pg_available_extensions where name = 'vector'")"
for f in supabase/migrations/*.sql; do
  # pgvector is only needed by scripture search; without it (it does not build everywhere) skip that migration.
  if [ "$HAS_VECTOR" = 0 ] && grep -q 'extension.*vector' "$f"; then echo "skip (no pgvector): $f"; continue; fi
  Q -d test -f "$f" >/dev/null 2>"$DATA/err" || { echo "migration failed: $f"; cat "$DATA/err"; exit 1; }
done
Q -d test -f "$PGTAP_SQL" >/dev/null 2>&1
fail=0
for t in supabase/tests/database/*.test.sql; do
  echo "== $t"
  out="$(Q -d test -t -A -f "$t" 2>&1)" || { echo "$out"; fail=1; continue; }
  echo "$out" | grep -E '^(not ok|# |ok )' | grep -v '^ok ' || true
  echo "$out" | grep -qE '^not ok|^# Looks like' && fail=1
  echo "$out" | grep -E -c '^ok ' | xargs -I{} echo "   {} passed"
done
if [ -f supabase/tests/concurrency.sh ]; then
  echo "== concurrency"; PSQL_Q="psql -h $DATA -p $PORT -U postgres -X -q -d test" bash supabase/tests/concurrency.sh || fail=1
fi
exit $fail
