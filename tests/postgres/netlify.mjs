import { checkPanel } from "../platform-accounts.mjs";
import { startGoogleMock, stopGoogleMock } from "../google.mjs";
import { enableMailbox, closeMailbox, nextLink } from "../mailbox.mjs";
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
const psql = (...options) =>
  execFileSync("psql", ["-XAtq", "-v", "ON_ERROR_STOP=1", ...options], {
    encoding: "utf8",
  });
const install = () => psql("-f", "supabase/servidor/01_instalar.sql").trim();
assert.equal(install(), "12|12|12");
const applyLocal = (sql) =>
  execFileSync("psql", ["-Xq", "-v", "ON_ERROR_STOP=1"], {
    input: sql,
    stdio: ["pipe", "pipe", "pipe"],
  });
const second = randomUUID();
const secondEmail = second + "@example.test";
const secondPassword = randomUUID().slice(0, 5) + "!";
const secondProfile = { slot: 2, name: "José D'Ávila" };
const founderSql = adminSql(secondEmail, secondPassword, secondProfile);
assert(!founderSql.includes(secondPassword));
for (const password of ["curta", " ".repeat(6), "a".repeat(129)]) {
  assert.throws(() => adminSql(secondEmail, password, secondProfile));
  assert.throws(() => adminSql(secondEmail, password));
}
assert.throws(() =>
  adminSql(secondEmail, secondPassword, { ...secondProfile, slot: 3 }),
);
assert.throws(() => applyLocal(founderSql), /primeiro o titular original/);
// Recria apenas a restrição histórica neste banco efêmero para ensaiar a atualização.
psql(
  "-c",
  `drop index lizzo_app.stage_admin_user_uq;
alter table lizzo_app.stage_admin drop constraint stage_admin_slot_check,
 add constraint stage_admin_slot_check check (slot=1)`,
);
const secret = psql("-f", "supabase/servidor/02_senha.sql").trim();
assert(/^[0-9a-f]{64}$/.test(secret));
env.LIZZO_DATABASE_URL =
  "postgresql://lizzo_server:" +
  secret +
  "@127.0.0.1:" +
  env.PGPORT +
  "/postgres";
env.LIZZO_TEST_OWNER = randomUUID();
env.LIZZO_TEST_PASSWORD = randomUUID() + randomUUID();
execFileSync("psql", ["-Xq", "-v", "ON_ERROR_STOP=1"], {
  input: adminSql(
    env.LIZZO_TEST_OWNER + "@example.test",
    env.LIZZO_TEST_PASSWORD,
  ),
});
const ownerId = psql("-c", 'select "user" from lizzo_app.stage_admin').trim();
// Reabrir o instalador após o cadastro deve preservar o titular e a senha.
assert.equal(install(), "12|12|12");
assert.equal(
  psql("-c", "select count(*) from lizzo_app.stage_admin").trim(),
  "1",
);
const legacyDemo = randomUUID();
psql(
  "-c",
  `insert into lizzo_app.companies (id,owner,config,revision,created,demo_for)
  select '${legacyDemo}',id,'{"name":"Amostra antiga"}',7,1,id from lizzo_app.accounts`,
);
for (let i = 0; i < 2; i++) psql("-f", "supabase/servidor/03_perfis.sql");
assert.equal(
  psql(
    "-c",
    "select count(*) from lizzo_app.accounts where representation=''",
  ).trim(),
  "1",
);
assert.equal(
  psql("-c", 'select "user" from lizzo_app.stage_admin').trim(),
  ownerId,
);
assert.equal(
  psql(
    "-c",
    `select owner, demo_for is null, revision, config::jsonb->>'name'
  from lizzo_app.companies where id='${legacyDemo}'`,
  ).trim(),
  "archived-demo|t|7|Amostra antiga",
);
console.log(
  "PASS · Atualização de perfis repetível sobre instalação com titular existente",
);
psql(
  "-c",
  "update lizzo_app.accounts set profile_state='pending',profile_ticket='old',proposed_name='Indevido',proposed_role='Outro'",
);
for (let i = 0; i < 2; i++) psql("-f", "supabase/servidor/04_recuperacao.sql");
assert.equal(
  psql(
    "-c",
    "select name,profile_ticket is null,proposed_name is null,profile_state from lizzo_app.accounts",
  ).trim(),
  "Titular Lizzo|t|t|cancelled",
);
assert.equal(
  psql(
    "-c",
    "select count(*) from lizzo_app.accounts where reset_digest is not null",
  ).trim(),
  "0",
);
console.log(
  "PASS · Migração de recuperação repetível, pedidos encerrados sem mudar o titular",
);
for (let i = 0; i < 2; i++) psql("-f", "supabase/servidor/05_google.sql");
assert.equal(install(), "13|13|13");
assert.equal(
  psql(
    "-c",
    "select count(*) from lizzo_app.accounts where google_identity is not null",
  ).trim(),
  "0",
);
assert.equal(
  psql(
    "-c",
    "select has_table_privilege('lizzo_server','lizzo_app.oauth_requests','UPDATE')",
  ).trim(),
  "f",
);
console.log(
  "PASS · Migração Google repetível, RLS e titular sem vínculo automático",
);
execFileSync(process.execPath, ["scripts/check-supabase.mjs"], {
  stdio: "inherit",
});
for (let i = 0; i < 2; i++) {
  psql("-f", "supabase/servidor/06_midias_atendimento.sql");
  psql("-f", "supabase/servidor/07_whatsapp.sql");
}
assert.equal(install(), "14|14|14");
execFileSync(process.execPath, ["scripts/check-supabase.mjs"], {
  stdio: "inherit",
});
console.log("PASS · Atualização repetível de mídias e caixa do WhatsApp");
const upgradeFounders = () =>
  psql("-f", "supabase/servidor/08_segundo_fundador.sql");
assert.throws(() => applyLocal(founderSql), /08_segundo_fundador/);
for (let i = 0; i < 2; i++) assert.equal(upgradeFounders().trim(), "1|ocupada");
assert.equal(
  psql("-c", 'select "user" from lizzo_app.stage_admin where slot=1').trim(),
  ownerId,
);
assert.equal(
  psql(
    "-c",
    "select has_table_privilege('lizzo_server','lizzo_app.stage_admin','INSERT,UPDATE,DELETE')",
  ).trim(),
  "f",
);
assert.throws(
  () =>
    applyLocal(
      `insert into lizzo_app.stage_admin(slot,"user",created) values (2,'${ownerId}',1)`,
    ),
  /stage_admin_user_uq/,
);
console.log(
  "PASS · Atualização 08 preserva o titular, a exclusividade das contas e o papel restrito do servidor",
);
const socket = createServer().listen(0, "127.0.0.1");
await once(socket, "listening");
const port = String(socket.address().port);
await new Promise((resolve) => socket.close(resolve));
env.NEXO_TEST_PORT = port;
const url = "http://127.0.0.1:" + port;
Object.assign(env, await enableMailbox(url), await startGoogleMock(), {
  LIZZO_FIREBIRD_ENABLED: "true",
  LIZZO_FIREBIRD_SECRET: randomUUID(),
  // A suíte de permissões emite autorizações sem enviar arquivos.
  LIZZO_FIREBIRD_URL: "http://127.0.0.1:1",
});
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
  { stdio: "inherit" },
);
try {
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw new Error("Servidor encerrado");
    if (
      await fetch(url)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await pause(250);
  }
  for (const path of [
    "/",
    "/entrar",
    "/administracao",
    "/assinar",
    "/recuperar-senha",
    "/redefinir-senha",
  ]) {
    const page = await fetch(url + path);
    assert.equal(page.status, 200);
    const body = await page.text();
    assert.match(body, /<title>[^<]*Lizzo/);
    assert(!body.includes(secret));
    for (const [, src] of body.matchAll(
      /(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g,
    )) {
      assert.equal((await fetch(url + src)).status, 200, src);
    }
  }
  console.log("PASS · Páginas e arquivos estáticos do build Next.js");
  const status = await fetch(url + "/api/auth");
  assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), {
    signedIn: false,
    setup: false,
    ready: true,
  });
  assert.equal(
    psql("-c", "select count(*) from lizzo_app.login_limits").trim(),
    "0",
  );
  console.log(
    "PASS · Consulta de disponibilidade sem alterar tentativas de login",
  );
  const { fixtures: f } = await import("../operations.mjs");
  await f.auth(f.owner, "login");
  await f.auth(f.stranger, "login");
  assert.match(f.company, /^[a-f0-9-]{36}$/);
  // A base de teste começa com a configuração legada sem a versão do catálogo.
  // A ativação de Comissões revela o bônus das vendas. Compare os dados persistidos
  // e os IDs exibidos, independentemente dos campos liberados por módulo.
  const stored = () =>
    psql(
      "-c",
      `SELECT id,kind,data FROM lizzo_app.entries WHERE company='${f.company}' ORDER BY id`,
    );
  const originalRecords = stored();
  const beforeUpgrade = (await f.get(f.stranger, f.company)).entries;
  assert(beforeUpgrade.length > 0);
  const legacy = JSON.stringify([
    "sales",
    "stock",
    "finance",
    "clients",
    "reports",
  ]);
  psql(
    "-c",
    `UPDATE lizzo_app.companies SET config=jsonb_set(config::jsonb - 'catalogVersion','{enabled}','${legacy}')::text WHERE id='${f.company}'`,
  );
  psql(
    "-c",
    `UPDATE lizzo_app.access SET allowed='${legacy}' WHERE company='${f.company}'`,
  );
  const upgraded = await f.get(f.stranger, f.company);
  assert.equal(upgraded.org.config.enabled.length, 12);
  assert.equal(stored(), originalRecords);
  assert.deepEqual(
    upgraded.entries.map((e) => e.id).sort(),
    beforeUpgrade.map((e) => e.id).sort(),
  );
  await f.storeOp(f.stranger, "support-grant", { confirm: true });
  await f.get(f.owner, f.company);
  psql(
    "-c",
    `UPDATE lizzo_app.access SET expires=1 WHERE company='${f.company}' AND "user"='${ownerId}'`,
  );
  await f.get(f.owner, f.company, 403);
  assert.equal((await f.get(f.stranger, f.company)).support.expires, null);
  assert(!(await f.get(f.owner)).spaces.some((row) => row.id === f.company));
  console.log(
    "PASS · Loja legada recebe o catálogo sem perder registros e autorização expirada perde o acesso",
  );

  // A segunda conta não pode herdar autorização anterior nem promover uma conta cliente.
  await f.storeOp(f.stranger, "support-grant", {
    confirm: true,
    founderSlot: 1,
  });
  const count = () =>
    Number(psql("-c", "select count(*) from lizzo_app.accounts").trim());
  const priorCount = count();
  assert.throws(
    () =>
      applyLocal(
        adminSql(
          f.stranger.toUpperCase() + "@example.test",
          secondPassword,
          secondProfile,
        ),
      ),
    /E-mail já cadastrado/,
  );
  assert.equal(count(), priorCount);
  applyLocal(founderSql);
  assert.equal(upgradeFounders().trim(), "1|ocupada\n2|ocupada");
  assert.throws(
    () =>
      applyLocal(
        adminSql(randomUUID() + "@example.test", secondPassword, secondProfile),
      ),
    /segunda vaga já está ocupada/,
  );
  assert.throws(
    () =>
      applyLocal(
        `insert into lizzo_app.stage_admin(slot,"user",created) select 3,id,1 from lizzo_app.accounts where email='${f.stranger}@example.test'`,
      ),
    /stage_admin_slot_check/,
  );
  assert.equal(count(), priorCount + 1);
  await f.auth(second, "login", 200, { password: secondPassword });
  const portal = await f.get(second);
  assert(
    portal.platform &&
      portal.user === secondProfile.name &&
      portal.directory.some((c) => c.id === f.company),
  );
  assert(!portal.spaces.some((c) => c.id === f.company));
  await f.get(second, f.company, 403);
  await f.get(second, f.id, 403);
  assert((await f.get(f.owner, f.company)).org.supportUntil);
  const support = (await f.get(f.stranger, f.company)).support;
  assert.equal(support.activeSlot, 1);
  assert.deepEqual(support.founders[1], { slot: 2, name: secondProfile.name });
  assert(!JSON.stringify(support).includes("@example.test"));
  await f.storeOp(f.stranger, "support-revoke");
  await f.storeOp(f.stranger, "support-grant", { confirm: true }, 400);
  await f.storeOp(
    f.stranger,
    "support-grant",
    { confirm: true, founderSlot: 0 },
    400,
  );
  await f.storeOp(
    f.stranger,
    "support-grant",
    { confirm: true, founderSlot: 3 },
    409,
  );
  const grant2 = await f.storeOp(f.stranger, "support-grant", {
    confirm: true,
    founderSlot: 2,
  });
  assert.equal(grant2.support.activeSlot, 2);
  assert.match(grant2.log[0].target, /Fundador 2/);
  await f.get(f.owner, f.company, 403);
  assert((await f.get(second, f.company)).org.supportUntil);
  await f.storeOp(
    second,
    "support-grant",
    { confirm: true, founderSlot: 1 },
    403,
  );
  await f.storeOp(second, "save", {
    entry: { kind: "clients", name: "Atendimento de teste" },
  });
  assert.equal((await f.get(f.stranger, f.company)).support.events[0].slot, 2);
  await f.storeOp(f.stranger, "support-revoke");
  await f.get(second, f.company, 403);
  await f.credential({ action: "recover", email: secondEmail });
  const setupLink = await nextLink(second, url);
  for (const password of ["curta", " ".repeat(6), "a".repeat(129)]) {
    await f.credential(
      { action: "reset", token: setupLink, password, confirmation: password },
      400,
    );
  }
  const ownSecret = randomUUID().repeat(4).slice(0, 128);
  await f.credential({
    action: "reset",
    token: setupLink,
    password: ownSecret,
    confirmation: ownSecret,
  });
  await f.get(second, "", 401);
  await f.auth(second, "login", 200, { password: ownSecret });
  assert((await f.get(second)).platform);
  assert((await f.get(f.owner)).platform);
  assert.equal(
    psql("-c", 'select "user" from lizzo_app.stage_admin where slot=1').trim(),
    ownerId,
  );
  console.log(
    "PASS · Segundo fundador, login independente, troca por e-mail, escolha pelo cliente, revogação e limite de duas vagas antes da etapa 09",
  );

  const upgradePanel = () =>
    psql("-f", "supabase/servidor/09_contas_painel.sql").trim();
  assert.equal(upgradePanel(), "2");
  assert.equal(upgradePanel(), "2");
  assert.equal(
    psql(
      "-c",
      "select has_table_privilege('lizzo_server','lizzo_app.stage_admin','INSERT,UPDATE,DELETE')",
    ).trim(),
    "f",
  );
  assert.equal(
    psql(
      "-c",
      "select has_function_privilege('lizzo_server','lizzo_app.provision_account(text,text,text,text,text,text,text,text,boolean)','EXECUTE')",
    ).trim(),
    "t",
  );
  const actor = await checkPanel(
    url + "/api",
    f.headers(second).cookie,
    ownSecret,
    f.stranger,
    f.company,
    f.headers(f.stranger).cookie,
  );
  assert.equal(actor.slot, 3);
  assert.equal(upgradePanel(), "4");
  upgradeFounders();
  const grant3 = await f.storeOp(f.stranger, "support-grant", {
    confirm: true,
    founderSlot: actor.slot,
  });
  assert.equal(grant3.support.activeSlot, 3);
  assert.equal(
    (
      await fetch(url + "/api?id=" + f.company, {
        headers: { cookie: actor.cookie },
      })
    ).status,
    200,
  );
  await f.get(second, f.company, 403);
  await f.storeOp(f.stranger, "support-revoke");
  assert.equal(
    (
      await fetch(url + "/api?id=" + f.company, {
        headers: { cookie: actor.cookie },
      })
    ).status,
    403,
  );
  execFileSync(process.execPath, ["scripts/check-supabase.mjs"], {
    stdio: "inherit",
  });
  console.log(
    "PASS · Migração 09 repetível, terceiro fundador selecionável e revogação imediata",
  );
  // Um link sintético expirado nunca pode abrir o formulário.
  const expired = randomUUID().replaceAll("-", "").repeat(2);
  const { createHash } = await import("node:crypto");
  const attempt = createHash("sha256").update(expired).digest("hex");
  psql(
    "-c",
    "insert into lizzo_app.oauth_requests(digest,binding,destination,expires) values ('" +
      attempt +
      "','lizzo-postgres','admin',1)",
  );
  const old = await fetch(
    url + "/api/auth/google/callback?code=" + randomUUID(),
    { headers: { cookie: "lizzo_google=" + expired }, redirect: "manual" },
  );
  assert.equal(old.status, 303);
  assert.equal(old.headers.get("location"), url + "/entrar?google=expirado");
  assert(
    !old.headers.getSetCookie().some((value) => value.includes("nexo_hml=")),
  );
  console.log(
    "PASS · Tentativa Google vencida não cria sessão ou escolhe destino",
  );
  const digest = createHash("sha256")
    .update("recovery:" + expired)
    .digest("hex");
  psql(
    "-c",
    `update lizzo_app.accounts set reset_digest='${digest}',reset_expires=1 where id='${ownerId}'`,
  );
  const expiredResponse = await fetch(url + "/api/auth", {
    method: "POST",
    headers: { "x-nexo": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "check-reset", token: expired }),
  });
  assert.equal(expiredResponse.status, 400);
  console.log("PASS · Um link expirado não autoriza redefinição");
} finally {
  closeMailbox();
  stopGoogleMock();
  if (server.exitCode === null && server.signalCode === null) {
    const exited = once(server, "exit");
    server.kill("SIGTERM");
    await exited;
  }
}
