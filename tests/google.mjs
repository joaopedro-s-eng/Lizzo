// Simula exclusivamente em loopback os endpoints consumidos pelo SDK oficial.
// O simulador valida o PKCE de ponta a ponta, sem usar OAuth ou credenciais reais.
import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";
const key = "test-only-" + randomUUID();
let mock, base;
const codes = new Map(),
  sessions = new Map(),
  tokens = new Map();
const challenges = new Set();
const basic = { action: "login", destination: "login" };
export async function startGoogleMock() {
  mock = createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    function send(status, data) {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    }
    const reject = () =>
      send(400, {
        error: "invalid_grant",
        error_description: "Fluxo de teste inválido",
      });
    const bearer = req.headers.authorization?.slice(7);
    if (
      url.pathname === "/userinfo" &&
      req.method === "GET" &&
      tokens.has(bearer)
    ) {
      return send(200, tokens.get(bearer));
    }
    if (req.headers.apikey !== key) return reject();
    if (
      url.pathname === "/auth/v1/token" &&
      req.method === "POST" &&
      url.searchParams.get("grant_type") === "pkce"
    ) {
      let body = "";
      for await (const chunk of req) body += chunk;
      const { auth_code, code_verifier } = JSON.parse(body);
      const source = codes.get(auth_code);
      codes.delete(auth_code);
      if (
        !source ||
        !code_verifier ||
        createHash("sha256").update(code_verifier).digest("base64url") !==
          source.challenge
      )
        return reject();
      const { email, sub, verified, uid, provider } = source;
      const access = randomUUID(),
        google = randomUUID();
      const user = {
        id: uid,
        email,
        email_confirmed_at: new Date().toISOString(),
        identities: [{ user_id: uid, provider, identity_data: { email, sub } }],
      };
      sessions.set(access, user);
      tokens.set(google, {
        email,
        sub,
        email_verified: verified,
        name: "Cliente Google",
      });
      return send(200, {
        access_token: access,
        provider_token: google,
        expires_in: 3600,
        refresh_token: randomUUID(),
        token_type: "bearer",
        user,
      });
    }
    if (
      url.pathname === "/auth/v1/user" &&
      req.method === "GET" &&
      sessions.has(bearer)
    )
      return send(200, sessions.get(bearer));
    if (
      url.pathname === "/auth/v1/logout" &&
      req.method === "POST" &&
      url.searchParams.get("scope") === "local"
    ) {
      sessions.delete(bearer);
      res.writeHead(204).end();
      return;
    }
    return reject();
  });
  mock.listen(0, "127.0.0.1");
  await once(mock, "listening");
  mock.unref();
  base = "http://127.0.0.1:" + mock.address().port;
  return { SUPABASE_URL: base, SUPABASE_PUBLISHABLE_KEY: key };
}
export function stopGoogleMock() {
  mock?.close();
  mock?.closeAllConnections();
  codes.clear();
  sessions.clear();
  tokens.clear();
  challenges.clear();
}
export function googleMockEnabled() {
  return !!mock;
}
export async function checkGoogle({
  origin,
  owner,
  ownerCookie,
  password,
  company,
}) {
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  const root = origin + "/api/auth/google";
  const ownerIdentity = {
    email: owner + "@example.test",
    uid: randomUUID(),
    sub: randomUUID(),
    verified: true,
    provider: "google",
  };
  const newIdentity = {
    ...ownerIdentity,
    email: randomUUID() + "@example.test",
    uid: randomUUID(),
    sub: randomUUID(),
  };
  const status = async (cookie) =>
    fetch(root, { headers: { cookie } }).then((r) => r.json());
  const start = async (
    body = basic,
    cookie = "",
    expected = 200,
    from = origin,
  ) => {
    const r = await fetch(root, {
      method: "POST",
      headers: {
        "x-nexo": "1",
        origin: from,
        // O Worker rejeita a origem antes de ler o corpo e encerra a conexão.
        ...(from !== origin ? { connection: "close" } : {}),
        "Content-Type": "application/json",
        cookie,
      },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    assert.equal(
      r.status,
      expected,
      "Início Google · " + (data.error || r.status),
    );
    if (expected !== 200 || body.action === "unlink") return;
    const url = new URL(data.url);
    assert.equal(url.origin, base);
    assert.equal(url.pathname, "/auth/v1/authorize");
    assert.equal(url.searchParams.get("provider"), "google");
    assert.equal(url.searchParams.get("redirect_to"), root + "/callback");
    assert.equal(
      url.searchParams.get("code_challenge_method").toLowerCase(),
      "s256",
    );
    assert.equal(url.searchParams.get("skip_http_redirect"), null);
    assert(!data.url.includes(key));
    const challenge = url.searchParams.get("code_challenge");
    assert.match(challenge, /^[a-zA-Z0-9_-]{43}$/);
    assert(!challenges.has(challenge));
    challenges.add(challenge);
    const c = r.headers.get("set-cookie");
    assert(c.includes("HttpOnly") && c.includes("SameSite=Lax"));
    return { challenge, cookie: c.split(";")[0] };
  };
  const callback = async (
    flow,
    identity,
    expected,
    session = "",
    target = "/entrar",
    opts = {},
  ) => {
    const code = opts.code || randomUUID();
    if (identity)
      codes.set(code, {
        ...identity,
        challenge: opts.challenge || flow.challenge,
      });
    const r = await fetch(
      root +
        "/callback?" +
        (opts.error ? "error=access_denied" : "code=" + code) +
        "&next=https://example.invalid",
      { redirect: "manual", headers: { cookie: flow.cookie + "; " + session } },
    );
    assert.equal(r.status, 303);
    assert.equal(sessions.size, 0, "Uma sessão temporária não foi encerrada.");
    assert.equal(
      r.headers.get("location"),
      origin + target + "?google=" + expected,
    );
    assert(r.headers.get("cache-control").includes("no-store"));
    const result = r.headers
      .getSetCookie()
      .find((c) => c.includes("nexo_hml="));
    assert.equal(!!result, expected === "ok");
    if (result)
      assert(result.includes("HttpOnly") && result.includes("SameSite=Lax"));
    return result?.split(";")[0];
  };
  assert.deepEqual(await status(ownerCookie), {
    available: true,
    linked: false,
  });
  await start(basic, "", 403, "https://example.invalid");
  await start({ ...basic, destination: "https://example.invalid" }, "", 400);
  await start({ action: "link", password }, "", 401);
  await start({ action: "link", password: randomUUID() }, ownerCookie, 403);
  await callback(await start(), ownerIdentity, "vincular");
  await callback(
    await start(),
    { ...newIdentity, verified: false },
    "identidade",
  );
  await callback(
    await start(),
    { ...newIdentity, provider: "email" },
    "identidade",
  );
  await callback(await start(), null, "cancelado", "", "/entrar", {
    error: true,
  });
  const before = await start();
  await callback({ ...before, cookie: "" }, null, "expirado");
  await callback(before, newIdentity, "falha", "", "/entrar", {
    challenge: "invalid",
  });
  await callback(before, null, "expirado");
  console.log(
    "PASS · OAuth Google com PKCE, origem, cancelamento, expiração, identidade verificada e bloqueio de associação por e-mail",
  );
  const link = () => start({ action: "link", password }, ownerCookie);
  await callback(await link(), ownerIdentity, "sessao", "", "/administracao");
  await callback(
    await link(),
    newIdentity,
    "diferente",
    ownerCookie,
    "/administracao",
  );
  await callback(
    await link(),
    ownerIdentity,
    "vinculado",
    ownerCookie,
    "/administracao",
  );
  assert.equal((await status(ownerCookie)).linked, true);
  const login = await start({ ...basic, destination: "admin" });
  const cookie = await callback(
    login,
    ownerIdentity,
    "ok",
    "",
    "/administracao",
  );
  const admin = await fetch(origin + "/api", { headers: { cookie } }).then(
    (r) => r.json(),
  );
  assert.equal(admin.platform, true);
  await callback(login, null, "expirado", "", "/entrar");
  await callback(
    await start(),
    { ...ownerIdentity, sub: randomUUID() },
    "vincular",
  );
  await start({ action: "unlink", password: randomUUID() }, ownerCookie, 403);
  assert.equal((await status(cookie)).linked, true);
  await start({ action: "unlink", password }, ownerCookie);
  assert.equal((await status(ownerCookie)).linked, false);
  assert.equal(
    (await fetch(origin + "/api/perfil", { headers: { cookie: ownerCookie } }))
      .status,
    200,
  );
  assert.equal(
    (await fetch(origin + "/api/perfil", { headers: { cookie } })).status,
    401,
  );
  await callback(await start(), ownerIdentity, "vincular");
  console.log(
    "PASS · Vínculo do titular com senha e mesma sessão, administrador preservado, vínculo removível e sem promoção por e-mail",
  );
  await callback(
    await start({ ...basic, destination: "admin" }),
    newIdentity,
    "vincular",
    "",
    "/administracao",
  );
  const fresh = await callback(
    await start({ ...basic, destination: "subscribe" }),
    newIdentity,
    "ok",
    "",
    "/assinar",
  );
  const profile = async (cookie) =>
    fetch(origin + "/api/perfil", { headers: { cookie } }).then((r) =>
      r.json(),
    );
  const person = await profile(fresh);
  assert.equal(person.name, "Cliente Google");
  assert.equal(person.admin, false);
  assert.equal(
    (await fetch(origin + "/api?id=" + company, { headers: { cookie: fresh } }))
      .status,
    403,
  );
  const noCompany = await fetch(origin + "/api", {
    headers: { cookie: fresh },
  });
  assert.equal(noCompany.status, 403);
  assert.equal((await noCompany.json()).code, "NO_COMPANY");
  const again = await callback(await start(), newIdentity, "ok");
  assert.deepEqual(await profile(again), person);
  console.log(
    "PASS · Cadastro Google sem privilégios, retorno ao plano, acesso repetido e isolamento das empresas",
  );
}
