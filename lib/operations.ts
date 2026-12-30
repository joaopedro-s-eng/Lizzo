import { adjustmentSchema, quoteSale } from "./pricing";
import { wholeUnit, unitSymbol } from "./units";
import { z } from "zod";
import { findProductByGtin, normalizeGtin } from "./gtin";
import {
  catalogSources,
  currentTill,
  lineTotal,
  outstanding,
  hasFeature,
  type Entry,
  type Config,
  emptyRecord,
  methods,
  statuses,
  today,
  title,
  uid,
  operational,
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
  adjustment: adjustmentSchema.optional(),
  documentNo: z.string().trim().max(100).optional(),
  variants: z.array(z.string().trim().min(1).max(90)).min(1).max(60).optional(),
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
  unit: unitSymbol.optional(),
  expiry: date.or(z.literal("")).optional(),
  photo: text.optional(),
  lot: text.optional(),
  sku: text.optional(),
  gtin: text.optional(),
  brand: text.optional(),
  catalogSource: z
    .custom<keyof typeof catalogSources>(
      (v) => typeof v === "string" && Object.hasOwn(catalogSources, v),
    )
    .or(z.literal(""))
    .optional(),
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
  operator?: string,
  register: { id: string; name: string; cashier?: string } = {
    id: "main",
    name: "Caixa principal",
  },
  operatorId?: string,
) {
  const input = inputSchema.parse(raw);
  const kind = input.kind;
  permit(permissions, kind);
  if (input.adjustment)
    requireThat(
      op === "sell" && hasFeature(config, "discount"),
      "Descontos indisponíveis para esta operação.",
      403,
    );
  if (
    op === "receive" ||
    op === "move" ||
    op === "variants" ||
    op === "void" ||
    op === "till"
  )
    requireThat(
      hasFeature(config, op),
      "Função desativada para esta empresa.",
      403,
    );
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
    if (rows.some((r) => r.id === entry.id)) {
      entry.updatedAt = Date.now();
      entry.updatedBy = operator;
    } else {
      entry.operator = operator;
      entry.operatorId = operatorId;
      if (
        entry.kind === "till" ||
        (entry.kind === "sales" &&
          config.enabled.includes("finance") &&
          hasFeature(config, "till"))
      ) {
        entry.registerId = register.id;
        entry.registerName = register.name;
        entry.cashier = register.cashier;
      }
    }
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
    requireThat(
      !wholeUnit(product.unit, config.units) || Number.isInteger(delta),
      "Use quantidades inteiras para esta unidade.",
    );
    const remaining = calcQty(product.quantity! + delta);
    requireThat(
      remaining >= 0,
      "Estoque insuficiente para " + product.name + ".",
      409,
    );
    requireThat(remaining <= 999999999, "Quantidade acima do limite.");
    put({ ...product, quantity: remaining, cost: cost ?? product.cost });
    put({
      ...emptyRecord("moves", product.name),
      product: key,
      quantity: Math.abs(delta),
      direction: delta < 0 ? "Saída" : "Entrada",
      category: reason,
      amount: money.parse(
        lineTotal(Math.abs(delta), cost ?? product.cost ?? 0),
      ),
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
  const till = currentTill(rows, register.id);
  let creditCashDelta = 0;
  if (op === "variants") {
    requireThat(
      kind === "stock" &&
        prior &&
        !prior.parentId &&
        prior.status !== "Arquivado" &&
        input.variants,
      "Selecione um produto ativo para criar a grade.",
    );
    const used = new Set(
      rows
        .filter((r) => r.parentId === prior.id)
        .map((r) => r.variant?.toLowerCase()),
    );
    for (const variant of input.variants) {
      requireThat(
        !used.has(variant.toLowerCase()),
        "Combinação já cadastrada. Confira a grade e os produtos arquivados.",
        409,
      );
      used.add(variant.toLowerCase());
      const name = prior.name + " · " + variant;
      requireThat(
        name.length <= 120,
        "Encurte o nome do produto ou a combinação.",
      );
      put({
        ...emptyRecord("stock", name),
        parentId: prior.id,
        variant,
        quantity: 0,
        unit: prior.unit,
        cost: prior.cost,
        amount: prior.amount,
        category: prior.category,
        brand: prior.brand,
        photo: prior.photo,
        min: 0,
      });
    }
  } else if (op === "till") {
    requireThat(kind === "finance" && !prior, "Operação de caixa inválida.");
    const action = z
      .enum(["Abertura", "Sangria", "Suprimento", "Fechamento"])
      .parse(input.category);
    const amount = money.parse(input.amount);
    const opening = action === "Abertura";
    if (action === "Sangria" || action === "Suprimento")
      requireThat(
        hasFeature(config, action === "Sangria" ? "withdraw" : "deposit"),
        "Operação desativada para esta empresa.",
        403,
      );
    requireThat(
      opening ? !till.open : !!till.open,
      opening ? "Já existe um caixa aberto." : "Abra o caixa primeiro.",
      409,
    );
    if (action === "Sangria" || action === "Suprimento")
      requireThat(
        amount > 0 && input.notes,
        "Informe valor positivo e motivo.",
      );
    if (action === "Sangria")
      requireThat(
        amount <= till.balance,
        "Sangria maior que o saldo disponível.",
        409,
      );
    const event = emptyRecord("till", action);
    const shiftTotals: Record<string, number> = {};
    if (action === "Fechamento") {
      for (const sale of rows) {
        if (sale.kind !== "sales") continue;
        for (const paid of sale.collections ?? []) {
          if (paid.shiftId === till.open?.id && paid.method !== "Dinheiro")
            shiftTotals[paid.method] =
              (shiftTotals[paid.method] ?? 0) + paid.amount;
        }
      }
      shiftTotals.Dinheiro = till.items
        .filter((e) => e.category === "Recebimento")
        .reduce((v, e) => v + e.amount, 0);
    }
    put({
      ...event,
      shiftTotals: action === "Fechamento" ? shiftTotals : undefined,
      shiftId: till.open?.id ?? event.id,
      category: action,
      amount,
      notes: input.notes,
      expected: action === "Fechamento" ? till.balance : undefined,
      direction:
        action === "Sangria"
          ? "Saída"
          : action === "Fechamento"
            ? undefined
            : "Entrada",
    });
  } else if (op === "receive") {
    requireThat(
      kind === "moves" && input.receipt && !prior,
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
      adjust(
        line.product,
        line.quantity,
        input.documentNo ? "Doc. " + input.documentNo : "Entrada manual",
        undefined,
        line.cost,
      );
    }
  } else if (op === "archive") {
    if (kind === "stock" && prior) {
      requireThat(
        !rows.some((r) => r.parentId === prior.id && r.status !== "Arquivado"),
        "Arquive antes as variações ativas.",
      );
      if (prior.parentId) lookup(prior.parentId, "stock");
    }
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
    const bills = rows.filter(
      (e) => e.kind === "finance" && e.sale === prior.id,
    );
    const bill = bills.find((e) => e.status === "Pendente");
    if (bills.length || prior.credit) {
      requireThat(
        config.enabled.includes("finance") && permissions.includes("finance"),
        "Solicite a baixa a alguém com acesso ao Financeiro.",
        403,
      );
      requireThat(bill, "Não há título pendente para esta venda.", 409);
    }
    if (prior.credit) {
      const method = input.method;
      requireThat(
        method && methods.includes(method),
        "Escolha como o cliente quitou o fiado.",
      );
      const due = outstanding(prior);
      requireThat(
        bill &&
          bill.credit &&
          bill.amount === due &&
          bills
            .filter((b) => b.status === "Pago")
            .reduce((sum, b) => sum + b.amount, 0) ===
            prior.amount - due,
        "Divergência no saldo do fiado. Confira o financeiro.",
        409,
      );
      const paid = input.amount ?? due;
      requireThat(
        paid > 0 && paid <= due,
        "Informe um valor positivo até o saldo em aberto.",
      );
      const remaining = due - paid;
      const cash = method === "Dinheiro";
      if (cash) creditCashDelta = paid;
      // A soma de recebimentos e do único título aberto é sempre o valor original.
      if (remaining) put({ ...bill, amount: remaining });
      put({
        ...bill,
        ...(remaining ? { id: uid(), created: Date.now() } : {}),
        amount: paid,
        method,
        date: today(),
        status: "Pago",
        receivedAt: Date.now(),
        receivedBy: operator,
        ...(cash && hasFeature(config, "till")
          ? { registerId: register.id, registerName: register.name }
          : {}),
      });
      const mixed = bills.some(
        (b) => b.status === "Pago" && b.method !== method,
      );
      put({
        ...prior,
        remaining,
        status: remaining ? "Pendente" : "Pago",
        method: remaining ? "Fiado" : mixed ? "Misto" : method,
      });
    } else {
      requireThat(
        input.amount === undefined || input.amount === prior.amount,
        "Somente vendas no fiado aceitam recebimento parcial.",
      );
      if (bill)
        put({ ...bill, method: prior.method, date: today(), status: "Pago" });
      put({ ...prior, status: "Pago" });
    }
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
        if (prior.status === "Pago" && input.status !== "Pago")
          requireThat(
            hasFeature(config, "void"),
            "Estorno desativado para esta empresa.",
            403,
          );
        requireThat(
          !prior.credit,
          "Para quitar o fiado, abra a venda vinculada.",
        );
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
    if (prior.credit) {
      requireThat(
        permissions.includes("finance"),
        "O estorno do fiado exige acesso ao Financeiro.",
        403,
      );
      creditCashDelta = -rows
        .filter(
          (e) =>
            e.sale === prior.id &&
            e.kind === "finance" &&
            e.status === "Pago" &&
            e.method === "Dinheiro",
        )
        .reduce((sum, e) => sum + e.amount, 0);
    }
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
    put({
      ...prior,
      status: "Cancelado",
      ...(prior.credit ? { remaining: 0 } : {}),
    });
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
      adjust(p.id, -l.quantity, sale.name, sale.id);
      return {
        ...l,
        name: p.name,
        category: p.category,
        price: p.amount,
        unit: p.unit,
      };
    });
    const quote = quoteSale(
      lines,
      input.adjustment,
      config.promotions,
      today(),
    );
    requireThat(!quote.error, quote.error || "Desconto inválido.");
    const amount = money.positive().parse(quote.total);
    if (input.adjustment)
      requireThat(
        input.amount === amount,
        "O total mudou. Revise o desconto antes de cobrar.",
        409,
      );
    const employee = link(input.employee, "staff"),
      customer = link(input.customer, "clients");
    const rate =
      employee && config.enabled.includes("commission")
        ? lookup(employee, "staff").rate || 0
        : 0;
    const credit = input.method === "Fiado";
    if (credit) {
      requireThat(
        customer && input.due && input.due >= today(),
        "Para vender fiado, escolha um cliente e um vencimento a partir de hoje.",
      );
      requireThat(
        permissions.includes("finance") && config.enabled.includes("finance"),
        "O fiado exige o Financeiro.",
        403,
      );
    }
    const status = credit || input.status === "Pendente" ? "Pendente" : "Pago";
    const due = input.due || today();
    if (status === "Pendente")
      requireThat(due >= today(), "O vencimento deve ser a partir de hoje.");
    const method = credit
      ? "Fiado"
      : methods.includes(input.method || "")
        ? input.method
        : "Pix";
    put({
      ...sale,
      ...(quote.discount ? { discount: quote.discount } : {}),
      buyer: customer ? lookup(customer, "clients").name : "Consumidor final",
      seller: employee ? lookup(employee, "staff").name : operator,
      credit,
      ...(credit ? { remaining: amount } : {}),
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
        category: credit ? "Fiado" : "Vendas",
        credit,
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
      if (
        prior &&
        (prior.parentId || rows.some((r) => r.parentId === prior.id))
      )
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
  if (op === "void" && prior?.collections) {
    const sale = changes.get(prior.id);
    if (sale)
      sale.collections = [
        ...prior.collections,
        ...prior.collections
          .filter((p) => p.amount > 0)
          .map((p) => ({
            ...p,
            amount: -p.amount,
            at: Date.now(),
            actor: operator || "",
            registerId: register.id,
            shiftId: till.open?.id,
          })),
      ];
  }
  // Lançamentos de caixa são imutáveis. Estornos geram o movimento inverso.
  if (
    (rows.some((e) => e.kind === "till") ||
      register.id !== "main" ||
      !!register.cashier) &&
    hasFeature(config, "till") &&
    config.enabled.includes("finance")
  ) {
    for (const sale of changes.values()) {
      if (sale.kind !== "sales") continue;
      const before = rows.find((r) => r.id === sale.id);
      const delta = sale.credit
        ? creditCashDelta
        : sale.method === "Dinheiro"
          ? (Number(sale.status === "Pago") -
              Number(before?.status === "Pago")) *
            sale.amount
          : 0;
      if (!delta) continue;
      const paid = delta > 0;
      const amount = Math.abs(delta);
      requireThat(till.open, "Abra o caixa antes de movimentar dinheiro.", 409);
      requireThat(
        paid || till.balance >= amount,
        "Saldo insuficiente. Registre um suprimento antes do estorno.",
        409,
      );
      put({
        ...emptyRecord("till", sale.name),
        shiftId: till.open.id,
        category: paid ? "Recebimento" : "Estorno",
        amount,
        direction: paid ? "Entrada" : "Saída",
      });
    }
  }
  return [...changes.values()];
}
