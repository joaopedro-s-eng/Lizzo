import { findProductByGtin, normalizeGtin } from "./gtin";
import { z } from "zod";
import {
  type Entry,
  type Config,
  emptyRecord,
  methods,
  statuses,
  today,
  title,
  uid,
  operational,
  canReceive,
} from "./business";

export class BusinessError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function requireThat(
  condition: unknown,
  message: string,
  status = 400,
): asserts condition {
  if (!condition) throw new BusinessError(message, status);
}
const text = z.string().trim().max(260);
const notes = z.string().trim().max(2000);
const money = z.number().int().min(0).max(99999999999);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (d) =>
      Number.isFinite(Date.parse(d)) &&
      new Date(d).toISOString().slice(0, 10) === d,
    "Data inválida.",
  );
const quantity = z.number().min(0).max(999999999).multipleOf(0.001);
const id = z.string().uuid();
const line = z.object({
  name: title,
  price: money,
  quantity: quantity.positive(),
  product: z.union([id, z.literal("")]),
  category: text,
});
const inputSchema = z.object({
  documentNo: z.string().trim().max(100).optional(),
  receipt: z
    .array(
      z.object({
        product: id,
        quantity: quantity.positive(),
        cost: money.optional(),
      }),
    )
    .min(1)
    .max(100)
    .optional(),
  kind: title,
  id: id.optional(),
  name: text.optional(),
  date: date.optional(),
  amount: money.optional(),
  cost: money.optional(),
  quantity: quantity.optional(),
  min: quantity.optional(),
  direction: z.enum(["Entrada", "Saída"]).optional(),
  category: text.optional(),
  status: text.optional(),
  notes: notes.optional(),
  customer: text.optional(),
  supplier: text.optional(),
  employee: text.optional(),
  method: text.optional(),
  due: date.or(z.literal("")).optional(),
  phone: text.optional(),
  email: text.optional(),
  address: text.optional(),
  rate: z.number().min(0).max(100).optional(),
  unit: text.optional(),
  expiry: date.or(z.literal("")).optional(),
  photo: text.optional(),
  lot: text.optional(),
  sku: text.optional(),
  gtin: text.optional(),
  product: text.optional(),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
  duration: z.number().int().min(1).max(1440).optional(),
  driver: text.optional(),
  lines: z.array(line).min(1).max(80).optional(),
  delivery: z.boolean().optional(),
  kitchen: z.boolean().optional(),
  custom: z.record(z.string().max(70), text).optional(),
});
export function permit(enabled: string[], kind: string) {
  requireThat(
    enabled.includes(kind === "moves" ? "stock" : kind),
    "Este recurso está desativado ou seu perfil não tem acesso.",
    403,
  );
}
function overlap(rows: Entry[], item: Entry) {
  if (item.status === "Cancelado") return;
  const minutes = (value: string) =>
    Number(value.slice(0, 2)) * 60 + Number(value.slice(-2));
  const start = minutes(item.time!),
    end = start + item.duration!;
  requireThat(end <= 1440, "O horário deve terminar no mesmo dia.");
  requireThat(
    !rows.some(
      (r) =>
        r.id !== item.id &&
        r.kind === "calendar" &&
        r.date === item.date &&
        r.employee === item.employee &&
        r.status !== "Cancelado" &&
        minutes(r.time!) < end &&
        minutes(r.time!) + r.duration! > start,
    ),
    "Este horário já está reservado.",
    409,
  );
}
function requiredName(s?: string) {
  return title.parse(s);
}
function calcQty(v: number) {
  return Math.round(v * 1000) / 1000;
}
export function transact(
  rows: Entry[],
  config: Config,
  op: string,
  raw: unknown,
  permissions: string[],
) {
  const input = inputSchema.parse(raw);
  const kind = input.kind;
  permit(permissions, kind);
  requireThat(
    operational(config).includes(kind) || kind === "moves",
    "Recurso inválido.",
  );
  const prior = input.id
    ? rows.find((r) => r.id === input.id && r.kind === kind)
    : undefined;
  if (input.id) requireThat(prior, "Registro indisponível.", 404);
  const changes = new Map<string, Entry>();
  const put = (entry: Entry) => {
    changes.set(entry.id, entry);
    return entry;
  };
  const lookup = (key: string, recordKind: string) => {
    const row = changes.get(key) || rows.find((r) => r.id === key);
    requireThat(
      row && row.kind === recordKind && row.status !== "Arquivado",
      "Cadastro indisponível. Atualize a tela.",
    );
    return row;
  };
  function link(key: string | undefined, target: string) {
    if (!key) return "";
    permit(permissions, target);
    return lookup(key, target).id;
  }
  function adjust(
    key: string,
    delta: number,
    reason: string,
    sale?: string,
    cost?: number,
  ) {
    const product = lookup(key, "stock");
    const remaining = calcQty(product.quantity! + delta);
    requireThat(
      remaining >= 0,
      "Estoque insuficiente para " + product.name + ".",
      409,
    );
    requireThat(remaining <= 999999999, "Quantidade acima do limite.");
    const amount = Math.round(Math.abs(delta) * (cost ?? product.cost ?? 0));
    requireThat(
      Number.isSafeInteger(amount),
      "Valor do movimento acima do limite.",
    );
    put({ ...product, quantity: remaining, cost: cost ?? product.cost });
    put({
      ...emptyRecord("moves", product.name),
      product: key,
      quantity: Math.abs(delta),
      direction: delta < 0 ? "Saída" : "Entrada",
      category: reason,
      amount,
      unit: product.unit,
      ...(op === "receive"
        ? {
            documentNo: input.documentNo,
            notes: input.notes,
            cost: cost ?? product.cost,
          }
        : {}),
      sale,
    });
  }
  if (prior?.sale && ["delivery", "kitchen"].includes(kind)) {
    requireThat(
      lookup(prior.sale, "sales").status !== "Cancelado",
      "A venda já foi estornada.",
    );
  }
  if (op === "receive") {
    requireThat(
      canReceive(config),
      "Entrada desativada para esta empresa.",
      403,
    );
    requireThat(
      kind === "moves" && input.receipt && !input.id,
      "Confira os itens da entrada.",
    );
    if (input.documentNo) {
      const ref = input.documentNo.toLowerCase();
      requireThat(
        !rows.some(
          (r) => r.kind === "moves" && r.documentNo?.toLowerCase() === ref,
        ),
        "Documento já recebido nesta empresa.",
        409,
      );
    }
    for (const line of input.receipt) {
      const product = lookup(line.product, "stock");
      requireThat(
        product.unit !== "un" || Number.isInteger(line.quantity),
        "Use quantidades inteiras para unidades.",
      );
      adjust(
        line.product,
        line.quantity,
        input.documentNo ? "Doc. " + input.documentNo : "Entrada manual",
        undefined,
        line.cost,
      );
    }
  } else if (op === "archive") {
    requireThat(
      prior &&
        ![
          "finance",
          "sales",
          "moves",
          "kitchen",
          "calendar",
          "delivery",
        ].includes(kind),
      "Registro não arquivável.",
    );
    put({
      ...prior,
      status: prior.status === "Arquivado" ? "Ativo" : "Arquivado",
    });
  } else if (op === "settle") {
    requireThat(
      prior && kind === "sales" && prior.status === "Pendente",
      "A venda não está pendente.",
    );
    const bill = rows.find((e) => e.kind === "finance" && e.sale === prior.id);
    if (bill) {
      requireThat(
        permissions.includes("finance"),
        "Solicite a baixa a alguém com acesso ao Financeiro.",
        403,
      );
      put({ ...bill, date: today(), status: "Pago" });
    }
    put({ ...prior, status: "Pago" });
  } else if (op === "status") {
    requireThat(
      prior && input.status && statuses[kind]?.includes(input.status),
      "Situação inválida.",
    );
    const after = { ...prior, status: input.status };
    if (kind === "finance") {
      requireThat(
        !prior.sale || input.status !== "Cancelado",
        "Cancele a venda para estornar este lançamento.",
      );
      if (prior.sale) {
        const sale = lookup(prior.sale, "sales");
        requireThat(sale.status !== "Cancelado", "Venda cancelada.");
        put({ ...sale, status: input.status });
      }
      if (input.status === "Pago") after.date = today();
    }
    if (kind === "calendar") overlap(rows, after);
    put(after);
  } else if (op === "void") {
    requireThat(
      kind === "sales" && prior && prior.status !== "Cancelado",
      "Venda indisponível para estorno.",
    );
    for (const l of prior.lines || [])
      if (l.product) {
        requireThat(
          config.enabled.includes("stock"),
          "Reative o estoque para devolver os produtos.",
        );
        adjust(l.product, l.quantity, "Estorno de " + prior.name, prior.id);
      }
    for (const e of rows.filter(
      (r) => r.sale === prior.id && r.kind !== "moves",
    )) {
      requireThat(
        config.enabled.includes(e.kind),
        "Reative os módulos vinculados antes de estornar a venda.",
      );
      put({ ...e, status: "Cancelado" });
    }
    put({ ...prior, status: "Cancelado" });
  } else if (op === "move") {
    requireThat(
      kind === "moves" && input.product && input.quantity && input.direction,
      "Informe o produto e a quantidade.",
    );
    adjust(
      input.product,
      input.quantity * (input.direction === "Entrada" ? 1 : -1),
      input.notes || "Ajuste manual",
    );
  } else if (op === "sell") {
    requireThat(
      kind === "sales" && input.lines && !prior,
      "Adicione itens à venda.",
    );
    const sale = emptyRecord(
      "sales",
      "Venda #" + uid().slice(0, 6).toUpperCase(),
    );
    const lines = input.lines.map((l) => {
      if (!l.product) return l;
      permit(permissions, "stock");
      const p = lookup(l.product, "stock");
      requireThat(
        p.amount === l.price,
        "O preço mudou. Atualize o carrinho.",
        409,
      );
      if (p.unit === "un")
        requireThat(
          Number.isInteger(l.quantity),
          "Use quantidades inteiras para unidades.",
        );
      adjust(p.id, -l.quantity, sale.name, sale.id);
      return { ...l, name: p.name, category: p.category, price: p.amount };
    });
    const amount = money
      .positive()
      .parse(lines.reduce((v, l) => v + Math.round(l.price * l.quantity), 0));
    const employee = link(input.employee, "staff"),
      customer = link(input.customer, "clients");
    const rate =
      employee && config.enabled.includes("commission")
        ? lookup(employee, "staff").rate || 0
        : 0;
    const status = input.status === "Pendente" ? "Pendente" : "Pago";
    const due = input.due || today();
    const method = methods.includes(input.method || "") ? input.method : "Pix";
    put({
      ...sale,
      amount,
      lines,
      method,
      customer,
      employee,
      bonus: Math.round((amount * rate) / 100),
      status,
      category: lines[0].category || "Vendas",
      notes: input.notes,
      due,
    });
    if (config.enabled.includes("finance"))
      put({
        ...emptyRecord("finance", sale.name),
        sale: sale.id,
        amount,
        due,
        category: "Vendas",
        method,
        direction: "Entrada",
        status,
        customer,
      });
    if (input.delivery) {
      permit(permissions, "delivery");
      requireThat(input.address, "Informe o endereço de entrega.");
      put({
        ...emptyRecord("delivery", sale.name),
        category: "Entrega",
        address: input.address,
        customer,
        sale: sale.id,
        status: statuses.delivery[0],
        notes: input.notes,
      });
    }
    if (input.kitchen) {
      permit(permissions, "kitchen");
      put({
        ...emptyRecord("kitchen", sale.name),
        sale: sale.id,
        status: statuses.kitchen[0],
        customer,
        notes:
          lines.map((l) => l.quantity + " × " + l.name).join("\n") +
          "\n" +
          (input.notes || ""),
      });
    }
  } else if (op === "save") {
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
      }
      const photo = input.photo || "";
      requireThat(
        !photo ||
          id.safeParse(photo).success ||
          /^\/catalog\/[a-z]+\.webp$/.test(photo),
        "Imagem inválida.",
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
          amount: Math.round(entry.quantity * entry.cost!),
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
            requireThat(
              Number.isFinite(Number(v)),
              "Preencha um número válido.",
            );
          return [f.key, v];
        }),
      );
    }
    put(entry);
  } else throw new BusinessError("Ação inválida.");
  return [...changes.values()];
}
