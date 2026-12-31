import { wholeUnit } from "../inventory/units";
import { findProductByGtin, normalizeGtin } from "../inventory/gtin";
import { lineTotal } from "../sales/pricing";
import type { Entry } from "@lizzo/contracts/records/entry";
import { emptyRecord } from "./entry";
import { statuses } from "@lizzo/contracts/records/options";
import { today } from "../format/dates";
import { title } from "@lizzo/contracts/companies/config";
import { requireThat } from "../errors";
import { money, date, id } from "@lizzo/contracts/operations/input";
import { overlap } from "../scheduling/conflicts";
import type { Transaction } from "../operations/transaction";

function requiredName(s?: string) {
  return title.parse(s);
}

export function saveEntry(tx: Transaction) {
  const { input, kind, prior, put, link, config, permissions, rows } = tx;
  requireThat(
    !["moves", "sales"].includes(kind) &&
      (!prior?.sale || ["delivery", "kitchen"].includes(kind)),
    "Edite o registro de origem.",
  );
  const name = requiredName(input.name);
  const entry: Entry = {
    ...(prior || emptyRecord(kind, name)),
    name,
    category: input.category || "",
    notes: input.notes || "",
    date: input.date || prior?.date || today(),
  };
  if (kind === "stock") {
    if (prior && (prior.parentId || rows.some((r) => r.parentId === prior.id)))
      requireThat(
        (input.unit || "un") === prior.unit,
        "A unidade deve permanecer igual em toda a grade.",
      );
    requireThat(
      !rows.some(
        (v) =>
          v.kind === "stock" &&
          v.id !== prior?.id &&
          input.sku &&
          v.sku?.toLowerCase() === input.sku.toLowerCase(),
      ),
      "Código de produto já cadastrado.",
      409,
    );
    if (input.gtin !== undefined) {
      const gtin = input.gtin ? normalizeGtin(input.gtin) : "";
      requireThat(
        gtin !== null,
        "Código de barras inválido. Confira os dígitos.",
      );
      const duplicate = gtin && findProductByGtin(rows, gtin);
      requireThat(
        !duplicate || duplicate.id === prior?.id,
        "Código de barras já cadastrado nesta empresa.",
        409,
      );
      entry.gtin = gtin;
      if (gtin !== prior?.gtin) delete entry.catalogSource;
    }
    if (input.brand !== undefined) entry.brand = input.brand;
    if (input.catalogSource !== undefined)
      entry.catalogSource = (entry.gtin && input.catalogSource) || undefined;
    const photo = input.photo || "";
    requireThat(
      !photo ||
        id.safeParse(photo).success ||
        /^\/catalog\/[a-z]+\.webp$/.test(photo),
      "Imagem inválida.",
    );
    if (!prior || prior.unit !== (input.unit || "un"))
      requireThat(
        !wholeUnit(input.unit, config.units) ||
          Number.isInteger(prior?.quantity ?? input.quantity ?? 0),
        "Informe um saldo inteiro para esta unidade.",
      );
    if (prior && prior.unit !== (input.unit || "un"))
      requireThat(
        !prior.quantity,
        "Zere o saldo antes de trocar a unidade de medida.",
      );
    Object.assign(entry, {
      sku: input.sku || "",
      photo,
      amount: money.parse(input.amount),
      cost: input.cost || 0,
      quantity: prior?.quantity ?? input.quantity ?? 0,
      min: input.min || 0,
      unit: input.unit || "un",
    });
    if (permissions.includes("suppliers"))
      entry.supplier = link(input.supplier, "suppliers");
    if (permissions.includes("expiry")) {
      entry.expiry = input.expiry || "";
      entry.lot = input.lot || "";
    }
    if (!prior && entry.quantity)
      put({
        ...emptyRecord("moves", name),
        product: entry.id,
        quantity: entry.quantity,
        direction: "Entrada",
        category: "Saldo inicial",
        unit: entry.unit,
        amount: lineTotal(entry.quantity, entry.cost!),
      });
  } else if (kind === "finance") {
    requireThat(
      input.direction &&
        input.status &&
        statuses.finance.includes(input.status),
      "Confira o tipo do lançamento.",
    );
    Object.assign(entry, {
      direction: input.direction,
      status: input.status,
      due: input.due || entry.date,
      method: input.method,
      amount: money.positive().parse(input.amount),
    });
  } else if (kind === "clients" || kind === "suppliers" || kind === "staff") {
    Object.assign(entry, {
      email: input.email,
      phone: input.phone,
      address: input.address,
    });
    if (kind === "staff" && permissions.includes("commission"))
      entry.rate = input.rate || 0;
  } else if (["kitchen", "calendar", "delivery"].includes(kind)) {
    entry.status =
      input.status && statuses[kind].includes(input.status)
        ? input.status
        : statuses[kind][0];
    if (permissions.includes("clients"))
      entry.customer = link(input.customer, "clients");
    if (kind === "delivery") {
      requireThat(input.address, "Informe o endereço de entrega.");
      entry.address = input.address;
      entry.driver = input.driver;
    }
    if (kind === "calendar") {
      requireThat(
        input.time && input.duration,
        "Informe o horário e a duração.",
      );
      entry.time = input.time;
      entry.duration = input.duration;
      if (permissions.includes("staff"))
        entry.employee = link(input.employee, "staff");
      entry.amount = input.amount || 0;
      overlap(rows, entry);
    }
  } else {
    const custom = config.custom.find((m) => m.key === kind);
    requireThat(custom, "Módulo inexistente.");
    entry.custom = Object.fromEntries(
      custom.fields.map((f) => {
        const v = input.custom?.[f.key] || "";
        if (v && f.type === "date") date.parse(v);
        if (v && ["money", "number"].includes(f.type))
          requireThat(Number.isFinite(Number(v)), "Preencha um número válido.");
        return [f.key, v];
      }),
    );
  }
  put(entry);
}
