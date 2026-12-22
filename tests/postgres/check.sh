#!/usr/bin/env bash
# Requer PostgreSQL 16 e pg_virtualenv (postgresql-common em Debian/Ubuntu).
set -euo pipefail
cd "$(dirname "$0")/../.."
command -v pg_virtualenv >/dev/null || { echo "Instale pg_virtualenv para criar o banco descartável."; exit 1; }
# Não reaproveite variáveis de conexão de uma aplicação.
unset PGHOST PGHOSTADDR PGSERVICE PGSERVICEFILE PGPORT PGUSER PGDATABASE PGPASSWORD PGOPTIONS
primeiro=$(mktemp)
trap 'rm -f "$primeiro"' EXIT
sed "s/founder_id uuid := NULL;/founder_id uuid := '00000000-0000-4000-8000-000000000001';/" supabase/primeiro_acesso.sql > "$primeiro"
pg_virtualenv -t -v 16 psql -X -q -v ON_ERROR_STOP=1 \
  -f tests/postgres/auth-local.sql \
  -f supabase/migrations/20261222000100_lizzo.sql \
  -f supabase/verificar.sql -f "$primeiro" -f tests/postgres/isolamento.sql
