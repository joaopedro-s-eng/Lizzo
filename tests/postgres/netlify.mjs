import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { setTimeout as pause } from "node:timers/promises";
import { adminSql } from "../../scripts/admin-sql.mjs";

const env = process.env;
assert.equal(env.PGHOST, "localhost");
assert.equal(env.PGDATABASE, "postgres");
assert(/^\d+$/.test(env.PGPORT) && env.PGPORT !== "5432");
assert(!env.LIZZO_DATABASE_URL && !env.PGHOSTADDR && !env.PGSERVICE);
const psql = (...options) => execFileSync("psql", [
  "-XAtq", "-v", "ON_ERROR_STOP=1", ...options,
], { encoding: "utf8" });
const install = () => psql("-f", "supabase/servidor/01_instalar.sql").trim();
assert.equal(install(), "12|12|12");
const secret = psql("-f", "supabase/servidor/02_senha.sql").trim();
assert(/^[0-9a-f]{64}$/.test(secret));
env.LIZZO_DATABASE_URL = "postgresql://lizzo_server:" + secret + "@127.0.0.1:" + env.PGPORT + "/postgres";
env.LIZZO_TEST_OWNER = randomUUID();
env.LIZZO_TEST_PASSWORD = randomUUID() + randomUUID();
execFileSync("psql", ["-Xq", "-v", "ON_ERROR_STOP=1"], {
  input: adminSql(env.LIZZO_TEST_OWNER + "@example.test", randomUUID()),
});
const ownerId = psql("-c", 'select "user" from lizzo_app.stage_admin').trim();
psql("-c", "insert into lizzo_app.sessions select 'fixture', id, 'test', 1 from lizzo_app.accounts");
const applyReset = email => execFileSync("psql", ["-Xq", "-v", "ON_ERROR_STOP=1"], {
  input: adminSql(email, env.LIZZO_TEST_PASSWORD, { reset: true }), stdio: "pipe",
});
assert.throws(() => applyReset("outro@example.test"), /corresponde ao titular/);
assert.equal(psql("-c", "select count(*) from lizzo_app.sessions").trim(), "1");
applyReset(env.LIZZO_TEST_OWNER + "@example.test");
assert.equal(psql("-c", "select count(*) from lizzo_app.sessions").trim(), "0");
assert.equal(psql("-c", 'select "user" from lizzo_app.stage_admin').trim(), ownerId);
console.log("PASS · Troca de senha preserva o titular, recusa outro e-mail e encerra sessões");
// Reabrir o instalador após o cadastro deve preservar o titular e a senha.
assert.equal(install(), "12|12|12");
assert.equal(psql("-c", "select count(*) from lizzo_app.stage_admin").trim(), "1");
execFileSync(process.execPath, ["scripts/check-supabase.mjs"], { stdio: "inherit" });
const socket = createServer().listen(0, "127.0.0.1");
await once(socket, "listening");
const port = String(socket.address().port);
await new Promise(resolve => socket.close(resolve));
env.NEXO_TEST_PORT = port;
const url = "http://127.0.0.1:" + port;
const server = spawn(process.execPath, [
  "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port,
], { stdio: "inherit" });
try {
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw new Error("Servidor encerrado");
    if (await fetch(url).then(r => r.ok).catch(() => false)) break;
    await pause(250);
  }
  for (const path of ["/", "/entrar", "/administracao", "/assinar"]) {
    const page = await fetch(url + path);
    assert.equal(page.status, 200);
    const body = await page.text();
    assert.match(body, /<title>[^<]*Lizzo/);
    assert(!body.includes(secret));
    for (const [, src] of body.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g)) {
      assert.equal((await fetch(url + src)).status, 200, src);
    }
  }
  console.log("PASS · Páginas e arquivos estáticos do build Next.js");
  const status = await fetch(url + "/api/auth");
  assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), { signedIn: false, setup: false, ready: true });
  assert.equal(psql("-c", "select count(*) from lizzo_app.login_limits").trim(), "0");
  console.log("PASS · Consulta de disponibilidade sem alterar tentativas de login");
  await import("../operations.mjs");
} finally {
  if (server.exitCode === null && server.signalCode === null) {
    const exited = once(server, "exit");
    server.kill("SIGTERM");
    await exited;
  }
}
