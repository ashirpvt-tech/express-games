#!/usr/bin/env bash
# Applies the migrations to a throwaway local Postgres database and runs the
# database checks. Needs a local Postgres with `psql` (no Supabase required).
set -euo pipefail
DB=${DB:-waschengel_test}
dropdb --if-exists "$DB"
createdb "$DB"
psql -q -d "$DB" -c "do \$\$ begin
  if not exists (select from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end \$\$;"
for f in "$(dirname "$0")"/../migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"; done
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$(dirname "$0")/db_checks.sql"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$(dirname "$0")/reward_checks.sql"
