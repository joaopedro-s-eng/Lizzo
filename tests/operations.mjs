import { checkPanel } from "./platform-accounts.mjs";
import { googleMockEnabled, checkGoogle } from "./google.mjs";
// Only addresses the loopback test server. All organizations and identities are test fixtures.
import { nextLink, mailboxEnabled, assertNoMail } from "./mailbox.mjs";
import assert from "node:assert/strict";
import { createHmac, randomUUID as uid } from "node:crypto";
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
async function authorizeFdb(
  user,
  id,
  status,
  action = "inspect",
  origin = new URL(api).origin,
) {
  const reply = await fetch(api + "/firebird", {
    method: "POST",
    headers: {
      ...headers(user),
      origin,
      "content-type": "application/json",
      "x-nexo": "1",
    },
    body: JSON.stringify({
      id,
      action,
      size: 250,
      sha256: "a".repeat(64),
      sections: action === "export" ? ["produtos"] : [],
    }),
  });
  const data = await reply.json();
  assert.equal(
    reply.status,
    status,
    "Firebird " + action + " · " + (data.error || reply.status),
  );
  if (status === 200) {
    assert.equal(data.endpoint, "http://127.0.0.1:1/v1/" + action);
    const [body, signature] = data.ticket.split(".");
    assert.equal(
      signature,
      createHmac("sha256", process.env.LIZZO_FIREBIRD_SECRET)
        .update(body)
        .digest("base64url"),
    );
    assert(!JSON.stringify(data).includes(process.env.LIZZO_FIREBIRD_SECRET));
    assert(!Buffer.from(body, "base64url").toString().includes(id));
  } else assert.equal(data.ticket, undefined);
}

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
    if (preset)
      assert(cookie.includes("; Secure") && cookie.startsWith("__Host-"));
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
const portal = await get(owner);
assert.equal(portal.platform, true);
assert.deepEqual(portal.spaces, []);
for (const key of ["org", "entries", "members", "email", "evidence"])
  assert(!(key in portal));
assert.equal(portal.subscriptions, 0);
assert.equal(portal.directory.length, 1);
assert.equal(portal.directory[0].kind, "internal");
assert.equal(portal.directory[0].name, "Mercado Aurora");
assert.equal(portal.directory[0].contact, null);
const blank = await post({
  op: "create",
  config: {
    name: "Modelo inicial",
    sector: "Loja",
    brand: "Lizzo",
    enabled: ["stock"],
    accent: "#008561",
    logo: "",
    custom: [],
    names: {},
    compact: false,
  },
});
assert.equal(blank.entries.length, 0);
assert.equal(blank.org.demo, false);
assert.equal((await get(owner)).spaces[0].internal, true);
const demo = await post({ op: "demo" });
assert.equal((await post({ op: "demo" })).org.id, demo.org.id);
assert.deepEqual(
  (await get(owner)).spaces.map((item) => item.id),
  [blank.org.id],
);
assert.equal(
  (
    await fetch(api + "?preferred=" + demo.org.id, {
      headers: headers(owner),
    }).then((r) => r.json())
  ).platform,
  true,
);
await post({ op: "invite", id: demo.org.id, revision: 0 }, 403);
console.log(
  "PASS · Fundador inicia sem empresa ou dados operacionais. Mercado interno sem vínculo ou convite",
);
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
  method: "Dinheiro",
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
await send(
  "status",
  { entry: { kind: "finance", id: rows("finance")[0].id, status: "Pago" } },
  409,
);
await send(
  "settle",
  { entry: { kind: "sales", id: rows("sales")[0].id } },
  400,
);
await write("settle", {
  cashReceived: 3500,
  entry: { kind: "sales", id: rows("sales")[0].id },
});
assert.equal(rows("finance")[0].status, "Pago");
for (const [kind, status] of [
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
    method: "Dinheiro",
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
  cashReceived: 4000,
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
  "receive",
  { entry: { kind: "moves", receipt: [{ product, quantity: 1 }] } },
  403,
  staff,
);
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
{
  let store = await post({
    op: "create",
    config: { ...config, name: "Recebimento" },
  });
  const run = async (op, body, status = 200) => {
    const result = await post(
      { op, id: store.org.id, revision: store.revision, ...body },
      status,
    );
    if (status === 200) store = result;
  };
  const stock = (name, unit, gtin = "") => ({
    entry: { kind: "stock", name, amount: 1900, cost: 1000, unit, gtin },
  });
  await run("save", stock("Produto A", "un", "3017620422003"));
  const first = store.entries[0].id;
  await run("save", stock("Repetido", "un", "03017620422003"), 409);
  await run("save", stock("Inválido", "un", "3017620422004"), 400);
  await run("save", stock("Produto B", "kg"));
  const second = store.entries.find((e) => e.name === "Produto B").id;
  const batch = (receipt, documentNo = "Pedido A") => ({
    entry: { kind: "moves", receipt, documentNo, notes: "Conferido" },
  });
  const a = { product: first, quantity: 2, cost: 1250 };
  const b = { product: second, quantity: 0.375 };
  await run("receive", batch([b, { ...a, quantity: 0.5 }]), 400);
  await run("receive", batch([a, { ...b, product }]), 400);
  await run("receive", batch([a, { ...b, quantity: 0 }]), 400);
  await run("receive", batch(Array(101).fill(a)), 400);
  const before = await get(owner, store.org.id);
  assert.equal(before.revision, store.revision);
  assert(
    before.entries.every(
      (e) => e.kind === "stock" && e.quantity === 0 && e.cost === 1000,
    ),
  );
  const request = {
    ...batch([a, b, { product: first, quantity: 1 }]),
    request: uid(),
    revision: store.revision,
  };
  await run("receive", request);
  const revision = store.revision;
  await run("receive", request);
  assert.equal(store.revision, revision);
  await run("receive", batch([a], " pedido a "), 409);
  const saved = await get(owner, store.org.id);
  const find = (key) => saved.entries.find((e) => e.id === key);
  assert.equal(find(first).quantity, 3);
  assert.equal(find(first).cost, 1250);
  assert.equal(find(second).quantity, 0.375);
  assert.equal(find(second).cost, 1000);
  const movements = saved.entries.filter((e) => e.kind === "moves");
  assert.equal(movements.length, 3);
  assert(
    movements.every(
      (e) =>
        e.documentNo === "Pedido A" &&
        e.notes === "Conferido" &&
        e.direction === "Entrada",
    ),
  );
  assert.equal(
    movements.reduce((sum, e) => sum + e.amount, 0),
    4125,
  );
  assert(!saved.entries.some((e) => e.kind === "finance"));
  await run("configure", {
    config: { ...store.org.config, disabled: ["receive"] },
  });
  await run("receive", batch([a], ""), 403);
  assert.equal((await get(owner, store.org.id)).revision, store.revision);
  const unit = { name: "Bandeja", symbol: "bdj", fractional: false };
  const promotion = {
    id: uid(),
    name: "Oferta",
    type: "percent",
    value: 1000,
    start: "",
    end: "",
    active: true,
    cpf: true,
    product: first,
  };
  await run(
    "configure",
    {
      config: { ...store.org.config, promotions: [{ ...promotion, product }] },
    },
    409,
  );
  await run("configure", {
    config: { ...store.org.config, units: [unit], promotions: [promotion] },
  });
  await run("save", stock("Bandeja pequena", unit.symbol));
  await run("configure", { config: { ...store.org.config, units: [] } }, 409);
  const discounted = {
    kind: "sales",
    method: "Dinheiro",
    amount: 1710,
    lines: [
      {
        name: "Produto A",
        product: first,
        quantity: 1,
        category: "",
        price: 1900,
      },
    ],
    adjustment: { type: "promotion", id: promotion.id, cpfConfirmed: true },
  };
  const sellWithOffer = (patch, status) =>
    run(
      "sell",
      { cashReceived: 1710, entry: { ...discounted, ...patch } },
      status,
    );
  await sellWithOffer({ amount: 1 }, 409);
  await sellWithOffer(
    { adjustment: { ...discounted.adjustment, cpfConfirmed: false } },
    400,
  );
  await sellWithOffer({}, 200);
  const discountedSale = store.entries.find(
    (e) => e.kind === "sales" && e.discount,
  );
  assert.equal(discountedSale.amount, 1710);
  assert.equal(discountedSale.discount.amount, 190);
  assert.equal(discountedSale.collections[0].amount, 1710);
  assert.equal(store.entries.find((e) => e.id === first).quantity, 2);
  console.log(
    "PASS · Custom units, promotion ownership, CPF, discount and net payment",
  );
  await run("save", { entry: { kind: "clients", name: "Cliente de teste" } });
  const customer = store.entries.find((e) => e.kind === "clients").id;
  const due = "2099-12-31";
  await run("sell", {
    entry: {
      kind: "sales",
      method: "Fiado",
      customer,
      due,
      lines: [
        {
          name: "Item",
          product: "",
          category: "Item",
          quantity: 1,
          price: 420,
        },
      ],
    },
  });
  const saleId = store.entries.find((e) => e.kind === "sales" && e.credit).id;
  const collect = (amount) => ({
    entry: { kind: "sales", id: saleId, amount, method: "Transferência" },
    paymentReference: "teste-" + amount,
    paymentConfirmed: true,
  });
  await run("settle", collect(170));
  assert.equal(store.entries.find((e) => e.id === saleId).remaining, 250);
  for (const moduleId of ["finance", "sales", "clients"]) {
    const enabled = store.org.config.enabled.filter(
      (k) => k !== moduleId && k !== "commission",
    );
    await run("configure", { config: { ...store.org.config, enabled } }, 409);
  }
  await run("settle", collect(251), 400);
  await run("settle", collect(250));
  assert.equal(store.entries.find((e) => e.id === saleId).status, "Pago");
  await run("settle", collect(250), 400);
  await run(
    "configure",
    { config: { ...store.org.config, labelTemplates: [{ name: "Inválido" }] } },
    400,
  );
  console.log(
    "PASS · Partial credit sale, module protection and label validation",
  );
  console.log(
    "PASS · Stock receipts, atomicity, costs, duplicate documents, GTIN and company isolation",
  );
}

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
  business: "Teste Pizzaria",
  sector: "Pizzaria",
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
assert(
  basic.org.config.enabled.includes("kitchen") &&
    basic.org.config.enabled.includes("delivery") &&
    !basic.org.config.enabled.includes("calendar"),
);
assert.equal(basic.org.config.sector, "Pizzaria");
assert.equal(basic.support.expires, null);
assert.equal(basic.hasAI, false);
assert.equal(basic.firebirdOrigin, preset ? "http://127.0.0.1:1" : undefined);
await authorizeFdb(stranger, plan.company, preset ? 200 : 503);
await authorizeFdb(stranger, id, 403);
await authorizeFdb(owner, id, 403);
await authorizeFdb("no-session", plan.company, 401);
if (preset) {
  await authorizeFdb(stranger, plan.company, 200, "export");
  await authorizeFdb(
    stranger,
    plan.company,
    403,
    "inspect",
    "https://outra.example",
  );
}
await get(stranger, id, 403);
await lookupProduct(stranger, upc, 403);
await post(
  { op: "review", id: plan.company, revision: 0, check },
  403,
  stranger,
);
await inbox(stranger, 403);
await commercial(
  stranger,
  { action: "lead-state", state: "Concluída", id: ask.id },
  403,
);
assert.equal(basic.org.manager, true);
assert.deepEqual(basic.members, []);
await commercial(owner, checkout, 403);
await post({ op: "demo" }, 403, stranger);
await post({ op: "create", config }, 403, stranger);
await get(owner, plan.company, 403);
assert(!(await get(owner)).spaces.some((s) => s.id === plan.company));
assert.equal((await get(owner)).subscriptions, 1);
await post(
  {
    op: "invite",
    id: plan.company,
    revision: 0,
    name: "Gestor",
    email: stranger + "@example.test",
    allowed: ["sales"],
  },
  400,
  stranger,
);
await post(
  { op: "revoke", id: plan.company, revision: 0, member: uid() },
  403,
  stranger,
);
await post({ op: "save", id: plan.company, revision: 0 }, 403);
for (const query of ["&access=1", "&image=" + photo.image]) {
  assert.equal(
    (
      await fetch(api + "?id=" + plan.company + query, {
        headers: headers(owner),
      })
    ).status,
    403,
  );
}
const inviteFounder = await post(
  {
    op: "invite",
    id: plan.company,
    revision: 0,
    name: "Suporte",
    email: owner + "@example.test",
    allowed: ["clients"],
  },
  200,
  stranger,
);
const shared = await post({ op: "claim", token: inviteFounder.invite });
assert(!shared.org.founder && !shared.org.manager && !shared.evidence);
assert.deepEqual(shared.org.config.enabled, ["clients"]);
assert.deepEqual(shared.members, []);
await post({ op: "invite", id: plan.company, revision: 1 }, 403);
await post({ op: "configure", id: plan.company, revision: 1, config }, 403);
const team = await get(stranger, plan.company);
assert.equal(team.members.length, 1);
await post(
  {
    op: "revoke",
    id: plan.company,
    member: team.members[0].id,
    revision: team.revision,
  },
  200,
  stranger,
);
await get(owner, plan.company, 403);
console.log(
  "PASS · Assinante controla acesso. Fundador sem acesso implícito, convite limitado e revogação",
);
// Empresa do assinante, independente do modelo interno e da conta fundadora.
const storeOp = async (user, op, body = {}, status = 200) => {
  const current = await get(user, plan.company);
  return post(
    { id: plan.company, revision: current.revision, op, ...body },
    status,
    user,
  );
};
const original = basic.org.config;
const five = ["sales", "stock", "finance", "clients", "reports"];
const reduced = {
  ...original,
  enabled: five,
  brand: "Alameda",
  accent: "#1751af",
  names: { sales: "Pedidos" },
};
await storeOp(stranger, "configure", { config: reduced });
assert.deepEqual((await get(stranger, plan.company)).org.config, reduced);
await storeOp(
  stranger,
  "configure",
  { config: { ...reduced, enabled: ["commission"] } },
  400,
);
await storeOp(
  stranger,
  "configure",
  { config: { ...reduced, enabled: ["expiry"] } },
  400,
);
const customOrder = {
  key: "mod-encomendas",
  label: "Encomendas",
  fields: [{ key: "obs", label: "Observação", type: "text" }],
};
const expanded = {
  ...reduced,
  enabled: [...original.enabled, customOrder.key],
  custom: [customOrder],
  labelTemplates: [
    {
      name: "Gôndola da loja",
      width: 100,
      height: 35,
      paper: "#ffff00",
      ink: "#000000",
      font: "Arial",
      note: "Modelo interno",
      fields: ["name", "store", "note", "unit", "sku", "barcode", "price"].map(
        (key, i) => ({
          key,
          x: 0,
          y: 14 * i,
          w: 100,
          h: 14,
          visible: true,
          mask: false,
        }),
      ),
    },
  ],
};
const full = await storeOp(stranger, "configure", { config: expanded });
assert.deepEqual(full.org.config, expanded);
assert(!full.org.founder && !full.evidence);
await storeOp(
  stranger,
  "invite",
  {
    name: "Inválido",
    email: staff + "@example.test",
    allowed: ["@lizzo-support"],
  },
  400,
);
const employeeInvite = await storeOp(stranger, "invite", {
  name: "Equipe",
  email: staff + "@example.test",
  allowed: ["kitchen", "sales"],
});
const memberSession = await post(
  { op: "claim", token: employeeInvite.invite },
  200,
  staff,
);
assert.equal(memberSession.org.config.labelTemplates, undefined);
assert.equal(
  memberSession.companies.find((c) => c.id === plan.company).config
    .labelTemplates,
  undefined,
);
assert(
  !memberSession.support &&
    !memberSession.org.manager &&
    !memberSession.org.supportUntil,
);
await storeOp(staff, "configure", { config: original }, 403);
await storeOp(staff, "support-grant", { confirm: true }, 403);
await storeOp(staff, "support-revoke", {}, 403);
await storeOp(staff, "review", { check }, 403);
await storeOp(staff, "import-catalog", { confirm: true }, 403);
await authorizeFdb(staff, plan.company, 403);
const off = await storeOp(stranger, "configure", {
  config: { ...expanded, enabled: [] },
});
assert.equal(off.org.config.enabled.length, 0);
await authorizeFdb(stranger, plan.company, 403, "export");
assert.deepEqual((await get(staff, plan.company)).org.config.enabled, []);
await storeOp(stranger, "configure", { config: expanded });
assert.deepEqual((await get(staff, plan.company)).org.config.enabled, []);
console.log(
  "PASS · Doze recursos no Essencial, edição de identidade, campos e módulos pelo dono, sem promoção da equipe",
);
await storeOp(stranger, "support-grant", {}, 400);
await get(owner, plan.company, 403);
const granted = await storeOp(stranger, "support-grant", { confirm: true });
assert(
  granted.support.expires > Date.now() &&
    granted.support.expires <= Date.now() + 86400000,
);
assert.equal(granted.members.length, 1);
await authorizeFdb(owner, plan.company, 403);
console.log(
  "PASS · Firebird restrito à loja e ao titular, com bloqueio do suporte e de módulos desligados",
);
const another = await commercial(staff, {
  ...checkout,
  business: "Outra loja",
});
assert.notEqual(another.company, plan.company);
assert.equal(
  (await get(staff, another.company)).org.config.labelTemplates,
  undefined,
);
await get(owner, another.company, 403);
await get(stranger, another.company, 403);
await post(
  { op: "support-grant", id: another.company, revision: 0, confirm: true },
  403,
  stranger,
);
await storeOp(staff, "support-grant", { confirm: true }, 403);
await storeOp(staff, "configure", { config: original }, 403);
const support = await get(owner, plan.company);
assert.equal(support.org.supportUntil, granted.support.expires);
assert(
  !support.evidence &&
    !support.org.manager &&
    !support.org.founder &&
    !support.support,
);
assert.deepEqual(support.org.config, expanded);
assert(
  (await get(owner)).spaces.some(
    (space) =>
      space.id === plan.company &&
      space.supportUntil === granted.support.expires,
  ),
);
for (const op of [
  "import-catalog",
  "support-grant",
  "support-revoke",
  "review",
  "invite",
  "permissions",
  "revoke",
  "create",
])
  await storeOp(owner, op, { confirm: true, config: original, check }, 403);
const adjusted = await storeOp(owner, "configure", {
  config: { ...expanded, brand: "Marca de teste", enabled: ["clients"] },
});
assert.equal(adjusted.org.config.brand, "Marca de teste");
const assisted = await storeOp(owner, "save", {
  entry: { kind: "clients", name: "Cadastro assistido" },
});
assert.equal(assisted.entries.length, 1);
const view = await get(stranger, plan.company);
assert.deepEqual(
  view.support.events.slice(0, 3).map((e) => e.action),
  ["save", "configure", "support-grant"],
);
// O dono pode encerrar o suporte mesmo com a tela aberta antes da alteração do fundador.
const ended = await post(
  { op: "support-revoke", id: plan.company, revision: granted.revision },
  200,
  stranger,
);
assert.equal(ended.support.expires, null);
assert.equal(ended.support.events[0].action, "support-revoke");
assert.equal(ended.entries.length, 1);
await get(owner, plan.company, 403);
await post(
  {
    op: "configure",
    id: plan.company,
    revision: ended.revision,
    config: expanded,
  },
  403,
  owner,
);
assert(!(await get(owner)).spaces.some((space) => space.id === plan.company));
assert.equal(
  (
    await fetch(api + "?access=1&id=" + plan.company, {
      headers: headers(owner),
    })
  ).status,
  403,
);
await storeOp(stranger, "configure", { config: expanded });
await storeOp(stranger, "revoke", { member: ended.members[0].id });
await get(staff, plan.company, 403);
console.log(
  "PASS · Só o dono autoriza suporte. Fundador personaliza e opera sem gerenciar acessos ou homologar, com histórico e revogação",
);
// An equivalent code in another company must not prevent registration here.
for (const gtin of ["0" + upc, "96385074", "17891910000194", undefined]) {
  await storeOp(stranger, "save", { entry: { ...otherProduct, gtin } });
}
const inventory = (await get(stranger, plan.company)).entries.filter(
  (e) => e.kind === "stock",
);
assert.deepEqual(inventory.map((item) => item.gtin || "").sort(), [
  "",
  "0036000291452",
  "17891910000194",
  "96385074",
]);
console.log(
  "PASS · GTIN por empresa, cadastro manual e formatos GTIN-8, 12, 13 e 14",
);
{
  const op = "import-catalog";
  const packet = {
    formato: "lizzo.cadastros.v1",
    fornecedores: [{ nome: "Cooperativa QA" }],
    clientes: [{ nome: "Cliente de teste", email: "contato@example.test" }],
    produtos: [
      {
        nome: "Farinha",
        sku: "IMP-01",
        preco: 12.35,
        custo: 8.1,
        unidade: "kg",
        saldo: 1.25,
        fornecedor: "Cooperativa QA",
      },
    ],
  };
  const before = await get(stranger, plan.company);
  await storeOp(stranger, op, { packet }, 400);
  await storeOp(
    stranger,
    op,
    { packet: { ...packet, company: another.company }, confirm: true },
    400,
  );
  await storeOp(
    stranger,
    op,
    {
      packet: {
        ...packet,
        produtos: [
          ...packet.produtos,
          { nome: "Conflito", preco: 4, sku: "imp-01" },
        ],
      },
      confirm: true,
    },
    409,
  );
  const unchanged = await get(stranger, plan.company);
  assert.equal(unchanged.revision, before.revision);
  assert.equal(unchanged.entries.length, before.entries.length);
  const imported = await storeOp(stranger, op, { packet, confirm: true });
  const added = imported.entries.find((e) => e.sku === "IMP-01");
  assert.equal(added.amount, 1235);
  assert.equal(
    added.supplier,
    imported.entries.find((e) => e.name === "Cooperativa QA").id,
  );
  assert.equal(
    imported.entries.find((e) => e.product === added.id).quantity,
    1.25,
  );
  assert.equal(imported.log[0].action, op);
  assert(!imported.log[0].target.includes("@"));
  const replay = await storeOp(stranger, op, { packet, confirm: true });
  assert.equal(replay.revision, imported.revision);
  assert.equal(replay.entries.length, before.entries.length + 4);
  await storeOp(
    stranger,
    op,
    { packet, confirm: true, revision: before.revision },
    409,
  );
  assert(!(await get(owner, id)).entries.some((e) => e.sku === "IMP-01"));
  console.log(
    "PASS · Importação por titular, atomicidade, revisão, isolamento e reenvio sem duplicar saldo",
  );
}
if (process.env.LIZZO_TEST_WA === "local" && !preset) {
  const wa = api + "/whatsapp";
  const check = await fetch(
    wa + "?hub.mode=subscribe&hub.verify_token=local-verify&hub.challenge=123",
  );
  assert.equal(await check.text(), "123");
  const contact = "5511000000000";
  const body = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              metadata: { phone_number_id: "999888777" },
              messages: [
                {
                  id: uid(),
                  from: contact,
                  type: "text",
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  text: { body: "Mensagem fictícia" },
                },
              ],
            },
          },
        ],
      },
    ],
  });
  const sendEvent = (key) =>
    fetch(wa, {
      method: "POST",
      headers: {
        "x-hub-signature-256":
          "sha256=" + createHmac("sha256", key).update(body).digest("hex"),
        "Content-Type": "application/json",
      },
      body,
    });
  assert.equal((await sendEvent("invalid")).status, 403);
  for (let i = 0; i < 2; i++)
    assert.equal((await sendEvent("local-hook-secret")).status, 200);
  assert.equal((await fetch(wa, { headers: headers(stranger) })).status, 403);
  const inbox = await receive(
    await fetch(wa + "?contact=" + contact, { headers: headers(owner) }),
    200,
    "WhatsApp",
  );
  assert.equal(inbox.contacts.length, 1);
  assert.equal(inbox.messages.length, 1);
  assert.equal(inbox.messages[0].body, "Mensagem fictícia");
  console.log(
    "PASS · Webhook local, assinatura, destinatário, duplicidade e acesso da administração",
  );
}
const chatUrl = api + "/atendimento?id=" + plan.company;
async function chat(user, fields, status = 201) {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) body.set(k, v);
  return receive(
    await fetch(chatUrl, {
      method: "POST",
      headers: { ...headers(user), "x-nexo": "1" },
      body,
    }),
    status,
    "chat",
  );
}
await chat(stranger, { text: "  " }, 400);
await chat(stranger, { phone: "5511999999999" }, 403);
await chat(
  owner,
  { phone: "5511999999999", customerPhone: "5511988888888" },
  200,
);
await chat(
  stranger,
  { photo: new Blob(["inválido"], { type: "video/webm" }) },
  400,
);
const attachment = await chat(stranger, {
  photo: new Blob([readFileSync("public/catalog/coffee.webp")], {
    type: "image/webp",
  }),
});
assert(attachment.photo && !attachment.staff);
await chat(stranger, { text: "Como faço a entrada?" });
const answer = await chat(owner, { text: "Use o estoque." });
assert(answer.staff && answer.author === (await get(owner)).user);
const thread = await receive(
  await fetch(chatUrl, { headers: headers(stranger) }),
  200,
  "conversa",
);
assert.equal(thread.messages.length, 3);
assert.equal(thread.phone, "5511999999999");
assert.equal(thread.customerPhone, undefined);
const contacts = await receive(
  await fetch(chatUrl, { headers: headers(owner) }),
  200,
  "contatos",
);
assert.equal(contacts.customerPhone, "5511988888888");
const inboxRows = await receive(
  await fetch(api + "/atendimento", { headers: headers(owner) }),
  200,
  "painel",
);
assert(inboxRows.some((r) => r.company === plan.company && r.staff));
for (const [who, code] of [
  [owner, 200],
  [stranger, 200],
  [staff, 403],
]) {
  const r = await fetch(chatUrl + "&photo=" + attachment.id, {
    headers: headers(who),
  });
  assert.equal(r.status, code);
  await r.arrayBuffer();
}
await receive(
  await fetch(api + "?id=" + plan.company + "&image=" + attachment.id, {
    headers: headers(stranger),
  }),
  403,
  "isolamento da foto",
);
assert(
  !(await get(stranger, plan.company)).entries.some((e) => e.kind === "chat"),
);
console.log(
  "PASS · Atendimento, foto ou texto obrigatório, autor, WhatsApp e privacidade",
);
const closeChat = { action: "close", messageId: answer.id };
const rateChat = { action: "rate", messageId: answer.id, rating: "5" };
await chat(stranger, closeChat, 403);
await chat(owner, rateChat, 403);
await chat(staff, rateChat, 403);
await chat(stranger, rateChat, 409);
await chat(owner, { ...closeChat, messageId: attachment.id }, 409);
assert((await chat(owner, closeChat, 200)).closure.closedAt);
await chat(owner, closeChat, 409);
for (const rating of ["0", "6", "3.1"])
  await chat(stranger, { ...rateChat, rating }, 400);
const concurrent = await Promise.all(
  ["5", "4"].map((rating) => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ ...rateChat, rating }))
      form.set(k, v);
    return fetch(chatUrl, {
      method: "POST",
      body: form,
      headers: { ...headers(stranger), "x-nexo": "1" },
    });
  }),
);
assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
const rating = (await concurrent.find((r) => r.ok).json()).closure.rating;
assert([4, 5].includes(rating));
const settledInbox = await receive(
  await fetch(api + "/atendimento", { headers: headers(owner) }),
  200,
  "encerrados",
);
assert(
  settledInbox.some(
    (r) =>
      r.company === plan.company &&
      r.closed &&
      r.preview.includes(rating + "/5"),
  ),
);
await chat(stranger, { text: "Uma nova dúvida" });
await chat(stranger, rateChat, 409);
const newThread = await receive(
  await fetch(chatUrl, { headers: headers(stranger) }),
  200,
  "novo atendimento",
);
assert.equal(newThread.messages.at(-2).closure.rating, rating);
assert(!newThread.messages.at(-1).closure);
assert(!newThread.messages.at(-1).staff);
console.log(
  "PASS · Encerramento, nota única, concorrência, isolamento e novo atendimento",
);
const baseProduct = inventory[0];
const batch = async (op, entry, status = 200) =>
  storeOp(stranger, op, { entry }, status);
const withGrade = await batch("variants", {
  kind: "stock",
  id: baseProduct.id,
  variants: ["Azul / P", "Preto / M"],
});
const child = withGrade.entries.find((e) => e.parentId === baseProduct.id);
const shipment = {
  kind: "moves",
  documentNo: "NF 123",
  receipt: [
    { product: child.id, quantity: 5, cost: 500 },
    { product: baseProduct.id, quantity: 3 },
  ],
};
const received = await batch("receive", shipment);
assert.equal(received.entries.find((e) => e.id === child.id).quantity, 5);
assert.equal(received.entries.find((e) => e.id === baseProduct.id).quantity, 3);
await batch("receive", shipment, 409);
const tillOp = (category, amount, status = 200) =>
  batch("till", { kind: "finance", category, amount, notes: "Teste" }, status);
await tillOp("Abertura", 1000);
await tillOp("Abertura", 1000, 409);
await tillOp("Suprimento", 500);
await tillOp("Sangria", 2000, 409);
await tillOp("Sangria", 300);
const saleBody = {
  kind: "sales",
  method: "Dinheiro",
  lines: [
    {
      product: child.id,
      quantity: 1,
      price: child.amount,
      name: child.name,
      category: "",
    },
  ],
};
const order = {
  checkout: true,
  registerId: "main",
  entry: saleBody,
  request: uid(),
  cashReceived: child.amount + 100,
};
await storeOp(
  stranger,
  "sell",
  { ...order, cashReceived: child.amount - 1 },
  400,
);
const sold = await storeOp(stranger, "sell", order);
const repeated = await storeOp(stranger, "sell", order);
assert.equal(repeated.revision, sold.revision);
const receipts = repeated.entries.filter(
  (e) => e.checkoutRequest === order.request,
);
assert.equal(receipts.length, 1);
assert.equal(receipts[0].cashReceived, order.cashReceived);
assert.equal(receipts[0].amount, child.amount);
assert.equal(sold.entries.find((e) => e.id === child.id).quantity, 4);
assert.equal(sold.entries.find((e) => e.id === baseProduct.id).quantity, 3);
const soldId = sold.entries.find((e) => e.kind === "sales").id;
await batch("void", { kind: "sales", id: soldId });
const pixRequest = {
  request: uid(),
  registerId: "main",
  checkout: true,
  entry: { ...saleBody, method: "Pix" },
};
await storeOp(
  stranger,
  "sell",
  { ...pixRequest, paymentConfirmed: true, paymentReference: "fake" },
  409,
);
if (!preset) {
  const generated = await storeOp(stranger, "sell", {
    ...pixRequest,
    pixAction: "generate",
  });
  assert(
    generated.demo &&
      !generated.confirmed &&
      generated.code.includes("SEM-VALOR"),
  );
  assert.equal(
    (await storeOp(stranger, "sell", { ...pixRequest, pixAction: "check" }))
      .txid,
    generated.txid,
  );
  await storeOp(stranger, "sell", pixRequest, 409);
  assert.equal(
    (await get(stranger, plan.company)).entries.find((e) => e.id === child.id)
      .quantity,
    5,
  );
  const approved = await storeOp(stranger, "sell", {
    ...pixRequest,
    pixAction: "simulate",
  });
  assert(approved.confirmed);
  await storeOp(
    stranger,
    "sell",
    { ...pixRequest, entry: { ...pixRequest.entry, status: "Pendente" } },
    409,
  );
  await storeOp(
    stranger,
    "sell",
    {
      ...pixRequest,
      cashReceived: 5000,
      entry: { ...pixRequest.entry, method: "Dinheiro" },
    },
    409,
  );
  await storeOp(
    stranger,
    "sell",
    {
      ...pixRequest,
      entry: {
        ...pixRequest.entry,
        lines: [{ ...saleBody.lines[0], quantity: 2 }],
      },
    },
    409,
  );
  const success = await storeOp(stranger, "sell", pixRequest);
  const pixSale = success.entries.find(
    (e) => e.checkoutRequest === pixRequest.request,
  );
  assert.equal(pixSale.status, "Pago");
  assert(pixSale.collections[0].simulated);
  assert.equal(
    (await storeOp(stranger, "sell", pixRequest)).revision,
    success.revision,
  );
} else {
  await storeOp(
    stranger,
    "sell",
    { ...pixRequest, pixAction: "simulate" },
    409,
  );
  const card = {
    registerId: "main",
    entry: { ...saleBody, method: "Cartão de débito" },
  };
  await storeOp(stranger, "sell", card, 400);
  await storeOp(stranger, "sell", {
    ...card,
    paymentConfirmed: true,
    paymentReference: "nsu-001",
  });
}
console.log(
  "PASS · Pagamento obrigatório, QR isolado em homologação, baixa única e trava do Financeiro",
);
const closed = await tillOp("Fechamento", 1150);
assert.equal(
  closed.entries.find((e) => e.kind === "till" && e.category === "Fechamento")
    .expected,
  1200,
);
await batch("sell", saleBody, 409);
await storeOp(
  stranger,
  "sell",
  { checkout: true, registerId: "main", entry: { ...saleBody, method: "Pix" } },
  409,
);
const locked = {
  ...expanded,
  disabled: ["receive", "till", "checkout"],
  supportBlocked: ["configure", "stock"],
};
await storeOp(stranger, "configure", { config: locked });
await storeOp(
  stranger,
  "sell",
  { checkout: true, registerId: "main", entry: { ...saleBody, method: "Pix" } },
  403,
);
await batch("receive", shipment, 403);
await tillOp("Abertura", 0, 403);
await storeOp(stranger, "support-grant", { confirm: true });
await storeOp(owner, "configure", { config: expanded }, 403);
await storeOp(owner, "save", { entry: otherProduct }, 403);
await storeOp(stranger, "support-revoke");
await storeOp(stranger, "configure", { config: expanded });
console.log(
  "PASS · Grade, documento, saldo, estorno, Pix, fechamento e limites de suporte",
);
const profile = async (user, body, status = 200, view = "") =>
  receive(
    await fetch(api + "/perfil" + view, {
      headers: {
        ...headers(user),
        "x-nexo": "1",
        "Content-Type": "application/json",
      },
      ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
    }),
    status,
    "perfil " + (body?.action || "ler"),
  );
const fields = { name: "Ana Silva", representation: "Direção" };
for (const who of [stranger, owner]) {
  await profile(who, null, 403, "?view=requests");
  await profile(who, { action: "request", ...fields }, 400);
  await profile(who, { action: "approve", ticket: uid() }, 400);
  await profile(
    who,
    { action: "save", ...fields, account: basic.account },
    400,
  );
  await profile(who, { action: "save", ...fields, isOwner: true }, 400);
  await profile(
    who,
    { action: "save", ...fields, email: "fake@example.test" },
    400,
  );
}
await profile(owner, {
  action: "save",
  name: "João",
  representation: "Fundador",
});
await profile(stranger, { action: "save", ...fields });
assert.equal((await get(owner)).user, "João");
const updated = await profile(stranger);
assert.deepEqual(Object.keys(updated).sort(), [
  "admin",
  "email",
  "name",
  "representation",
]);
assert.equal(updated.name, fields.name);
assert.equal(updated.admin, false);
assert(!(await get(stranger)).platformAdmin);
const directory = (await get(owner)).directory;
const customer = directory.find((row) => row.id === plan.company);
assert.deepEqual(Object.keys(customer).sort(), [
  "amount",
  "contact",
  "created",
  "id",
  "kind",
  "name",
  "representation",
  "sector",
  "state",
]);
assert.equal(customer.contact, fields.name);
assert.equal(customer.representation, fields.representation);
assert.equal(customer.kind, "client");
assert.equal(customer.name, checkout.business);
assert.equal(customer.amount, 14000);
assert.equal(customer.state, "simulada");
assert(!JSON.stringify(directory).includes("@example.test"));
assert(!("directory" in basic));
assert(!("directory" in (await get(owner, id))));
await get(owner, plan.company, 403);
console.log(
  "PASS · Somente o titular edita seu perfil. A empresa mostra o responsável atualizado sem abrir a operação",
);
const credential = async (body, status = 200, who) =>
  receive(
    await fetch(api + "/auth", {
      method: "POST",
      headers: {
        ...headers(who),
        "x-nexo": "1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }),
    status,
    body.action,
  );
for (const who of [stranger, owner]) {
  await credential(
    { action: "password", current: pass, next: uid() },
    403,
    who,
  );
  await credential(
    { action: "recover-me", email: stranger + "@example.test" },
    400,
    who,
  );
  await credential({ action: "reset", password: uid() }, 400, who);
}
await credential({ action: "recover-me" }, 401);
await credential({ action: "check-reset", token: "f".repeat(64) }, 400);
console.log("PASS · Troca direta de senha bloqueada para cliente e fundador");
if (mailboxEnabled()) {
  const origin = new URL(api).origin;
  const request = async (who) => {
    const receipt = await credential({
      action: "recover",
      email: who + "@example.test",
    });
    assert.deepEqual(receipt, { accepted: true });
    return nextLink(who, origin);
  };
  assert.deepEqual(
    await credential({ action: "recover", email: uid() + "@example.test" }),
    { accepted: true },
  );
  const stale = await request(owner);
  for (const who of [owner, stranger]) {
    const firstSession = headers(who);
    cookies.delete(who);
    await auth(who, "login");
    const next = uid() + uid();
    assert.deepEqual(await credential({ action: "recover-me" }, 200, who), {
      accepted: true,
    });
    const token = await nextLink(who, origin);
    if (who === owner) {
      assert.notEqual(token, stale);
      await credential({ action: "check-reset", token: stale }, 400);
    }
    await credential({ action: "check-reset", token });
    await credential({ action: "check-reset", token });
    await credential(
      { action: "reset", token, password: next, confirmation: uid() },
      400,
    );
    await credential(
      {
        action: "reset",
        token,
        password: next,
        confirmation: next,
        account: basic.account,
      },
      400,
    );
    await get(who);
    const finish = {
      action: "reset",
      token,
      password: next,
      confirmation: next,
    };
    const outcomes = await Promise.all([
      credential(finish, 0),
      credential(finish, 0),
    ]);
    assert.deepEqual(outcomes.sort(), [200, 400]);
    await credential(finish, 400);
    await get(who, "", 401);
    assert.equal((await fetch(api, { headers: firstSession })).status, 401);
    await auth(who, "login", 401);
    await auth(who, "login", 200, { password: next });
    assert.equal((await profile(who)).admin, who === owner);
    const again = await request(who);
    await credential({
      action: "reset",
      token: again,
      password: pass,
      confirmation: pass,
    });
    await auth(who, "login");
  }
  await credential({ action: "recover", email: owner + "@example.test" }, 429);
  assertNoMail();
  console.log(
    "PASS · Link por e-mail para titular e cliente, resposta neutra, invalidação, uso único concorrente, limite e encerramento de sessões",
  );
}
await auth(stranger, "logout");
await auth(stranger, "login");
assert.equal((await get(stranger)).org.id, plan.company);
if (!preset) {
  const managerPassword = uid(),
    clerkPassword = "123456";
  const switchSeat = async (login, password, status = 200) =>
    receive(
      await fetch(api + "/operador", {
        method: "POST",
        headers: {
          ...headers(stranger),
          "x-nexo": "1",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          login ? { action: "login", login, password } : { action: "lock" },
        ),
      }),
      status,
      "operador",
    );
  const manage = (op, body, status = 200) =>
    storeOp(stranger, op, body, status);
  const internal = async (path, body, status = 200) =>
    receive(
      await fetch(api + "/" + path, {
        method: "POST",
        headers: {
          ...headers(stranger),
          "x-nexo": "1",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }),
      status,
      path,
    );
  const invoice = await internal("assinatura", { action: "simulate" });
  assert.equal(invoice.list[0].state, "simulada");
  await internal("assinatura", { action: "simulate" }, 409);
  assert(!(await get(stranger)).entries.some((e) => e.reference));
  const employee = (
    await manage("save", {
      entry: { kind: "staff", name: "Maria Alves", category: "Caixa" },
    })
  ).entries.find((e) => e.kind === "staff");
  assert(employee);
  const clerk = {
    code: "001",
    employee: employee.id,
    name: "Maria Alves",
    role: "Caixa",
    active: true,
    modules: ["sales", "finance", "stock"],
    rights: [
      "sell",
      "till",
      "open",
      "close",
      "deposit",
      "withdraw",
      "financeEdit",
    ],
    password: clerkPassword,
  };
  await manage(
    "protect",
    {
      current: pass,
      password: managerPassword,
      seat: { ...clerk, password: "12345" },
    },
    400,
  );
  const account = await manage("protect", {
    current: pass,
    password: managerPassword,
    seat: clerk,
  });
  assert.equal(account.seats[0].employee, employee.id);
  await manage(
    "seat",
    { seat: { ...clerk, code: "002", name: "Maria Dois" } },
    409,
  );
  await manage("archive", { entry: { kind: "staff", id: employee.id } }, 409);
  const operatorId = account.seats[0].id;
  assert(!JSON.stringify(account).includes(clerkPassword));
  assert(!account.seats[0].hash);
  await manage("seat", { seat: { ...clerk, employee: undefined } }, 400);
  const branch = await manage("register", {
    register: { name: "Balcão", assigned: operatorId },
  });
  const registerId = branch.registers.find((r) => r.name === "Balcão").id;
  const tillEntry = (category, amount) => ({
    kind: "finance",
    category,
    amount,
    notes: "Conferência",
  });
  await manage("till", {
    registerId: "main",
    entry: tillEntry("Abertura", 5000),
  });
  await manage("till", { entry: tillEntry("Suprimento", 300) }, 403);
  await auth(stranger, "logout");
  await auth(stranger, "login");
  await get(stranger, "", 423);
  await switchSeat("001", "errada", 403);
  await switchSeat("maria alves", clerkPassword);
  const restricted = await get(stranger);
  assert.equal(restricted.org.manager, false);
  assert.equal(restricted.user, clerk.name);
  await internal("assinatura", { action: "simulate" }, 403);
  await internal(
    "senha",
    {
      target: "account",
      operatorId,
      current: pass,
      password: "654321",
      confirm: "654321",
    },
    403,
  );
  assert(!restricted.seats && !restricted.log);
  assert.deepEqual(
    restricted.registers.map((r) => r.id),
    [registerId],
  );
  assert(!restricted.entries.some((e) => e.kind === "till"));
  await manage(
    "till",
    { operatorId, registerId: "main", entry: tillEntry("Sangria", 100) },
    403,
  );
  await manage("save", { operatorId, entry: otherProduct }, 403);
  await manage(
    "configure",
    { operatorId, entry: otherProduct, config: expanded },
    403,
  );
  await manage("layout", { operatorId, layout: "violet" });
  assert.equal((await get(stranger)).operator.layout, "violet");
  const act = (category, amount, status = 200) =>
    manage(
      "till",
      { operatorId, registerId, entry: tillEntry(category, amount) },
      status,
    );
  await act("Abertura", 1000);
  await act("Suprimento", 300);
  await act("Sangria", 1400, 409);
  await act("Sangria", 200);
  await manage(
    "sell",
    {
      cashReceived: child.amount,
      operatorId,
      registerId,
      entry: {
        ...saleBody,
        amount: child.amount - 1,
        adjustment: { type: "fixed", value: 1, reason: "Desconto" },
      },
    },
    403,
  );
  const paid = await manage("sell", {
    cashReceived: child.amount,
    operatorId,
    registerId,
    entry: saleBody,
  });
  assert(
    paid.entries.some(
      (e) =>
        e.kind === "sales" &&
        e.operatorId === operatorId &&
        e.registerId === registerId,
    ),
  );
  const sale = paid.entries.find(
    (e) => e.kind === "sales" && e.operatorId === operatorId,
  );
  const linked = paid.entries.find(
    (e) => e.kind === "finance" && e.sale === sale.id,
  );
  await manage(
    "status",
    {
      operatorId,
      registerId,
      entry: { kind: "finance", id: linked.id, status: "Pendente" },
    },
    403,
  );
  await manage(
    "void",
    { operatorId, registerId, entry: { kind: "sales", id: sale.id } },
    403,
  );
  await switchSeat();
  await switchSeat("titular", managerPassword);
  await manage(
    "register",
    { register: { id: registerId, name: "Alterado", assigned: "" } },
    409,
  );
  const pending = await manage("sell", {
    registerId,
    entry: { ...saleBody, status: "Pendente" },
  });
  const unpaid = pending.entries.find(
    (e) =>
      e.kind === "sales" &&
      e.registerId === registerId &&
      e.status === "Pendente",
  );
  const target = { registerId, entry: { kind: "sales", id: unpaid.id } };
  await manage("settle", { ...target, cashReceived: child.amount });
  const reversed = await manage("void", target);
  assert(
    reversed.entries.some(
      (e) =>
        e.kind === "till" &&
        e.registerId === registerId &&
        e.category === "Estorno" &&
        e.name === unpaid.name,
    ),
  );
  await switchSeat();
  await switchSeat("001", clerkPassword);
  const endedShift = await act("Fechamento", 1100 + child.amount);
  assert.equal(
    endedShift.entries.find(
      (r) => r.kind === "till" && r.category === "Fechamento",
    ).expected,
    1100 + child.amount,
  );
  await switchSeat();
  await get(stranger, "", 423);
  await switchSeat("001", clerkPassword);
  await switchSeat();
  await switchSeat("titular", managerPassword);
  const finalTill = await manage("till", {
    registerId: "main",
    entry: tillEntry("Fechamento", 5000),
  });
  assert.equal(
    finalTill.entries.find(
      (r) =>
        r.kind === "till" &&
        r.registerId === "main" &&
        r.category === "Fechamento",
    ).expected,
    5000,
  );
  assert(
    finalTill.log.some(
      (e) =>
        e.code === "001" &&
        e.target.startsWith("Sangria") &&
        e.register === "Balcão",
    ),
  );
  assert(finalTill.org.manager);
  await switchSeat();
  await switchSeat("001", clerkPassword);
  const rotate = {
    target: "seat",
    operatorId,
    current: clerkPassword,
    password: "654321",
    confirm: "654321",
  };
  await internal("senha", { ...rotate, current: "errada" }, 403);
  await internal("senha", rotate);
  await get(stranger, "", 423);
  await switchSeat("001", clerkPassword, 403);
  await switchSeat("001", "654321");
  await switchSeat();
  await switchSeat("titular", managerPassword);
  await internal("senha", {
    target: "owner",
    current: managerPassword,
    password: "854735",
    confirm: "854735",
  });
  await get(stranger, "", 423);
  await switchSeat("titular", "854735");
  await internal(
    "senha",
    {
      target: "account",
      current: pass,
      password: "123456",
      confirm: "123456",
    },
    403,
  );
  assert((await get(stranger)).org.manager);
  console.log(
    "PASS · Ativação junto com a pessoa, vínculo único, alteração de senhas e mensalidade simulada",
  );
  console.log(
    "PASS · Segundo login, permissões, nomes e códigos, layout individual, dois caixas, sangria e suprimento isolados, autoria",
  );
}
if (!preset)
  await checkPanel(
    api,
    headers(owner).cookie,
    pass,
    stranger,
    plan.company,
    headers(stranger).cookie,
  );
await auth(stranger, "logout");
console.log(
  "PASS · Plano mensal simulado por R$ 140, empresa em branco, isolamento e acesso do assinante",
);
if (googleMockEnabled())
  await checkGoogle({
    origin: new URL(api).origin,
    owner,
    ownerCookie: headers(owner).cookie,
    password: pass,
    company: plan.company,
  });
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
  company: plan.company,
  stranger,
  get,
  storeOp,
  credential,
  headers,
  auth,
};
