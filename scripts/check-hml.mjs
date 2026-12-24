import "./sites-env.mjs";
import { resolve, dirname } from "node:path";
import { mkdtempSync, mkdirSync, cpSync, rmSync, readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { migrate } from "./init-hml.mjs";
import { Miniflare } from "miniflare";
import { unstable_getMiniflareWorkerOptions } from "wrangler";

mkdirSync(".wrangler", { recursive: true });
const dir = mkdtempSync(".wrangler/qa-");
const original = dir + "/original",
  restored = dir + "/restaurado";
let active;
// Use the compiled Worker directly, without the development proxy and watchers.
// dispose() releases D1 and R2 before taking or removing a local snapshot.
async function start(folder, init) {
  const { workerOptions, main } =
    unstable_getMiniflareWorkerOptions("dist/server/wrangler.json");
  const modulesRoot = dirname(main);
  const chunks = readdirSync(modulesRoot, { recursive: true })
    .filter((name) => /\.m?js$/.test(name))
    .map((name) => resolve(modulesRoot, name))
    .filter((path) => path !== main);
  active = new Miniflare({
    ...workerOptions,
    modulesRoot,
    modules: [main, ...chunks].map((path) => ({ type: "ESModule", path })),
    host: "127.0.0.1",
    port: 0,
    bindings: { ...workerOptions.bindings, NEXO_HML_INIT: init },
    d1Persist: resolve(folder, "v3/d1"),
    r2Persist: resolve(folder, "v3/r2"),
  });
  const url = new URL("/api", await active.ready);
  assert.equal((await fetch(url)).status, 401);
  process.env.NEXO_TEST_PORT = url.port;
  return url.href;
}
async function stop() {
  await active?.dispose();
  active = undefined;
}
try {
  migrate(original);
  const initial = await start(original, "local-closed");
  assert.equal(
    (await fetch(initial + "/auth").then((r) => r.json())).setup,
    false,
  );
  for (const path of ["/", "/entrar", "/administracao", "/assinar"]) {
    const page = await fetch(new URL(path, initial));
    assert.equal(page.status, 200, path);
    const html = await page.text();
    assert.match(html, /<title>[^<]*Lizzo[^<]*<\/title>/, path);
  }
  console.log("PASS · Marca Lizzo nas quatro páginas de acesso");
  const blocked = await fetch(initial + "/auth", {
    method: "POST",
    headers: { "x-nexo": "1", "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "setup",
      email: "fixture@example.test",
      name: "Teste",
      password: crypto.randomUUID(),
    }),
  });
  assert.equal(blocked.status, 403);
  console.log(
    "PASS · Ambiente não provisionado bloqueia usuários com inicialização desativada",
  );
  await stop();
  await start(original, "local-only");
  const { fixtures: f } = await import("../tests/operations.mjs");
  await stop();
  const before = Date.now();
  // Cold local snapshot. It contains D1 and R2 simulation data, never hosted data.
  cpSync(original, restored, { recursive: true });
  const url = await start(restored, "local-closed");
  await f.auth(f.owner, "login", 200, {}, url);
  await f.auth(f.staff, "login", 200, {}, url);
  const response = await fetch(url + "?id=" + f.id, {
    headers: f.headers(f.owner),
  });
  assert.equal(response.status, 200);
  const snapshot = await response.json();
  assert.deepEqual(snapshot, f.latest);
  const picture = await fetch(url + "?id=" + f.id + "&image=" + f.photo, {
    headers: f.headers(f.owner),
  });
  assert.equal(picture.status, 200);
  assert.deepEqual(
    Buffer.from(await picture.arrayBuffer()),
    readFileSync("public/catalog/coffee.webp"),
  );
  assert.equal(
    (await fetch(url + "?id=" + f.id, { headers: f.headers(f.staff) })).status,
    403,
  );
  console.log(
    "PASS · Restauração local com inicialização fechada. Sessão, registros, histórico, imagem e revogação conferidos em " +
      (Date.now() - before) +
      " ms.",
  );
} finally {
  await stop();
  rmSync(dir, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 });
}
