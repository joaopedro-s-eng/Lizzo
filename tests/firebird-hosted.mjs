import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { randomUUID, createHash } from "node:crypto";
import {
  grant,
  firebirdSettings,
} from "../apps/api/src/infrastructure/firebird/tickets.ts";

const image = "lizzo-firebird:qa";
const origin = "http://127.0.0.1:43918";
const key = randomUUID();
const docker = (...args) =>
  execFileSync("docker", args, { encoding: "utf8" }).trim();
let container, service;
before(async () => {
  execFileSync(
    "docker",
    ["build", "--target", "hosted", "-t", image, "tools/firebird"],
    { stdio: "inherit" },
  );
  container = docker(
    "run",
    "-d",
    "--rm",
    "--read-only",
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges",
    "--memory=768m",
    "--pids-limit=64",
    "--tmpfs",
    "/tmp:rw,nodev,nosuid,noexec,size=480m",
    "-p",
    "127.0.0.1::8080",
    "-e",
    "LIZZO_APP_URL=" + origin,
    "-e",
    "LIZZO_FIREBIRD_SECRET=" + key,
    image,
  );
  service = "http://" + docker("port", container, "8080/tcp");
  for (let i = 0; i < 80; i++) {
    if (
      await fetch(service + "/health")
        .then((r) => r.ok)
        .catch(() => false)
    )
      return;
    await delay(150);
  }
  assert.fail("Conversor indisponível.");
});
after(() => {
  if (container) docker("rm", "-f", container);
});
const body = (action, bytes, mapping) =>
  Buffer.concat([
    Buffer.from(
      JSON.stringify({
        action: action === "template" ? "export" : action,
        mapping,
      }) + "\n",
    ),
    Buffer.from(bytes),
  ]);
function request(action, bytes, sections = [], overrides = {}) {
  const data = {
    action,
    size: bytes.length,
    sections,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
  const { endpoint, ticket } = grant({ app: origin, key, service }, data);
  return {
    url: endpoint,
    options: {
      method: "POST",
      body: bytes,
      headers: {
        origin,
        authorization: "Bearer " + ticket,
        "content-type": "application/octet-stream",
        ...overrides,
      },
    },
  };
}
const post = ({ url, options }) => fetch(url, options);
async function convert(action, bytes, sections) {
  const r = await post(request(action, bytes, sections));
  if (!r.ok) assert.fail(action + " " + r.status + " " + (await r.text()));
  assert.equal(r.headers.get("access-control-allow-origin"), origin);
  assert.equal(r.headers.get("cache-control"), "no-store");
  return action === "export" || action === "template"
    ? Buffer.from(await r.arrayBuffer())
    : r.json();
}
const template = body(
  "template",
  JSON.stringify({ formato: "lizzo.cadastros.v1" }),
);

test("A conversão exige ativação explícita, HTTPS fora do teste e segredo do servidor", () => {
  const env = {
    LIZZO_APP_URL: origin,
    LIZZO_FIREBIRD_URL: service,
    LIZZO_FIREBIRD_SECRET: key,
  };
  assert.equal(firebirdSettings(env, true), null);
  env.LIZZO_FIREBIRD_ENABLED = "true";
  assert.equal(firebirdSettings(env, false), null);
  assert.ok(firebirdSettings(env, true));
  assert.equal(
    firebirdSettings({ ...env, LIZZO_FIREBIRD_SECRET: "" }, true),
    null,
  );
});
test("Não aceita outra origem, credencial inválida, troca de operação, arquivo alterado ou reutilização", async () => {
  const call = request("template", template);
  assert.equal(
    (
      await post(
        request("template", template, [], { origin: "https://outra.example" }),
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await post(
        request("template", template, [], {
          authorization: "Bearer incorreto",
        }),
      )
    ).status,
    403,
  );
  assert.equal(
    (await post({ ...call, url: service + "/v1/export" })).status,
    403,
  );
  const changed = Buffer.from(template);
  changed[5] ^= 1;
  assert.equal(
    (await post({ ...call, options: { ...call.options, body: changed } }))
      .status,
    403,
  );
  assert.equal((await post(call)).status, 403);
  const invalid = request(
    "export",
    body(
      "export",
      JSON.stringify({ formato: "lizzo.cadastros.v1", clientes: [] }),
    ),
    ["produtos"],
  );
  assert.equal((await post(invalid)).status, 403);
});
test("Modelo vazio, recusa de cópia inválida e remoção dos temporários", async () => {
  const db = await convert("template", template);
  const info = await convert("inspect", body("inspect", db));
  assert.deepEqual(Object.keys(info.tables).sort(), [
    "CLIENTES",
    "FORNECEDORES",
    "PRODUTOS",
  ]);
  assert.equal(
    (await post(request("inspect", body("inspect", "invalido")))).status,
    422,
  );
  assert.equal(
    docker(
      "exec",
      container,
      "find",
      "/tmp",
      "-maxdepth",
      "1",
      "-name",
      "lizzo-*",
    ),
    "",
  );
});
test("A ida e a volta no contêiner preservam acentos, preços e zeros e limitam a seleção", async () => {
  const packet = {
    formato: "lizzo.cadastros.v1",
    produtos: [{ nome: "Café", sku: "0004", preco: 10.25, saldo: 1.225 }],
    clientes: [{ nome: "Pessoa de teste" }],
  };
  const db = await convert("export", body("export", JSON.stringify(packet)), [
    "clientes",
    "produtos",
  ]);
  const map = {
    produtos: {
      table: "PRODUTOS",
      fields: { nome: "NOME", sku: "SKU", preco: "PRECO", saldo: "SALDO" },
    },
  };
  const result = await convert("import", body("import", db, map), ["produtos"]);
  assert.deepEqual(result, {
    formato: packet.formato,
    produtos: packet.produtos,
  });
});

test("Uma base Firebird 4 de várias lojas respeita o filtro por empresa e exclui campos calculados", async () => {
  const source = execFileSync(
    "docker",
    [
      "run",
      "-i",
      "--rm",
      "--network",
      "none",
      "--read-only",
      "--tmpfs",
      "/tmp",
      "--entrypoint",
      "python",
      image,
      "-",
    ],
    {
      maxBuffer: 8 * 1024 * 1024,
      input: `from firebird.driver import driver_config, create_database
from pathlib import Path
import sys
driver_config.db_defaults.config.value="Providers=Engine13"
path = Path("/tmp/fb4.fdb")
with create_database(path,user="SYSDBA",charset="UTF8") as db:
    assert db.info.ods == 13.0
    db.execute_immediate("CREATE TABLE ORIGEM (EMPRESA_ID INTEGER, RAZAO VARCHAR(60), DERIVADO COMPUTED BY (EMPRESA_ID + 1))")
    db.commit()
    db.execute_immediate("INSERT INTO ORIGEM(EMPRESA_ID,RAZAO) VALUES(1,'Não importar')")
    db.execute_immediate("INSERT INTO ORIGEM(EMPRESA_ID,RAZAO) VALUES(2,'José')")
    db.commit()
sys.stdout.buffer.write(path.read_bytes())
`,
    },
  );
  const { tables } = await convert("inspect", body("inspect", source));
  assert.deepEqual(tables, { ORIGEM: ["EMPRESA_ID", "RAZAO"] });
  const mapping = {
    clientes: {
      table: "ORIGEM",
      company: { column: "EMPRESA_ID", value: "2" },
      fields: { nome: "RAZAO" },
    },
  };
  const data = await convert("import", body("import", source, mapping), [
    "clientes",
  ]);
  assert.deepEqual(data.clientes, [{ nome: "José" }]);
});
