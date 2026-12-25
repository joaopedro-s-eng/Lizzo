import { z } from "zod";
import { findProductByGtin, normalizeGtin } from "./gtin";
import {
  catalogSources,
  freeSlot,
  currentTill,
  byMethod,
  cashIns,
  cashOuts,
  isExpense,
  tender,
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
  origin: z.string().trim().max(160).optional(),
  destination: z.string().trim().max(160).optional(),
  reason: z.string().trim().max(500).optional(),
  proof: id.optional(),
  billId: id.optional(),
  reversalOf: id.optional(),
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
  unit: text.optional(),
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
    freeSlot(
      rows,
      item.date,
      start,
      item.duration!,
      item.employee || "",
      item.id,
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
  limit?: number,
) {
  const input = inputSchema.parse(raw);
  const kind = input.kind;
  permit(permissions, kind);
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
  if (prior?.movementId && (op === "save" || op === "status"))
    throw new BusinessError(
      "Este lançamento é controlado pelo caixa. Estorne a movimentação original.",
      409,
    );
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
        Math.round(Math.abs(delta) * (cost ?? product.cost ?? 0)),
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
  const checkOut = (method: string, amount: number) => {
    requireThat(
      limit === undefined || amount <= limit,
      "Valor superior ao limite do operador.",
      403,
    );
    requireThat(
      amount <= byMethod(till.items, method),
      "Saída maior que o saldo disponível em " + method + ".",
      409,
    );
  };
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
    const action = input.category || "";
    const opening = action === "Abertura",
      closing = action === "Fechamento";
    requireThat(
      opening ? !till.open : !!till.open,
      opening ? "Já existe um caixa aberto." : "Abra o caixa primeiro.",
      409,
    );
    const event = emptyRecord("till", action);
    const base = {
      ...event,
      shiftId: till.open?.id ?? event.id,
      category: action,
      notes: input.notes,
    };
    if (opening || closing) {
      put({
        ...base,
        amount: money.parse(input.amount),
        method: "Dinheiro",
        expected: closing ? till.balance : undefined,
        direction: opening ? "Entrada" : undefined,
      });
    } else if (action === "Estorno") {
      const source = till.items.find((r) => r.id === input.reversalOf);
      requireThat(
        source &&
          (cashIns.includes(source.category) ||
            cashOuts.includes(source.category)) &&
          !source.reversalOf &&
          !source.saleRef,
        "Escolha um lançamento manual deste turno.",
      );
      requireThat(input.reason, "Justifique o estorno.");
      requireThat(
        !rows.some((r) => r.reversalOf === source.id),
        "Lançamento já estornado.",
        409,
      );
      if (source.direction === "Entrada")
        checkOut(tender(source), source.amount);
      if (source.billId) {
        const bill = lookup(source.billId, "finance");
        requireThat(
          bill.movementId === source.id && bill.status === "Pago",
          "Conta já alterada.",
          409,
        );
        put({
          ...bill,
          status: source.obligation ? "Pendente" : "Cancelado",
          movementId: source.obligation ? undefined : source.id,
          method: source.originalMethod,
          date: source.originalDate || bill.date,
        });
      }
      put({
        ...base,
        name: "Estorno · " + source.category,
        method: tender(source),
        direction: source.direction === "Entrada" ? "Saída" : "Entrada",
        amount: source.amount,
        origin: source.destination,
        destination: source.origin,
        reversalOf: source.id,
        reason: input.reason,
        billId: source.billId,
        employee: source.employee,
        supplier: source.supplier,
        customer: source.customer,
      });
    } else {
      const out = cashOuts.includes(action);
      requireThat(
        out || cashIns.includes(action),
        "Categoria de caixa inválida.",
      );
      const amount = money.positive().parse(input.amount),
        method = input.method || "Dinheiro";
      requireThat(methods.includes(method), "Meio de pagamento inválido.");
      if (action === "Reforço")
        requireThat(method === "Dinheiro", "Reforço exige dinheiro.");
      if (action === "Suprimento" || action === "Sangria") {
        requireThat(
          hasFeature(config, out ? "withdraw" : "deposit"),
          "Operação desativada.",
          403,
        );
        requireThat(
          method === "Dinheiro",
          "Use dinheiro para sangria e suprimento.",
        );
      }
      const origin =
        input.origin || (out && method === "Dinheiro" ? register.name : "");
      const destination = input.destination || (!out ? register.name : "");
      requireThat(
        input.reason && origin && destination,
        "Informe origem, destino e justificativa.",
      );
      if (out) checkOut(method, amount);
      const movement: Entry = {
        ...base,
        origin,
        destination,
        reason: input.reason,
        proof: input.proof,
        amount,
        method,
        direction: out ? "Saída" : "Entrada",
      };
      if (input.supplier) movement.supplier = link(input.supplier, "suppliers");
      if (input.employee) movement.employee = link(input.employee, "staff");
      if (action === "Pagamento de fornecedores")
        requireThat(movement.supplier, "Selecione o fornecedor.");
      if (action === "Adiantamento de funcionários")
        requireThat(movement.employee, "Selecione o funcionário.");
      if (input.billId) {
        const bill = lookup(input.billId, "finance");
        requireThat(
          isExpense(movement) || action === "Outras entradas",
          "Categoria incompatível com a conta.",
        );
        requireThat(
          bill.status === "Pendente" &&
            !bill.sale &&
            !bill.movementId &&
            bill.direction === movement.direction,
          "Esta conta já foi liquidada ou não é compatível.",
          409,
        );
        requireThat(
          bill.amount === amount,
          "O valor deve ser igual ao saldo da conta.",
        );
        requireThat(
          !bill.supplier ||
            !movement.supplier ||
            bill.supplier === movement.supplier,
          "Fornecedor diferente da conta.",
        );
        Object.assign(movement, {
          obligation: true,
          billId: bill.id,
          originalDate: bill.date,
          originalMethod: bill.method,
          customer: bill.customer,
          supplier: movement.supplier || bill.supplier,
        });
        put({
          ...bill,
          method,
          date: today(),
          status: "Pago",
          movementId: event.id,
        });
      } else if (isExpense(movement) || action === "Outras entradas") {
        const bill = emptyRecord("finance", input.reason);
        movement.billId = bill.id;
        movement.originalMethod = method;
        put({
          ...bill,
          category: action,
          method,
          due: today(),
          amount,
          status: "Pago",
          direction: movement.direction,
          movementId: event.id,
          supplier: movement.supplier,
          employee: movement.employee,
        });
      }
      put(movement);
    }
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
    const bill = rows.find((e) => e.kind === "finance" && e.sale === prior.id);
    const method = prior.credit ? input.method : prior.method;
    if (prior.credit)
      requireThat(
        method && methods.includes(method),
        "Escolha como o cliente quitou o fiado.",
      );
    if (bill) {
      requireThat(
        permissions.includes("finance"),
        "Solicite a baixa a alguém com acesso ao Financeiro.",
        403,
      );
      put({ ...bill, method, date: today(), status: "Pago" });
    }
    put({ ...prior, method, status: "Pago" });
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
        requireThat(
          prior.status !== "Pago" || input.status === "Pago",
          "Estorne a venda para desfazer o pagamento.",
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
    requireThat(input.reason, "Informe o motivo do estorno.");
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
      reversedBy: operator,
      reversedAt: Date.now(),
      reversedReason: input.reason,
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
    if (hasFeature(config, "till") && config.enabled.includes("finance"))
      requireThat(till.open, "Abra o caixa antes de vender.", 409);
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
    const method = credit
      ? "Fiado"
      : methods.includes(input.method || "")
        ? input.method
        : "Pix";
    put({
      ...sale,
      credit,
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
        supplier: permissions.includes("suppliers")
          ? link(input.supplier, "suppliers")
          : prior?.supplier,
        customer: permissions.includes("clients")
          ? link(input.customer, "clients")
          : prior?.customer,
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
  // Um único movimento por mudança efetiva de pagamento. O financeiro já é atualizado acima.
  if (hasFeature(config, "till") && config.enabled.includes("finance")) {
    for (const sale of changes.values()) {
      if (sale.kind !== "sales") continue;
      const before = rows.find((r) => r.id === sale.id),
        paid = sale.status === "Pago";
      if (paid === (before?.status === "Pago")) continue;
      requireThat(till.open, "Abra o caixa antes de movimentar valores.", 409);
      const method = sale.method || "Pix";
      const received = rows.find(
        (e) =>
          e.kind === "till" &&
          e.saleRef === sale.id &&
          e.direction === "Entrada" &&
          !rows.some((r) => r.reversalOf === e.id),
      );
      if (!paid) {
        requireThat(input.reason, "Informe a justificativa do estorno.");
        checkOut(method, sale.amount);
      }
      const bill = Array.from(changes.values()).find(
        (e) => e.kind === "finance" && e.sale === sale.id,
      );
      put({
        ...emptyRecord("till", sale.name),
        shiftId: till.open.id,
        category: paid
          ? sale.credit
            ? "Recebimento de fiado"
            : "Recebimento"
          : "Estorno",
        amount: sale.amount,
        direction: paid ? "Entrada" : "Saída",
        method,
        customer: sale.customer,
        saleRef: sale.id,
        billId: bill?.id,
        origin: paid ? "Cliente" : register.name,
        destination: paid ? register.name : "Cliente",
        reason: paid ? sale.name : input.reason,
        reversalOf: paid ? undefined : received?.id,
      });
    }
  }
  return [...changes.values()];
}
