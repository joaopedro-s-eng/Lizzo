import "./sites-env.mjs";
import { resolve, dirname } from "node:path";
import {
  mkdtempSync,
  mkdirSync,
  cpSync,
  rmSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import assert from "node:assert/strict";
import { migrate, upgradeProfiles, workerEnvFlags } from "./init-hml.mjs";
import { Miniflare } from "miniflare";
import { unstable_getMiniflareWorkerOptions } from "wrangler";
import { startGoogleMock, stopGoogleMock } from "../tests/google.mjs";
import { enableMailbox, closeMailbox } from "../tests/mailbox.mjs";
import { createServer } from "node:net";
import { once } from "node:events";
import { parseEnv } from "node:util";

mkdirSync(".wrangler", { recursive: true });
const dir = mkdtempSync(".wrangler/qa-");
const original = dir + "/original",
  restored = dir + "/restaurado";
let active;
// Use the compiled Worker directly, without the development proxy and watchers.
// dispose() releases D1 and R2 before taking or removing a local snapshot.
async function start(folder, init) {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = String(server.address().port);
  await new Promise((resolve) => server.close(resolve));
  const testUrl = "http://127.0.0.1:" + port + "/api";
  const mail =
    init === "local-only"
      ? {
          ...(await enableMailbox(new URL(testUrl).origin)),
          ...(await startGoogleMock()),
        }
      : {};
  // Usa o caminho de ambiente da homologação com serviços simulados locais.
  const envFile = dir + "/.env.email.local";
  writeFileSync(
    envFile,
    Object.entries(mail)
      .map(([name, value]) => name + "=" + value)
      .join("\n") + "\n",
    { mode: 0o600 },
  );
  const [, file] = workerEnvFlags(envFile);
  const { workerOptions, main } = unstable_getMiniflareWorkerOptions(
    "dist/server/wrangler.json",
  );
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
    port: Number(port),
    bindings: {
      ...workerOptions.bindings,
      ...parseEnv(readFileSync(file, "utf8")),
      NEXO_HML_INIT: init,
      WA_APP_SECRET: "local-hook-secret",
      WA_VERIFY_TOKEN: "local-verify",
      WA_PHONE_NUMBER_ID: "999888777",
      WA_ACCESS_TOKEN: "local-no-use",
    },
    d1Persist: resolve(folder, "v3/d1"),
    r2Persist: resolve(folder, "v3/r2"),
  });
  const url = new URL("/api", await active.ready);
  assert.equal((await fetch(url)).status, 401);
  process.env.NEXO_TEST_PORT = url.port;
  process.env.LIZZO_TEST_WA = "local";
  return url.href;
}
async function stop() {
  await active?.dispose();
  active = undefined;
}
try {
  migrate(original, 3);
  upgradeProfiles(original);
  upgradeProfiles(original);
  console.log(
    "PASS · Atualização de base local antiga e reinício sem duplicar colunas",
  );
  const initial = await start(original, "local-closed");
  assert.equal(
    (await fetch(initial + "/auth").then((r) => r.json())).setup,
    false,
  );
  for (const path of [
    "/",
    "/entrar",
    "/administracao",
    "/assinar",
    "/recuperar-senha",
    "/redefinir-senha",
  ]) {
    const page = await fetch(new URL(path, initial));
    assert.equal(page.status, 200, path);
    const html = await page.text();
    assert.match(html, /<title>[^<]*Lizzo[^<]*<\/title>/, path);
  }
  console.log("PASS · Marca Lizzo nas seis páginas de acesso");
  assert.deepEqual(
    await fetch(initial + "/auth/google").then((r) => r.json()),
    { available: false, localIssue: "settings" },
  );
  const unavailable = await fetch(initial + "/auth/google", {
    method: "POST",
    headers: {
      origin: new URL(initial).origin,
      "x-nexo": "1",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action: "login", destination: "login" }),
  });
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.headers.get("set-cookie"), null);
  console.log(
    "PASS · Google sem configuração exibe orientação local e não inicia sessão",
  );
  const noMail = await fetch(initial + "/auth", {
    method: "POST",
    headers: { "x-nexo": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "recover", email: "fixture@example.test" }),
  });
  assert.equal(noMail.status, 503);
  console.log(
    "PASS · Recuperação indisponível sem remetente configurado, sem afetar login",
  );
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
  const configured = await start(original, "local-only");
  assert.deepEqual(
    await fetch(configured + "/auth/google").then((r) => r.json()),
    { available: true, linked: false },
  );
  console.log(
    "PASS · O Worker carrega o Google pelo arquivo de ambiente da homologação",
  );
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
  // A restauração fechada deve preservar os dados e desabilitar o simulador de cobrança.
  assert.equal(f.latest.pixMode, "test");
  assert.deepEqual(snapshot, { ...f.latest, pixMode: "off" });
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
  closeMailbox();
  stopGoogleMock();
  rmSync(dir, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 });
}
