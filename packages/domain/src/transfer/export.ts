import type { Entry } from "@lizzo/contracts/records/entry";
import {
  format,
  type Section,
  type Packet,
} from "@lizzo/contracts/transfer/packet";

export const emptyPacket = (): Packet => ({
  formato: format,
  fornecedores: [],
  clientes: [],
  produtos: [],
});

// Relações usam nomes de fornecedores identificados sem ambiguidade, nunca IDs da empresa de origem.
function fields(e: Entry) {
  return {
    nome: e.name,
    categoria: e.category ?? "",
    observacoes: e.notes ?? "",
  };
}

export function asContact(e: Entry) {
  return {
    ...fields(e),
    telefone: e.phone ?? "",
    email: e.email ?? "",
    endereco: e.address ?? "",
  };
}

export function asProduct(e: Entry, supplier = "") {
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
