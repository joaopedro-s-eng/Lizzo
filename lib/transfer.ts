import { z } from "zod";
import { type Config, type Entry, title } from "./business";
import { gtinKey } from "./gtin";
import { BusinessError, requireThat, transact } from "./operations";
import { defaultUnits, unitKey } from "./units";

export const format = "lizzo.cadastros.v1";
export const batchSize = 400;
export const maxRecords = 10000;
export const maxBytes = 10 * 1024 * 1024;
export const sections = ["fornecedores", "clientes", "produtos"] as const;
export type Section = (typeof sections)[number];
export const modulesFor = {
  fornecedores: "suppliers",
  clientes: "clients",
  produtos: "stock",
} as const;

const text = z.string().trim().max(260).default("");
const common = {
  nome: title,
  categoria: text,
  observacoes: z.string().trim().max(2000).default(""),
};
const contact = z
  .object({
    ...common,
    telefone: text,
    email: z
      .union([z.string().trim().max(260).email(), z.literal("")])
      .default(""),
    endereco: text,
  })
  .strict();
const amount = z.number().min(0).max(999999999.99).multipleOf(0.01);
const product = z
  .object({
    ...common,
    sku: text,
    gtin: text,
    marca: text,
    unidade: z.string().trim().min(1).max(32).default("un"),
    preco: amount,
    custo: amount.default(0),
    saldo: z.number().nonnegative().default(0),
    minimo: z.number().nonnegative().default(0),
    fornecedor: text,
    lote: text,
    validade: text,
  })
  .strict();
const packet = z
  .object({
    formato: z.literal(format),
    fornecedores: z.array(contact).default([]),
    clientes: z.array(contact).default([]),
    produtos: z.array(product).default([]),
  })
  .strict();

export type Packet = z.infer<typeof packet>;
const emptyPacket = (): Packet => ({
  formato: format,
  fornecedores: [],
  clientes: [],
  produtos: [],
});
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

// Relações usam nomes de fornecedores identificados sem ambiguidade, nunca IDs da empresa de origem.
function fields(e: Entry) {
  return {
    nome: e.name,
    categoria: e.category ?? "",
    observacoes: e.notes ?? "",
  };
}
function asContact(e: Entry) {
  return {
    ...fields(e),
    telefone: e.phone ?? "",
    email: e.email ?? "",
    endereco: e.address ?? "",
  };
}
function asProduct(e: Entry, supplier = "") {
  return {
    ...fields(e),
    sku: e.sku ?? "",
    gtin: e.gtin ?? "",
    marca: e.brand ?? "",
    unidade: e.unit || "un",
    preco: e.amount / 100,
    custo: (e.cost ?? 0) / 100,
    saldo: e.quantity ?? 0,
    minimo: e.min ?? 0,
    fornecedor: supplier,
    lote: e.lot ?? "",
    validade: e.expiry ?? "",
  };
}

export function exportPacket(entries: Entry[], selected: Section[]) {
  const data = emptyPacket();
  const suppliers = new Map<string, string>();
  const active = entries.filter((e) => e.status !== "Arquivado");
  if (selected.includes("fornecedores"))
    for (const e of active)
      if (e.kind === "suppliers") {
        data.fornecedores.push(asContact(e));
        suppliers.set(e.id, e.name);
      }
  for (const e of active) {
    if (e.kind === "clients" && selected.includes("clientes"))
      data.clientes.push(asContact(e));
    if (e.kind === "stock" && selected.includes("produtos"))
      data.produtos.push(asProduct(e, suppliers.get(e.supplier ?? "")));
  }
  return data;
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
