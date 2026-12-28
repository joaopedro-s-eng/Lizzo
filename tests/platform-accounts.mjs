import assert from "node:assert/strict";
import { randomUUID as uid } from "node:crypto";

export async function checkPanel(
  api,
  actor,
  current,
  customer,
  company,
  customerCookie,
) {
  assert.equal(new URL(api).hostname, "127.0.0.1");
  const call = async (path, cookie, body, expected = 200) => {
    const response = await fetch(api + path, {
      method: body ? "POST" : "GET",
      headers: {
        ...(cookie ? { cookie } : {}),
        "Content-Type": "application/json",
        "x-nexo": "1",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();
    assert.ok(
      Array.isArray(expected)
        ? expected.includes(response.status)
        : response.status === expected,
      path + " · " + (data.error || response.status),
    );
    return { data, cookie: response.headers.get("set-cookie")?.split(";")[0] };
  };
  const create = (name, role, current) => {
    const initial = uid().slice(0, 5) + "!";
    return {
      name,
      role,
      current,
      email: uid() + "@example.test",
      initial,
      confirmation: initial,
      confirmFounder: role === "founder",
    };
  };
  async function activate(person) {
    const credentials = {
      action: "login",
      email: person.email,
      password: person.initial,
    };
    const pending = await call("/auth", null, credentials);
    assert(!pending.cookie);
    assert.deepEqual(pending.data, {
      mustChangePassword: true,
      signedIn: false,
    });
    const next = uid();
    const change = {
      ...credentials,
      action: "first-access",
      next,
      confirmation: next,
    };
    await call(
      "/auth",
      null,
      { ...change, next: person.initial, confirmation: person.initial },
      400,
    );
    await call("/auth", null, { ...change, confirmation: "divergente" }, 400);
    // Duas tentativas simultâneas com a mesma senha inicial só podem emitir uma sessão.
    const attempts = await Promise.all(
      [0, 1].map(() => call("/auth", null, change, [200, 401])),
    );
    assert.equal(attempts.filter((r) => r.cookie).length, 1);
    const { cookie } = attempts.find((r) => r.cookie);
    assert(cookie);
    await call("/auth", null, credentials, 401);
    await call("/auth", null, change, 401);
    return { cookie, next };
  }
  const privileged = create("Pessoa fundadora", "founder", current);
  await call("/contas", null, undefined, 401);
  await call("/contas", actor, { ...privileged, current: uid() }, 403);
  await call("/contas", actor, { ...privileged, confirmFounder: false }, 400);
  await call(
    "/contas",
    actor,
    { ...privileged, email: customer.toUpperCase() + "@example.test" },
    409,
  );
  for (const initial of ["curta", " ".repeat(6), "a".repeat(129)]) {
    await call(
      "/contas",
      actor,
      { ...privileged, initial, confirmation: initial },
      400,
    );
  }
  await call(
    "/contas",
    actor,
    { ...privileged, initial: current, confirmation: current },
    400,
  );
  await call("/contas", actor, privileged, 201);
  const { data: list } = await call("/contas?q=Pessoa", actor);
  const record = list.items.find((i) => i.name === privileged.name);
  assert(record.pending && record.slot >= 2 && record.creator);
  assert(!JSON.stringify(list).includes(privileged.email));
  assert(!JSON.stringify(list).includes(privileged.initial));
  assert.deepEqual(Object.keys(record).sort(), [
    "created",
    "creator",
    "email",
    "name",
    "pending",
    "slot",
  ]);
  const supportList = async () =>
    (await call("?id=" + company, customerCookie)).data.support.founders;
  assert(!(await supportList()).some((person) => person.slot === record.slot));
  const founder = await activate(privileged);
  assert((await supportList()).some((person) => person.slot === record.slot));
  const { data: home } = await call("", founder.cookie);
  assert(home.platform);
  assert(!home.spaces.some((s) => s.id === company));
  await call("?id=" + company, founder.cookie, undefined, 403);
  const ordinary = create("Conta do painel", "user", founder.next);
  await call("/contas", founder.cookie, ordinary, 201);
  await call(
    "/contas",
    founder.cookie,
    { ...ordinary, role: "founder", confirmFounder: true },
    409,
  );
  const customerLogin = await activate(ordinary);
  await call("/contas", customerLogin.cookie, undefined, 403);
  await call(
    "/contas",
    customerLogin.cookie,
    create("Recusada", "founder", customerLogin.next),
    403,
  );
  await call("?id=" + company, customerLogin.cookie, undefined, 403);
  const another = create("Outra pessoa fundadora", "founder", founder.next);
  await call("/contas", founder.cookie, another, 201);
  const active = await activate(another);
  assert((await call("", active.cookie)).data.platform);
  const refreshed = (await call("/contas", actor)).data.items;
  assert(!refreshed.find((i) => i.slot === record.slot).pending);
  assert(refreshed.find((i) => i.name === another.name).slot > record.slot);
  assert.equal(refreshed.find((i) => i.name === ordinary.name).slot, null);
  console.log(
    "PASS · Painel de contas, senha obrigatória no primeiro acesso, criação por novo fundador e isolamento da loja",
  );
  return { slot: record.slot, cookie: founder.cookie };
}
