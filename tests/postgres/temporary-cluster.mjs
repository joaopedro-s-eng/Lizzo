import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

// Em um runner sem PostgreSQL ativo, o próprio pg_virtualenv pode receber 5432.
// Antes de gravar, cada suíte compara SHOW data_directory com este diretório.
export function temporaryDataDirectory(env) {
  const root = env.PG_CLUSTER_CONF_ROOT;
  assert.equal(env.PGHOST, "localhost");
  assert.equal(env.PGDATABASE, "postgres");
  assert.match(env.PGPORT || "", /^\d+$/);
  assert(!env.LIZZO_DATABASE_URL && !env.PGHOSTADDR && !env.PGSERVICE);
  assert.match(root || "", /\/pg_virtualenv\.[^/]+\/postgresql$/);
  assert(
    existsSync(join(root, "16/regress/.by_pg_virtualenv")),
    "A suíte exige um cluster descartável criado pelo pg_virtualenv.",
  );
  return join(dirname(root), "data/16/regress");
}
