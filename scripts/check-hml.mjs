import { startGoogleMock, stopGoogleMock } from "../tests/google.mjs";
import { enableMailbox, closeMailbox } from "../tests/mailbox.mjs";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import {
  mkdtempSync,
  mkdirSync,
  cpSync,
  rmSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { once } from "node:events";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import {
  migrate,
  upgradeProfiles,
  wrangler,
  flags,
  workerEnvFlags,
} from "./init-hml.mjs";

mkdirSync(".wrangler", { recursive: true });
const dir = mkdtempSync(".wrangler/qa-");
const original = dir + "/original",
  restored = dir + "/restaurado";
let active;
async function start(folder, init) {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = String(server.address().port);
  await new Promise((resolve) => server.close(resolve));
  const url = "http://127.0.0.1:" + port + "/api";
  const mail =
    init === "local-only"
      ? {
          ...(await enableMailbox(new URL(url).origin)),
          ...(await startGoogleMock()),
        }
      : {};
  // Exercita o mesmo carregamento de arquivo do comando homologar com dados de teste.
  const envFile = dir + "/.env.email.local";
  writeFileSync(
    envFile,
    Object.entries(mail)
      .map(([name, value]) => name + "=" + value)
      .join("\n") + "\n",
    { mode: 0o600 },
  );
  active = spawn(
    process.execPath,
    [
      ...wrangler,
      "dev",
      ...flags(folder),
      "--ip",
      "127.0.0.1",
      "--port",
      port,
      "--inspector-port",
      "0",
      "--var",
      "NEXO_HML_INIT:" + init,
      ...workerEnvFlags(envFile),
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  let logs = "";
  const append = (b) => {
    logs = (logs + b.toString()).slice(-1100);
  };
  active.stdout.on("data", append);
  active.stderr.on("data", append);
  for (let i = 0; i < 120; i++) {
    if (active.exitCode !== null) break;
    if (logs.includes("Ready on")) {
      const status = await fetch(url, { signal: AbortSignal.timeout(3000) })
        .then((r) => r.status)
        .catch(() => 0);
      if (status === 401) {
        process.env.NEXO_TEST_PORT = port;
        return url;
      }
    }
    await delay(250);
  }
  throw Error("Não foi possível iniciar o Worker local. " + logs);
}
async function stop() {
  if (!active || active.exitCode !== null || active.signalCode !== null) return;
  const closed = once(active, "exit");
  active.kill("SIGINT");
  await closed;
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
  closeMailbox();
  stopGoogleMock();
  rmSync(dir, { recursive: true, force: true });
}
