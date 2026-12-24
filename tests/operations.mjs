// Only addresses the loopback test server. All organizations and identities are test fixtures.
import assert from "node:assert/strict";
import { randomUUID as uid } from "node:crypto";
import { readFileSync } from "node:fs";
const port = Number(process.env.NEXO_TEST_PORT || "4177");
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
const api = "http://127.0.0.1:" + port + "/api";
const preset = process.env.LIZZO_TEST_OWNER;
const owner = preset || uid(),
  staff = uid(),
  stranger = uid();
const cookies = new Map();
const headers = (user) =>
  cookies.has(user) ? { cookie: cookies.get(user) } : {};
const pass = preset ? process.env.LIZZO_TEST_PASSWORD : uid() + uid();
assert(pass);
async function auth(user, action, status = 200, overrides = {}, base = api) {
  const reply = await fetch(base + "/auth", {
    method: "POST",
    headers: {
      ...headers(user),
      "Content-Type": "application/json",
      "x-nexo": "1",
    },
    body: JSON.stringify({
      action,
      name: "Teste",
      email: user + "@example.test",
      password: pass,
      ...overrides,
    }),
  });
  const result = await reply.json();
  assert.equal(
    reply.status,
    status,
    action + " · " + (result.error || reply.status),
  );
  if (reply.ok) {
    const cookie = reply.headers.get("set-cookie");
    assert(cookie?.includes("HttpOnly") && cookie.includes("SameSite=Lax"));
    if (preset) assert(cookie.includes("; Secure") && cookie.startsWith("__Host-"));
    if (action === "logout") cookies.delete(user);
    else cookies.set(user, cookie.split(";")[0]);
  }
}
const receive = async (r, status, op) => {
  const data = await r.json();
  if (status)
    assert.equal(
      r.status,
      status,
      op + " · " + JSON.stringify(data.error || r.status),
    );
  return status ? data : r.status;
};
const get = async (user, id = "", status = 200) =>
  receive(
    await fetch(api + (id ? "?id=" + id : ""), { headers: headers(user) }),
    status,
    "get",
  );
const post = async (body, status = 200, user = owner) => {
  const r = await fetch(api, {
    method: "POST",
    headers: {
      ...headers(user),
      "x-nexo": "1",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ request: uid(), ...body }),
  });
  return receive(r, status, body.op);
};
assert.equal((await fetch(api)).status, 401);
assert.equal(
  (
    await fetch(api, {
      method: "POST",
      headers: { "x-nexo": "1", "Content-Type": "application/json" },
      body: "{}",
    })
  ).status,
  401,
);
if (preset) {
  assert.equal((await fetch(api + "/auth").then((r) => r.json())).setup, false);
  await auth(owner, "login");
} else {
  assert.equal((await fetch(api + "/auth").then((r) => r.json())).setup, true);
  await auth(owner, "setup", 400, { password: "curta" });
  await auth(owner, "setup");
}
assert.equal((await fetch(api + "/auth").then((r) => r.json())).setup, false);
await auth(stranger, "setup", 403);
await auth(stranger, "register", 403);
const old = headers(owner);
await auth(owner, "logout");
assert.equal((await fetch(api, { headers: old })).status, 401);
await auth(owner, "login", 401, { password: uid() });
await auth(owner, "login");
console.log(
  "PASS · Login obrigatório, cadastro inicial único, senha incorreta e logout de administrador",
);
const demo = await get(owner);
assert.equal(demo.hasAI, false);
await get(stranger, "", 401);
await post({ op: "ask", id: demo.org.id, prompt: "Teste de homologação" }, 403);
console.log(
  "PASS · Titular único, acesso sem convite bloqueado, chamadas de IA bloqueadas",
);
assert(demo.org.demo);
assert(demo.entries.length > 100);
const all = [
  "sales",
  "stock",
  "finance",
  "delivery",
  "kitchen",
  "staff",
  "clients",
  "suppliers",
  "reports",
  "commission",
  "expiry",
  "calendar",
];
const config = {
  ...demo.org.config,
  enabled: all,
  name: "Oficina teste",
  sector: "Serviços",
};
let state = await post({ id: demo.org.id, op: "create", config });
const id = state.org.id;
assert.equal(state.entries.length, 0);
assert.deepEqual(state.evidence.reviews, []);
assert.deepEqual(state.evidence.events, []);
const send = (op, body = {}, status = 200, user = owner) =>
  post({ op, id, revision: state.revision, ...body }, status, user);
const write = async (op, body) => (state = await send(op, body));
const save = (entry) => write("save", { entry });
const rows = (kind) => state.entries.filter((e) => e.kind === kind);
// These requests must be resolved locally, without querying an external catalog.
async function lookupProduct(user, gtin, expected) {
  const response = await fetch(api + "/produtos", {
    method: "POST",
    headers: {
      ...headers(user),
      "x-nexo": "1",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id, gtin }),
  });
  return receive(response, expected, "consulta por GTIN");
}
await get(stranger, id, 401);
await save({
  kind: "clients",
  name: "Comprador teste",
  email: "cliente@example.test",
});
await save({ kind: "staff", name: "Atendente teste", rate: 10 });
await save({ kind: "suppliers", name: "Distribuidora teste" });
const photo = await fetch(api + "?id=" + id, {
  method: "POST",
  headers: { ...headers(owner), "x-nexo": "1", "Content-Type": "image/webp" },
  body: readFileSync("public/catalog/coffee.webp"),
}).then((r) => r.json());
assert(photo.image);
assert.equal(
  (
    await fetch(api + "?id=" + id + "&image=" + photo.image, {
      headers: headers(stranger),
    })
  ).status,
  401,
);
const upc = "036000291452";
await save({
  kind: "stock",
  name: "Café",
  sku: "C-1",
  gtin: upc,
  brand: "Marca teste",
  catalogSource: "openfoodfacts",
  category: "Mercearia",
  unit: "un",
  amount: 3500,
  cost: 1500,
  min: 1,
  quantity: 1,
  supplier: rows("suppliers")[0].id,
  expiry: "2027-12-01",
  photo: photo.image,
});
const product = rows("stock")[0].id;
assert.equal(rows("stock")[0].gtin, upc);
assert.equal(rows("stock")[0].sku, "C-1");
assert.equal(rows("stock")[0].brand, "Marca teste");
assert.equal(rows("stock")[0].catalogSource, "openfoodfacts");
const otherProduct = { kind: "stock", name: "Outro produto", amount: 1200 };
const badCheckDigit = "7891910000198";
for (const gtin of [badCheckDigit, "123", "1234567A"])
  await send("save", { entry: { ...otherProduct, gtin } }, 400);
for (const gtin of [upc, "0" + upc, "00" + upc])
  await send("save", { entry: { ...otherProduct, gtin } }, 409);
await lookupProduct(owner, badCheckDigit, 400);
await lookupProduct(owner, "0" + upc, 409);
if (process.env.LIZZO_TEST_CATALOG_ONLINE === "1") {
  const result = await lookupProduct(owner, "3017620422003", 200);
  assert.ok(result.product?.name);
  assert.equal(result.product.source, "openfoodfacts");
  console.log("PASS · Consulta pública por GTIN de exemplo");
}
assert.equal((await get(owner, id)).revision, state.revision);
console.log(
  "PASS · SKU e GTIN independentes, dígito verificador e códigos equivalentes",
);
const entry = {
  kind: "sales",
  customer: rows("clients")[0].id,
  employee: rows("staff")[0].id,
  lines: [
    { product, name: "Café", price: 3500, quantity: 1, category: "Mercearia" },
  ],
  delivery: true,
  address: "Rua Teste 1",
  kitchen: true,
  status: "Pendente",
};
const requests = [uid(), uid()];
const race = await Promise.all(
  requests.map((request) => send("sell", { entry, request }, 0)),
);
const winner = requests[race.indexOf(200)];
assert.deepEqual(race.sort(), [200, 409]);
state = await get(owner, id);
assert.equal(rows("stock")[0].quantity, 0);
assert.equal(rows("stock")[0].gtin, upc);
assert.equal(rows("sales").length, 1);
for (const kind of ["finance", "delivery", "kitchen"])
  assert.equal(rows(kind).length, 1);
assert.equal(rows("sales")[0].bonus, 350);
assert.equal(rows("finance")[0].amount, 3500);
await send("sell", { entry }, 409);
await write("sell", { entry, request: winner });
assert.equal(rows("sales").length, 1);
console.log(
  "PASS · Stock race, receipt replay, sale, commission, cash, kitchen and delivery",
);
for (const [kind, status] of [
  ["finance", "Pago"],
  ["delivery", "Em trânsito"],
  ["kitchen", "Pronto"],
]) {
  await write("status", { entry: { kind, status, id: rows(kind)[0].id } });
  assert.equal(rows(kind)[0].status, status);
}
assert.equal(rows("sales")[0].status, "Pago");
const dispatch = rows("delivery")[0];
await save({
  kind: "delivery",
  id: dispatch.id,
  address: "Rua Nova 2",
  name: dispatch.name,
  driver: "Ana",
  status: dispatch.status,
});
assert.equal(rows("delivery")[0].driver, "Ana");
assert.equal(rows("delivery")[0].sale, rows("sales")[0].id);
await write("void", { entry: { kind: "sales", id: rows("sales")[0].id } });
assert.equal(rows("stock")[0].quantity, 1);
for (const kind of ["sales", "finance", "delivery", "kitchen"])
  assert.equal(rows(kind)[0].status, "Cancelado");
await send("void", { entry: { kind: "sales", id: rows("sales")[0].id } }, 400);
await send(
  "status",
  { entry: { kind: "delivery", id: dispatch.id, status: "Entregue" } },
  400,
);
await write("move", {
  entry: { kind: "moves", product, quantity: 4, direction: "Entrada" },
});
assert.equal(rows("stock")[0].quantity, 5);
await save({
  kind: "finance",
  direction: "Saída",
  name: "Aluguel",
  amount: 5000,
  due: "2027-02-01",
  status: "Pendente",
});
assert.equal(rows("finance").length, 2);
console.log(
  "PASS · Payment, logistics, kitchen, reversal, restocking and bills",
);
const appointment = {
  kind: "calendar",
  name: "Serviço",
  employee: rows("staff")[0].id,
  date: "2027-02-03",
  time: "12:00",
  duration: 60,
};
const raceTime = await Promise.all([
  send("save", { entry: appointment }, 0),
  send("save", { entry: appointment }, 0),
]);
assert.deepEqual(raceTime.sort(), [200, 409]);
state = await get(owner, id);
await send("save", { entry: { ...appointment, time: "12:30" } }, 409);
await save({ ...appointment, time: "13:00" });
assert.equal(rows("calendar").length, 2);
console.log("PASS · Overlapping bookings rejected, adjacent bookings accepted");
const key = "mod-" + uid();
const custom = {
  key,
  label: "Chamados",
  fields: [{ key: "info", type: "text", label: "Máquina" }],
};
const changed = {
  ...config,
  enabled: [...config.enabled, key],
  custom: [custom],
};
await write("configure", { config: changed });
await save({ kind: key, name: "Revisão", custom: { info: "Motor" } });
const copy = await send("create", { config: changed });
assert.deepEqual(copy.entries, []);
const isolated = await send("create", {
  config: { ...config, enabled: ["sales"] },
});
const standalone = await post({
  op: "sell",
  id: isolated.org.id,
  revision: isolated.revision,
  entry: {
    kind: "sales",
    status: "Pendente",
    lines: [
      {
        product: "",
        name: "Corte",
        price: 4000,
        quantity: 1,
        category: "Serviço",
      },
    ],
  },
});
assert.equal(standalone.entries.length, 1);
const paid = await post({
  op: "settle",
  id: isolated.org.id,
  revision: standalone.revision,
  entry: { kind: "sales", id: standalone.entries[0].id },
});
assert.equal(paid.entries[0].status, "Pago");
console.log("PASS · Standalone sales with no stock, finance or contacts");
assert.equal(copy.org.config.custom[0].label, "Chamados");
await write("configure", { config: { ...changed, enabled: [] } });
assert.deepEqual(state.entries, []);
await lookupProduct(owner, upc, 403);
await send("save", { entry: { kind: key, name: "Oculto" } }, 403);
await send("sell", { entry }, 403);
await write("configure", { config: changed });
assert.equal(rows(key)[0].custom.info, "Motor");
assert.equal(rows("stock")[0].quantity, 5);
console.log(
  "PASS · Template duplication, feature shutdown, record preservation and reactivation",
);
const check = {
  checkId: "estoque",
  result: "falhou",
  note: "Repetir com duas abas",
};
await send("review", { check: { ...check, note: "" } }, 400);
await send("review", { check: { ...check, checkId: "indefinido" } }, 400);
await write("review", { check });
assert.equal(state.evidence.events[0].action, "review");
assert.equal(state.evidence.reviews[0].note, check.note);
await write("review", {
  check: { ...check, result: "aprovado", note: "Exemplo fictício" },
});
assert.equal(state.evidence.reviews.length, 1);
assert.equal((await get(owner, id)).evidence.reviews[0].result, "aprovado");
assert.equal((await get(owner, copy.org.id)).evidence.reviews.length, 0);
assert.equal((await get(owner, copy.org.id)).evidence.events.length, 0);
console.log(
  "PASS · Roteiro e histórico separados por empresa, resultados persistidos",
);
const before = await send("invite", {
  name: "Operador",
  email: staff + "@example.test",
  allowed: ["clients"],
});
await auth(stranger, "register", 403, { token: before.invite });
await auth(staff, "register", 200, { token: before.invite });
await auth(staff, "logout");
await auth(staff, "login");
await post({ op: "claim", token: before.invite }, 400, owner);
console.log(
  "PASS · Convite vinculado ao e-mail, autenticação do colaborador e recusa de conta incorreta",
);
const claim = await post({ op: "claim", token: before.invite }, 200, staff);
assert(!claim.org.founder);
assert(!claim.evidence);
await lookupProduct(staff, upc, 403);
await get(staff, copy.org.id, 403);
await post(
  {
    op: "save",
    id: copy.org.id,
    revision: 0,
    entry: { kind: "clients", name: "Fora da empresa" },
  },
  403,
  staff,
);
await send("review", { check }, 403, staff);
await send("create", { config }, 403, staff);
assert.equal(
  (
    await fetch(api + "?id=" + id + "&image=" + photo.image, {
      headers: headers(staff),
    })
  ).status,
  403,
);
assert.equal((await get(owner, copy.org.id)).entries.length, 0);
assert(claim.entries.every((e) => e.kind === "clients"));
assert.equal(claim.companies.length, 1);
await post({ op: "claim", token: before.invite }, 400, staff);
state = await get(owner, id);
await send("configure", { config }, 403, staff);
await send(
  "save",
  { entry: { kind: "stock", name: "Teste", amount: 10 } },
  403,
  staff,
);
await send(
  "save",
  { entry: { kind: "clients", name: "Novo cliente" } },
  200,
  staff,
);
state = await get(owner, id);
assert.equal(rows("clients").length, 2);
await write("permissions", {
  member: state.members[0].id,
  allowed: ["delivery"],
});
assert((await get(staff, id)).entries.every((e) => e.kind === "delivery"));
await write("revoke", { member: state.members[0].id });
await get(staff, id, 403);
await get(staff, "", 403);
assert.equal(
  (await fetch(api + "?access=1&id=" + id, { headers: headers(staff) })).status,
  403,
);
await send(
  "save",
  { entry: { kind: "clients", name: "Revogado" } },
  403,
  staff,
);
assert.equal(
  (await get(owner, demo.org.id)).entries.length,
  demo.entries.length,
);
console.log(
  "PASS · Membership, restricted operations, no cross-company reads, permission updates and revocation",
);
const salesApi = api + "/comercial";
async function commercial(user, body, expected = 200) {
  const r = await fetch(salesApi, {
    method: "POST",
    headers: {
      ...headers(user),
      "Content-Type": "application/json",
      "x-nexo": "1",
    },
    body: JSON.stringify(body),
  });
  return receive(r, expected, body.action);
}
const ask = {
  id: uid(),
  action: "lead",
  business: "Loja Teste",
  name: "Contato",
  email: "gerente@example.test",
  sector: "Varejo",
  details: "Controle de entregas e de agendamentos",
};
await commercial(stranger, ask);
await commercial(stranger, ask);
const inbox = async (user, status = 200) =>
  receive(
    await fetch(salesApi + "?view=leads", { headers: headers(user) }),
    status,
    "inbox",
  );
assert.equal((await inbox(owner)).leads.length, 1);
await inbox(stranger, 401);
await commercial(owner, {
  action: "lead-state",
  state: "Em contato",
  id: ask.id,
});
assert.equal((await inbox(owner)).leads[0].state, "Em contato");
console.log(
  "PASS · Formulário de personalização, envio único e gestão pelo fundador",
);
const checkout = {
  action: "simulate",
  business: "Teste Varejo",
  sector: "Loja",
  confirmSimulation: true,
};
await commercial(stranger, checkout, 401);
await auth(stranger, "signup");
await get(stranger, "", 403);
await commercial(stranger, { ...checkout, confirmSimulation: false }, 400);
const plan = await commercial(stranger, checkout);
assert.equal(plan.amount, 14000);
assert.equal(plan.state, "simulada");
assert.equal((await commercial(stranger, checkout)).company, plan.company);
const basic = await get(stranger, plan.company);
assert(!basic.org.founder && !basic.evidence);
assert.equal(basic.companies.length, 1);
assert.equal(basic.entries.length, 0);
assert.deepEqual(basic.org.config.enabled, [
  "sales",
  "stock",
  "finance",
  "clients",
  "reports",
]);
await get(stranger, id, 403);
await lookupProduct(stranger, upc, 403);
await post(
  { op: "configure", id: plan.company, revision: 0, config },
  403,
  stranger,
);
let retail = basic;
// An equivalent code in another company must not prevent registration here.
for (const gtin of ["0" + upc, "96385074", "17891910000194", undefined]) {
  retail = await post(
    {
      op: "save",
      id: plan.company,
      revision: retail.revision,
      entry: { ...otherProduct, gtin },
    },
    200,
    stranger,
  );
}
const inventory = (await get(stranger, plan.company)).entries.filter(
  (e) => e.kind === "stock",
);
assert.deepEqual(
  inventory.map((item) => item.gtin || "").sort(),
  ["", "0036000291452", "17891910000194", "96385074"],
);
console.log(
  "PASS · GTIN por empresa, cadastro manual e formatos GTIN-8, 12, 13 e 14",
);
await inbox(stranger, 403);
await commercial(
  stranger,
  { action: "lead-state", state: "Concluída", id: ask.id },
  403,
);
assert((await get(owner, plan.company)).org.founder);
await auth(stranger, "logout");
await auth(stranger, "login");
assert.equal((await get(stranger)).org.id, plan.company);
await auth(stranger, "logout");
console.log(
  "PASS · Plano mensal simulado por R$ 140, empresa em branco, isolamento e acesso do assinante",
);
state = await get(owner, id);
await auth(owner, "logout");
await auth(staff, "logout");
await lookupProduct(stranger, upc, 401);
export const fixtures = {
  id,
  owner,
  staff,
  photo: photo.image,
  latest: state,
  headers,
  auth,
};
