import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { buildConverter, localServer } from "../tools/firebird/server.mjs";

const server = localServer();
let origin;
before(async () => {
  buildConverter();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = "http://127.0.0.1:" + server.address().port;
});
after(() => server.close());
async function convert(action, body, mapping, status = 200) {
  const headers = { origin, "x-lizzo-converter": "1" };
  if (mapping)
    headers["x-lizzo-map"] = encodeURIComponent(JSON.stringify(mapping));
  const response = await fetch(origin + "/" + action, {
    method: "POST",
    body,
    headers,
  });
  assert.equal(response.status, status);
  if (status !== 200) return response.text();
  return action === "export"
    ? Buffer.from(await response.arrayBuffer())
    : response.json();
}

test("A ferramenta recusa chamadas de outras páginas e arquivos inválidos", async () => {
  const res = await fetch(origin + "/inspect", {
    method: "POST",
    headers: { origin: "https://example.test", "x-lizzo-converter": "1" },
    body: "x",
  });
  assert.equal(res.status, 403);
  await convert("inspect", Buffer.from("isto não é uma base"), null, 422);
});

test("O modelo vazio contém as três tabelas, sem precisar de uma linha fictícia", async () => {
  const db = await convert(
    "export",
    JSON.stringify({ formato: "lizzo.cadastros.v1" }),
  );
  const { tables } = await convert("inspect", db);
  assert.deepEqual(Object.keys(tables).sort(), [
    "CLIENTES",
    "FORNECEDORES",
    "PRODUTOS",
  ]);
  const message = await convert(
    "import",
    db,
    { clientes: { table: "CLIENTES", fields: { nome: "NOME" } } },
    422,
  );
  assert.match(message, /Nenhum cadastro/);
});

test("Firebird real preserva identificadores, datas, acentos, preços e quantidades", async () => {
  const packet = {
    formato: "lizzo.cadastros.v1",
    clientes: [{ nome: "João", telefone: "08000000000" }],
    fornecedores: [
      { nome: "Associação Regional", email: "teste@example.test" },
    ],
    produtos: [
      {
        nome: "Café d'Água",
        preco: 6.35,
        custo: 3.01,
        sku: "00012",
        gtin: "036000291452",
        saldo: 2.055,
        validade: "2027-06-30",
        fornecedor: "Associação Regional",
      },
    ],
  };
  const database = await convert("export", JSON.stringify(packet));
  const { tables, model } = await convert("inspect", database);
  assert.deepEqual(Object.keys(tables).sort(), [
    "CLIENTES",
    "FORNECEDORES",
    "PRODUTOS",
  ]);
  const mapping = {};
  for (const [section, cols] of Object.entries(model)) {
    mapping[section] = {
      table: section.toUpperCase(),
      fields: Object.fromEntries(
        Object.keys(cols).map((key) => [key, key.toUpperCase()]),
      ),
    };
  }
  assert.deepEqual(await convert("import", database, mapping), packet);
  mapping.produtos.fields.nome = "CAMPO_INEXISTENTE";
  await convert("import", database, mapping, 422);
});

test("Mapeamento de base independente seleciona só as colunas autorizadas", async () => {
  const legacy = execFileSync(
    "docker",
    [
      "run",
      "--rm",
      "-i",
      "--network",
      "none",
      "--read-only",
      "--tmpfs",
      "/tmp",
      "--entrypoint",
      "python",
      "lizzo-firebird:local",
      "-",
    ],
    {
      input: `from firebird.driver import create_database
from pathlib import Path
import sys
path=Path('/tmp/legado.fdb')
with create_database(path, user="SYSDBA",charset="UTF8") as db:
    db.execute_immediate('CREATE TABLE ITENS (DESCRICAO VARCHAR(60), VALOR NUMERIC(11,2), INTERNO VARCHAR(10), EMPRESA_ID INTEGER, DOBRO COMPUTED BY (VALOR * 2))')
    db.commit()
    db.execute_immediate("INSERT INTO ITENS (DESCRICAO,VALOR,INTERNO,EMPRESA_ID) VALUES ('Abóbora',4.25,'IGNORAR',23)")
    db.execute_immediate("INSERT INTO ITENS (DESCRICAO,VALOR,INTERNO,EMPRESA_ID) VALUES ('Outra loja',9.95,'PRIVADO',8)")
    db.commit()
sys.stdout.buffer.write(path.read_bytes())`,
      maxBuffer: 8 * 1024 * 1024,
    },
  );
  const { tables } = await convert("inspect", legacy);
  assert.deepEqual(tables, {
    ITENS: ["DESCRICAO", "VALOR", "INTERNO", "EMPRESA_ID"],
  });
  const mapping = {
    produtos: {
      table: "ITENS",
      company: { column: "EMPRESA_ID", value: "23" },
      fields: { nome: "DESCRICAO", preco: "VALOR" },
    },
  };
  assert.deepEqual(await convert("import", legacy, mapping), {
    formato: "lizzo.cadastros.v1",
    produtos: [{ nome: "Abóbora", preco: 4.25 }],
  });
});
