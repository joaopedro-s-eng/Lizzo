import { z } from "zod";
import type { Config } from "@lizzo/contracts/companies/config";
import type { Entry } from "@lizzo/contracts/records/entry";
import { gtinKey } from "../inventory/gtin";
import { BusinessError, requireThat } from "../errors";
import { transact } from "../operations/transact";
import { defaultUnits, unitKey } from "@lizzo/contracts/inventory/units";
import {
  batchSize,
  maxRecords,
  sections,
  type Section,
  modulesFor,
  packet,
  type Packet,
} from "@lizzo/contracts/transfer/packet";
import { emptyPacket, asContact, asProduct } from "./export";

export const countRecords = (p: Packet) =>
  sections.reduce((n, key) => n + p[key].length, 0);

function readPacket(raw: unknown, limit: number): Packet {
  if (raw && typeof raw === "object") {
    const source = raw as Record<string, unknown>;
    for (const section of sections) {
      const items = source[section];
      requireThat(
        !Array.isArray(items) || items.length <= limit,
        `Selecione até ${limit} cadastros por vez.`,
      );
    }
  }
  const result = packet.safeParse(raw);
  if (!result.success) {
    const [area, index, field] = result.error.issues[0].path;
    const place =
      typeof index === "number"
        ? `${String(area)}, linha ${index + 1}`
        : "Arquivo";
    throw new BusinessError(
      `${place} · ${field ? "confira o campo " + String(field) : "confira o formato e os campos do modelo Lizzo"}.`,
    );
  }
  const n = countRecords(result.data);
  requireThat(
    n > 0 && n <= limit,
    `Selecione de 1 a ${limit} cadastros por vez.`,
  );
  return result.data;
}

const key = (s: string) =>
  s.trim().normalize("NFC").toLocaleLowerCase("pt-BR").replace(/\s+/g, " ");

function identifiers(e: Entry) {
  if (e.kind === "stock") {
    const codes = [];
    if (e.sku) codes.push("sku:" + key(e.sku));
    if (e.gtin) codes.push("gtin:" + gtinKey(e.gtin));
    return codes.length ? codes : ["produto:" + key(e.name)];
  }
  const ids = [];
  if (e.email) ids.push("email:" + key(e.email));
  const phone = e.phone?.replace(/\D/g, "");
  if (phone) ids.push("telefone:" + phone);
  if (!ids.length || e.kind === "suppliers") ids.push("nome:" + key(e.name));
  return ids.map((id) => e.kind + ":" + id);
}

type Item = Packet[Section][number];

type Actor = { name: string; id: string };

class CatalogIndex {
  private readonly records = new Map<string, Entry | null>();
  readonly units: Map<string, string>;

  constructor(rows: Entry[], config: Config) {
    for (const e of rows)
      if (["stock", "clients", "suppliers"].includes(e.kind)) this.index(e);
    this.units = new Map(
      [...defaultUnits, ...(config.units ?? [])].map((u) => [
        unitKey(u.symbol),
        u.symbol,
      ]),
    );
  }

  private index(record: Entry) {
    for (const id of identifiers(record))
      this.records.set(id, this.records.has(id) ? null : record);
  }

  supplier(name: string) {
    const supplier = this.records.get("suppliers:nome:" + key(name));
    requireThat(
      supplier && supplier.status !== "Arquivado",
      "Fornecedor ausente, arquivado ou ambíguo.",
    );
    return supplier;
  }

  add(record: Entry) {
    const matches = new Set(
      identifiers(record)
        .map((id) => this.records.get(id))
        .filter((e) => e !== undefined),
    );
    if (!matches.size) {
      this.index(record);
      return true;
    }
    const [prior] = matches;
    const comparable = record.kind === "stock" ? asProduct : asContact;
    requireThat(
      matches.size === 1 &&
        prior &&
        prior.status !== "Arquivado" &&
        (prior.supplier || "") === (record.supplier || "") &&
        JSON.stringify(comparable(prior)) ===
          JSON.stringify(comparable(record)),
      "Identificador já usado com dados diferentes, ambíguos ou arquivados.",
      409,
    );
    return false;
  }
}

function prepareItem(
  item: Item,
  kind: string,
  catalog: CatalogIndex,
  config: Config,
  actor?: Actor,
) {
  const base = {
    kind,
    name: item.nome,
    category: item.categoria,
    notes: item.observacoes,
  };
  let supplier: Entry | undefined;
  let input;
  if ("preco" in item) {
    if (item.fornecedor) {
      requireThat(
        config.enabled.includes("suppliers"),
        "Ative Fornecedores para vincular produtos.",
      );
      supplier = catalog.supplier(item.fornecedor);
    }
    const unit = catalog.units.get(unitKey(item.unidade));
    requireThat(unit, "Cadastre a unidade em Estoque antes de importar.");
    requireThat(
      !(item.lote || item.validade) || config.enabled.includes("expiry"),
      "Ative Validades para importar lote ou validade.",
    );
    input = {
      ...base,
      sku: item.sku,
      gtin: item.gtin,
      brand: item.marca,
      unit,
      amount: Math.round(item.preco * 100),
      cost: Math.round(item.custo * 100),
      quantity: item.saldo,
      min: item.minimo,
      supplier: supplier?.id,
      lot: item.lote,
      expiry: item.validade,
    };
  } else {
    input = {
      ...base,
      phone: item.telefone,
      email: item.email,
      address: item.endereco,
    };
  }
  // Os identificadores são conferidos no índice. O único vínculo aceito é o fornecedor da própria empresa.
  const changes = transact(
    supplier ? [supplier] : [],
    config,
    "save",
    input,
    config.enabled,
    actor?.name,
    undefined,
    actor?.id,
  );
  const record = changes.find((e) => e.kind === kind)!;
  return catalog.add(record) ? changes : null;
}

function append(batches: Packet[], section: Section, item: Item) {
  if (
    !batches.length ||
    countRecords(batches[batches.length - 1]) === batchSize
  )
    batches.push(emptyPacket());
  const batch = batches[batches.length - 1];
  if ("preco" in item) batch.produtos.push(item);
  else if (section === "clientes") batch.clientes.push(item);
  else batch.fornecedores.push(item);
}

// O mesmo planejamento roda na prévia e, com os dados atuais da empresa, no servidor.
export function planTransfer(
  raw: unknown,
  rows: Entry[],
  config: Config,
  actor?: Actor,
) {
  const data = readPacket(raw, actor ? batchSize : maxRecords);
  const catalog = new CatalogIndex(rows, config);
  const batches: Packet[] = [],
    changed: Entry[] = [];
  let skipped = 0;
  const added = { fornecedores: 0, clientes: 0, produtos: 0 };
  for (const section of sections) {
    const kind = modulesFor[section];
    if (!data[section].length) continue;
    requireThat(
      config.enabled.includes(kind),
      `Ative o módulo de ${section} antes de importar.`,
      403,
    );
    for (const [i, item] of data[section].entries()) {
      try {
        const changes = prepareItem(item, kind, catalog, config, actor);
        if (!changes) {
          skipped++;
          continue;
        }
        added[section]++;
        if (actor) changed.push(...changes);
        else append(batches, section, item);
      } catch (error) {
        if (!(error instanceof BusinessError || error instanceof z.ZodError))
          throw error;
        const cause =
          error instanceof BusinessError
            ? error
            : new BusinessError("Confira os dados do cadastro.");
        throw new BusinessError(
          `${section}, linha ${i + 1} · ${cause.message}`,
          cause.status,
        );
      }
    }
  }
  return { batches, added, skipped, changed };
}
