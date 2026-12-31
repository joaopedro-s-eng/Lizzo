import test from "node:test";
import assert from "node:assert/strict";
import { config } from "./fixtures.mjs";
import { planTransfer } from "@lizzo/domain/transfer/plan";
import { exportPacket } from "@lizzo/domain/transfer/export";
import { batchSize } from "@lizzo/contracts/transfer/packet";

const migration = {
  formato: "lizzo.cadastros.v1",
  fornecedores: [{ nome: "Distribuidora" }],
  clientes: [{ nome: "Ana", email: "ana@example.test" }],
  produtos: [
    {
      nome: "Café",
      sku: "00123",
      gtin: "036000291452",
      preco: 1.99,
      custo: 1.15,
      unidade: "kg",
      saldo: 2.125,
      fornecedor: "Distribuidora",
    },
  ],
};
const actor = { name: "Titular", id: "test" };
const catalogConfig = {
  ...config,
  enabled: ["suppliers", "clients", "stock", "expiry"],
};
test("Pacotes mantêm identificadores, centavos, vínculo e saldo, sem transportar credenciais nem IDs", () => {
  const { changed } = planTransfer(migration, [], catalogConfig, actor);
  assert.equal(changed.length, 4);
  const product = changed.find((e) => e.kind === "stock");
  assert.equal(product.operatorId, actor.id);
  assert.equal(product.amount, 199);
  assert.equal(
    product.supplier,
    changed.find((e) => e.kind === "suppliers").id,
  );
  const saved = exportPacket(
    [
      ...changed,
      { kind: "seat-session", name: "segredo" },
      { kind: "clients", status: "Arquivado", name: "segredo" },
    ],
    ["produtos", "fornecedores", "clientes"],
  );
  assert(!JSON.stringify(saved).includes("segredo"));
  assert(!JSON.stringify(saved).includes(product.id));
  assert.equal(saved.produtos[0].gtin, "036000291452");
  assert.equal(saved.produtos[0].saldo, 2.125);
  assert.equal(planTransfer(saved, changed, catalogConfig).skipped, 3);
  assert.equal(planTransfer(saved, [], catalogConfig, actor).changed.length, 4);
  assert.equal(exportPacket(changed, ["produtos"]).produtos[0].fornecedor, "");
});
test("Conflitos, valores inválidos, módulos desativados e tentativas de inserir IDs são rejeitados", () => {
  const base = migration.produtos[0];
  for (const changes of [
    { id: "x" },
    { status: "Pago" },
    { preco: 4.567 },
    { custo: -1 },
    { gtin: "00000000" },
    { unidade: "un" },
    { saldo: 1.0005 },
    { validade: "2026-02-30" },
    { fornecedor: "Inexistente" },
  ]) {
    assert.throws(
      () =>
        planTransfer(
          { ...migration, produtos: [{ ...base, ...changes }] },
          [],
          catalogConfig,
        ),
      /produtos, linha 1/,
    );
  }
  assert.throws(
    () => planTransfer(migration, [], { ...config, enabled: ["stock"] }),
    /Ative/,
  );
  const items = [base, { ...base, sku: "ABC", gtin: "0036000291452" }];
  assert.throws(
    () => planTransfer({ ...migration, produtos: items }, [], catalogConfig),
    /linha 2/,
  );
  assert.throws(
    () => planTransfer({ ...migration, contas: [] }, [], catalogConfig),
    /formato/,
  );
  assert.equal(
    planTransfer({ ...migration, produtos: [base, base] }, [], catalogConfig)
      .skipped,
    1,
  );
});
test("A prévia divide lotes depois da verificação e coloca fornecedores antes dos produtos", () => {
  const packet = {
    ...migration,
    clientes: Array.from({ length: batchSize }, (_, i) => ({
      nome: "Contato " + i,
    })),
  };
  const { batches } = planTransfer(packet, [], catalogConfig);
  assert.equal(batches.length, 2);
  assert.throws(
    () => planTransfer(packet, [], catalogConfig, actor),
    /cadastros/,
  );
  const stored = [];
  for (const part of batches)
    stored.push(...planTransfer(part, stored, catalogConfig, actor).changed);
  assert.equal(stored.length, batchSize + 3);
  assert.equal(planTransfer(packet, stored, catalogConfig).batches.length, 0);
});

import {
  associate,
  matchTables,
  mappingReady,
} from "@lizzo/domain/transfer/mapping";

test("Firebird propõe apenas módulos permitidos e requer o filtro identificado na origem", () => {
  const info = {
    tables: {
      PRODUTOS: ["NOME", "PRECO", "EMPRESA_ID"],
      CLIENTES: ["NOME"],
      ITENS: ["VALOR", "DESCRICAO"],
    },
    model: {
      produtos: { nome: "TEXT", preco: "NUMERIC" },
      clientes: { nome: "TEXT" },
      fornecedores: { nome: "TEXT" },
    },
    required: ["nome", "preco"],
  };
  const map = matchTables(info, ["produtos"]);
  assert.deepEqual(Object.keys(map), ["produtos"]);
  assert.equal(mappingReady(info, map, ["produtos"]), false);
  map.produtos.company.value = "24";
  assert.equal(mappingReady(info, map, ["produtos"]), true);
  assert.equal(mappingReady(info, map, ["clientes"]), false);
  const legacy = associate(info, "produtos", "ITENS");
  assert.equal(mappingReady(info, { produtos: legacy }, ["produtos"]), false);
  legacy.fields = { nome: "DESCRICAO", preco: "VALOR" };
  assert.equal(mappingReady(info, { produtos: legacy }, ["produtos"]), true);
});
