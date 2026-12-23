// Apenas valida parâmetros em memória. Nenhum banco remoto é acessado.
import assert from "node:assert/strict";
import { poolOptions } from "../../scripts/postgres.mjs";
delete process.env.LIZZO_DATABASE_CA;
const neon =
  "postgresql://lizzo_server:exemplo@ep-ficticio-pooler.us-east-2.aws.neon.tech/neondb";
const pg = poolOptions(neon + "?sslmode=require&channel_binding=require");
assert.equal(pg.port, 5432);
assert.equal(pg.ssl.rejectUnauthorized, true);
assert.equal(pg.enableChannelBinding, true);
assert.equal(pg.min, 0);
assert(pg.idleTimeoutMillis <= 10000);
assert.equal(pg.user, "lizzo_server");
assert.equal(
  poolOptions(neon + "?sslmode=verify-full").ssl.rejectUnauthorized,
  true,
);
assert.equal(
  poolOptions(
    "postgresql://lizzo_server.local:exemplo@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
  ).ssl.rejectUnauthorized,
  true,
);
assert.equal(
  poolOptions("postgresql://lizzo_server@127.0.0.1:5433/postgres").ssl,
  false,
);
for (const url of [
  neon + "?sslmode=disable",
  neon + "?sslmode=require&sslmode=disable",
  neon + "?sslmode=require&options=anything",
  neon + "?channel_binding=disable",
  neon.replace("lizzo_server", "postgres"),
  neon.replace("neon.tech", "neon.tech.example.test") + "?sslmode=require",
])
  assert.throws(() => poolOptions(url), { code: "LZ02" });
console.log(
  "PASS · Supabase, Neon e PostgreSQL local, sem acesso externo. TLS, papel restrito e limites de conexão conferidos.",
);

import { googleOptions } from "../../lib/google-config.mjs";
const web = {
  origin: "https://lizzo.example",
  supabaseURL: "https://teste.supabase.co",
  supabaseKey: "sb_publishable_exemplo",
  local: false,
};
assert.equal(
  googleOptions(web).callback,
  "https://lizzo.example/api/auth/google/callback",
);
assert.equal(googleOptions(web).secure, true);
for (const wrong of [
  { origin: "http://lizzo.example" },
  { origin: "http://127.0.0.1:5194" },
  { origin: "https://lizzo.example/painel" },
  { supabaseURL: "http://127.0.0.1:4141", supabaseKey: "test-only-exemplo" },
  { supabaseURL: "postgresql://lizzo_server@exemplo/contas" },
  { supabaseKey: "sb_secret_exemplo" },
  { supabaseKey: "" },
  { supabaseURL: "https://a:b@teste.supabase.co" },
])
  assert.equal(googleOptions({ ...web, ...wrong }), null);
const localWorker = googleOptions({
  ...web,
  origin: "http://127.0.0.1:5194",
  local: true,
});
assert.equal(localWorker.secure, false);
assert.equal(
  localWorker.info,
  "https://openidconnect.googleapis.com/v1/userinfo",
);
console.log(
  "PASS · Google opcional, callback fixo, HTTPS, chave publicável e separação do simulador.",
);
