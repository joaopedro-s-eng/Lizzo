#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
command -v pg_virtualenv >/dev/null || { echo 'Requer pg_virtualenv e PostgreSQL 16.'; exit 1; }
unset PGHOST PGHOSTADDR PGSERVICE PGSERVICEFILE PGPORT PGUSER PGDATABASE PGPASSWORD PGOPTIONS LIZZO_DATABASE_URL
export NEXT_TELEMETRY_DISABLED=1
npm run build:netlify
pg_virtualenv -t -v 16 node tests/postgres/netlify.mjs
