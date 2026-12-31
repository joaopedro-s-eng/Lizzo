import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const { Client } = createRequire(
  new URL("../../apps/api/package.json", import.meta.url),
)("pg");
const read = (path) => readFileSync(path, "utf8");
const directory = "supabase/servidor";
const { PGHOST, PGPORT, PGDATABASE, PG_CLUSTER_CONF_ROOT: conf } = process.env;
assert.equal(PGHOST, "localhost");
assert.equal(PGDATABASE, "postgres");
assert.match(PGPORT || "", /^\d+$/);
assert.notEqual(PGPORT, "5432");
assert.match(conf || "", /\/pg_virtualenv\.[^/]+\/postgresql$/);
assert(
  !process.env.LIZZO_DATABASE_URL &&
    !process.env.PGHOSTADDR &&
    !process.env.PGSERVICE,
);

const db = new Client({
  host: "127.0.0.1",
  port: Number(PGPORT),
  database: "postgres",
  ssl: false,
});
async function prepare() {
  // Comprove que o próprio servidor pertence ao cluster temporário antes de qualquer escrita.
  const {
    rows: [config],
  } = await db.query("SHOW data_directory");
  assert.equal(config.data_directory, join(dirname(conf), "data/16/regress"));
  const files = readdirSync(directory)
    .filter((name) => /^0[1-9]_.*\.sql$/.test(name))
    .sort();
  assert.equal(files.length, 9);
  for (const name of files) await db.query(read(join(directory, name)));
  await db.query(read("tests/postgres/consultas-fixture.sql"));
}

const samples = {
  ID_DA_EMPRESA: "loja",
  ID_DA_CONTA: "titular",
  ID_DO_PRODUTO: "produto",
  ID_DA_VENDA: "venda",
  ID_DO_CLIENTE: "cliente",
  ID_DO_OPERADOR: "operador",
  ID_DA_SOLICITACAO: "pedido",
  NOME_DA_LOJA: "Loja Exemplo",
  TERMO: "Caneta",
  TRECHO_DA_VENDA: "Venda Um",
};
async function runBlock(id, block) {
  const sql = block.replace(/'([A-Z_]+)'/g, (token, key) =>
    Object.hasOwn(samples, key) ? "'" + samples[key] + "'" : token,
  );
  if (/^BEGIN;/i.test(sql)) {
    assert.match(sql, /ROLLBACK;$/i);
    assert.doesNotMatch(sql, /\bCOMMIT\b/i);
    const results = await db.query(sql);
    const altered = results.filter((result) => result.command === "UPDATE");
    assert.equal(altered.length, 1, id);
    assert.equal(altered[0].rowCount, 1, id);
    return altered[0].rows;
  }
  assert.match(sql, /^(SELECT|WITH|EXPLAIN)\s/i);
  await db.query("BEGIN READ ONLY");
  try {
    await db.query("SET LOCAL statement_timeout='5s'");
    const result = await db.query(sql);
    assert(!Array.isArray(result), id);
    return result.rows;
  } finally {
    await db.query("ROLLBACK");
  }
}

function verify(result) {
  assert.equal(result.Q02.length, 14);
  assert(result.Q02.every((row) => row.existe && row.rls && row.politica));
  assert(Object.values(result.Q04[0]).every(Boolean));
  assert.equal(result.Q10[0].conta, "titular");
  assert.equal(result.Q25[0].fundador, "fundador");
  assert.equal(result.Q30.length, 2);
  assert.equal(result.Q35[0].ocorrencias, "2");
  assert.equal(Number(result.Q36[0].variacao), -2);
  assert.equal(result.Q40.length, 1);
  assert.equal(Number(result.Q41[0].bruto_reais), 10);
  assert.equal(Number(result.Q42[0].aberto_reais), 6);
  assert.equal(result.Q45.length, 3);
  assert.equal(Number(result.Q48[0].saldo_reais), 3.75);
  assert.equal(Number(result.Q49[0].diferenca_reais), -1);
  assert.equal(result.Q50[0].com_uso_registrado, "1");
  // As parcelas e os títulos vinculados representam o mesmo dinheiro.
  assert.equal(result.Q51.length, 1);
  const [day] = result.Q51;
  assert.deepEqual(
    [day.entradas, day.saidas, day.liquido].map(Number),
    [11, 2.5, 8.5],
  );
  assert.equal(result.Q56[0].coincide, true);
  assert.equal(result.Q57[0].resumo_do_lote, "1 produto");
  assert.equal(result.Q59[0].situacao, "encerrado");
  assert.equal(Number(result.Q60[0].media), 5);
  assert.equal(result.Q69[0].state, "Em contato");
  assert.equal(result.Q70[0].representation, "Equipe de homologação");
  assert.equal(result.Q71[0].pedido_invalidado, true);
}

await db.connect();
try {
  await prepare();
  const manual = read("docs/consultas-supabase.md");
  const blocks = [
    ...manual.matchAll(
      /^### (Q\d+) · [^\n]+\n\n[^\n]+\n\n```sql\n([\s\S]*?)\n```/gm,
    ),
  ];
  assert.equal(blocks.length, 71);
  assert.equal(blocks.length, manual.match(/^```sql$/gm).length);
  const empty = new Set(["Q47", "Q65", "Q67", "Q68"]);
  const result = {};
  for (const [index, [, id, sql]] of blocks.entries()) {
    assert.equal(id, "Q" + String(index + 1).padStart(2, "0"));
    try {
      result[id] = await runBlock(id, sql);
    } catch (error) {
      throw new Error(id + " · " + error.message, { cause: error });
    }
    if (empty.has(id)) assert.equal(result[id].length, 0, id);
    else assert(result[id].length > 0, id + " sem dados de teste");
  }
  verify(result);
  const { rows } =
    await db.query(`SELECT a.representation,l.state,a.reset_digest IS NOT NULL AS intacto
    FROM lizzo_app.accounts a CROSS JOIN lizzo_app.leads l
    WHERE a.id='titular' AND l.id='pedido'`);
  assert.deepEqual(rows, [
    { representation: "", state: "Nova", intacto: true },
  ]);
  console.log(
    "PASS · 71 blocos do manual, duas empresas, conferência financeira e três alterações revertidas.",
  );
} finally {
  await db.end();
}
