import { z } from "zod";

export const modules = {
  sales: ["Vendas", "Registre vendas e monte pedidos com vários itens."],
  finance: [
    "Financeiro",
    "Controle contas a pagar e receber, vencimentos e caixa.",
  ],
  stock: ["Estoque", "Cadastre mercadorias e acompanhe entradas e saídas."],
  delivery: [
    "Logística",
    "Organize separação, transporte e entrega de pedidos.",
  ],
  calendar: ["Agenda", "Marque horários e evite conflitos entre atendimentos."],
  kitchen: ["Cozinha", "Acompanhe a fila de preparo e a retirada dos pedidos."],
  clients: ["Clientes", "Organize contatos e consulte o histórico de compras."],
  suppliers: [
    "Fornecedores",
    "Consulte contatos, mercadorias e condições de compra.",
  ],
  staff: ["Equipe", "Cadastre profissionais e acompanhe as vendas por pessoa."],
  reports: ["Relatórios", "Compare resultados e exporte registros do período."],
  expiry: ["Validades", "Inclua o vencimento nos itens de estoque."],
  commission: [
    "Comissões",
    "Calcule a comissão na venda de cada profissional.",
  ],
  ai: [
    "Assistente IA",
    "Faça perguntas sobre os indicadores dos módulos permitidos.",
  ],
} as const;
export const options = Object.keys(modules);
export const functions = {
  receive: "Entrada de mercadorias · Estoque",
  variants: "Criação de grades · Estoque",
  move: "Ajustes manuais · Estoque",
  barcode: "Leitor e catálogo de produtos · Estoque e Vendas",
  till: "Caixa e fechamento · Financeiro",
  withdraw: "Sangria · Caixa",
  deposit: "Suprimento · Caixa",
  void: "Estorno de vendas",
  exports: "Exportações CSV · Relatórios",
  shortcuts: "Painel de atalhos · Início",
};
export const supportScopes: Record<string, string> = {
  configure: "Alterar módulos, funções e identidade",
  uploads: "Enviar imagens",
  till: "Operar caixa e movimentar dinheiro",
  void: "Estornar vendas",
  custom: "Alterar cadastros personalizados",
  ...Object.fromEntries(
    Object.entries(modules)
      .filter(([k]) => !["reports", "expiry", "commission", "ai"].includes(k))
      .map(([k, [name]]) => [k, "Alterar registros de " + name]),
  ),
};
export const presets: Record<string, string[]> = {
  Comércio: [
    "sales",
    "finance",
    "stock",
    "clients",
    "suppliers",
    "staff",
    "reports",
  ],
  Restaurante: [
    "sales",
    "finance",
    "stock",
    "expiry",
    "clients",
    "kitchen",
    "delivery",
    "suppliers",
    "staff",
    "reports",
  ],
  "Salão de beleza": [
    "sales",
    "finance",
    "calendar",
    "clients",
    "stock",
    "staff",
    "commission",
    "reports",
  ],
  Padaria: [
    "sales",
    "finance",
    "stock",
    "expiry",
    "clients",
    "suppliers",
    "staff",
    "reports",
  ],
  Supermercado: [
    "sales",
    "finance",
    "stock",
    "expiry",
    "delivery",
    "clients",
    "suppliers",
    "staff",
    "reports",
  ],
  Barbearia: [
    "sales",
    "finance",
    "calendar",
    "clients",
    "stock",
    "staff",
    "commission",
    "reports",
  ],
  Pizzaria: [
    "sales",
    "finance",
    "kitchen",
    "delivery",
    "stock",
    "expiry",
    "clients",
    "suppliers",
    "staff",
    "reports",
  ],
  Serviços: ["finance", "calendar", "clients", "staff", "reports"],
  Loja: [
    "sales",
    "finance",
    "stock",
    "delivery",
    "clients",
    "suppliers",
    "staff",
    "reports",
  ],
  Personalizado: [],
};
export const uid = () => crypto.randomUUID();
export const title = z
  .string()
  .trim()
  .min(1, "Preencha os campos obrigatórios.")
  .max(120);
export const safeKey = z.string().regex(/^[a-z][a-z0-9-]{0,50}$/);
export const customSchema = z.object({
  key: safeKey.regex(/^mod-/),
  label: title,
  fields: z
    .array(
      z.object({
        key: safeKey,
        label: title,
        type: z.enum(["text", "number", "date", "money", "check"]),
      }),
    )
    .max(14),
});
export type ExtraModule = z.infer<typeof customSchema>;
export const appearanceSchema = z.object({
  menu: z.enum(["left", "right", "top"]),
  actions: z.enum(["start", "end", "below"]),
  shape: z.enum(["square", "round", "pill"]),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
});
export type Appearance = z.infer<typeof appearanceSchema>;
export const configSchema = z
  .object({
    name: title,
    sector: title,
    brand: title,
    accent: z.string().regex(/^#[0-9a-f]{6}$/i),
    logo: z.string().regex(/^(?:|[a-f0-9-]{36})$/),
    enabled: z.array(safeKey).max(70),
    custom: z.array(customSchema).max(40),
    names: z.record(safeKey, title),
    compact: z.boolean(),
    appearance: appearanceSchema.optional(),
    layout: z.enum(["original", "ocean", "violet", "graphite"]).optional(),
    disabled: z
      .array(z.enum(Object.keys(functions) as [string, ...string[]]))
      .max(30)
      .optional(),
    supportBlocked: z
      .array(safeKey.refine((k) => Object.hasOwn(supportScopes, k)))
      .max(30)
      .optional(),
  })
  .refine(
    (c) =>
      (!c.enabled.includes("expiry") || c.enabled.includes("stock")) &&
      (!c.enabled.includes("commission") ||
        ["staff", "sales"].every((k) => c.enabled.includes(k))) &&
      new Set(c.enabled).size === c.enabled.length &&
      c.enabled.every(
        (id) => options.includes(id) || c.custom.some((m) => m.key === id),
      ) &&
      new Set(c.custom.map((m) => m.key)).size === c.custom.length &&
      Object.keys(c.names).every(
        (id) => options.includes(id) || c.custom.some((m) => m.key === id),
      ),
    "Módulo inválido.",
  );
export type Config = z.infer<typeof configSchema>;
export const hasFeature = (c: Config, key: keyof typeof functions) =>
  !c.disabled?.includes(key);
export function standard(
  sector = "Supermercado",
  name = "Mercado Aurora",
): Config {
  return {
    name,
    sector,
    brand: "Lizzo",
    accent: "#008561",
    logo: "",
    enabled: [...(presets[sector] || [])],
    names: {},
    custom: [],
    compact: false,
  };
}
export const operational = (config: Config) =>
  config.enabled.filter(
    (k) => !["commission", "expiry", "reports", "ai"].includes(k),
  );
export function label(c: Config, key: string) {
  return (
    c.names[key] ||
    c.custom.find((m) => m.key === key)?.label ||
    modules[key as keyof typeof modules]?.[0] ||
    (
      {
        home: "Visão geral",
        review: "Homologação",
        settings: "Configurações",
        admin: "Modelos internos",
        access: "Acessos",
        moves: "Movimentações de estoque",
        till: "Caixa",
        chat: "Atendimento",
        profiles: "Equipe e acessos",
      } as Record<string, string>
    )[key] ||
    key
  );
}
export type ItemLine = {
  product: string;
  name: string;
  quantity: number;
  price: number;
  category: string;
};
export const catalogSources = {
  openfoodfacts: "Open Food Facts",
  openbeautyfacts: "Open Beauty Facts",
  openpetfoodfacts: "Open Pet Food Facts",
  openproductsfacts: "Open Products Facts",
} as const;
export type Entry = {
  origin?: string;
  destination?: string;
  reason?: string;
  proof?: string;
  billId?: string;
  obligation?: boolean;
  movementId?: string;
  reversalOf?: string;
  saleRef?: string;
  originalMethod?: string;
  originalDate?: string;
  reversedBy?: string;
  reversedAt?: number;
  reversedReason?: string;
  registerId?: string;
  registerName?: string;
  cashier?: string;
  operatorId?: string;
  updatedBy?: string;
  shiftId?: string;
  parentId?: string;
  variant?: string;
  expected?: number;
  documentNo?: string;
  updatedAt?: number;
  operator?: string;
  id: string;
  kind: string;
  name: string;
  date: string;
  created: number;
  status: string;
  amount: number;
  category: string;
  notes?: string;
  contact?: string;
  phone?: string;
  email?: string;
  address?: string;
  product?: string;
  sku?: string;
  gtin?: string;
  brand?: string;
  catalogSource?: keyof typeof catalogSources;
  cost?: number;
  quantity?: number;
  min?: number;
  unit?: string;
  photo?: string;
  lot?: string;
  expiry?: string;
  linkedSeat?: boolean;
  supplier?: string;
  customer?: string;
  employee?: string;
  rate?: number;
  bonus?: number;
  lines?: ItemLine[];
  sale?: string;
  time?: string;
  duration?: number;
  due?: string;
  method?: string;
  credit?: boolean;
  direction?: string;
  custom?: Record<string, string>;
  driver?: string;
};
export type Company = {
  id: string;
  config: Config;
  founder: boolean;
  manager: boolean;
  supportUntil: number | null;
  demo: boolean;
};
export const supportCan = (org: Company, key: string) =>
  !org.supportUntil || !org.config.supportBlocked?.includes(key);
export const canConfigure = (org: Company) =>
  org.founder ||
  org.manager ||
  (!!org.supportUntil && supportCan(org, "configure"));
export type SupportInfo = {
  expires: number | null;
  events: {
    revision: number;
    created: number;
    action: string;
    module: string | null;
  }[];
};
export type Member = {
  id: string;
  label: string;
  allowed: string[];
  active: boolean;
  expires: number;
};
export type DirectoryCompany = {
  id: string;
  name: string;
  sector: string;
  created: number | null;
  kind: "client" | "review" | "internal";
  contact: string | null;
  representation: string | null;
  amount: number | null;
  state: string | null;
};
export type Platform = {
  platform: true;
  user: string;
  representation: string;
  spaces: {
    id: string;
    name: string;
    sector: string;
    internal: boolean;
    supportUntil: number | null;
  }[];
  subscriptions: number;
  directory: DirectoryCompany[];
};
export const layouts = {
  original: {
    label: "Original",
    color: "#008561",
    note: "Menu à esquerda e ações à direita",
  },
  ocean: {
    label: "Oceano",
    color: "#1661bb",
    note: "Menu superior e ações sob o título",
  },
  violet: {
    label: "Violeta",
    color: "#7541bb",
    note: "Menu à direita e botões em pílula",
  },
  graphite: {
    label: "Grafite",
    color: "#b44613",
    note: "Ações à esquerda e botões retos",
  },
} as const;
export const appearanceFor = (key: keyof typeof layouts): Appearance => ({
  menu: key === "ocean" ? "top" : key === "violet" ? "right" : "left",
  actions: key === "graphite" ? "start" : key === "ocean" ? "below" : "end",
  shape: key === "violet" ? "pill" : key === "graphite" ? "square" : "round",
  accent: layouts[key].color,
});
export const duties = {
  sell: "Registrar vendas",
  settle: "Receber vendas pendentes",
  void: "Estornar vendas",
  stockEdit: "Editar produtos",
  receive: "Receber mercadorias",
  move: "Ajustar estoque",
  variants: "Criar grades",
  financeEdit: "Alterar lançamentos financeiros",
  till: "Consultar caixa",
  cashIn: "Registrar entradas",
  cashOut: "Registrar saídas e pagar contas",
  reverseCash: "Estornar lançamentos de caixa",
  open: "Abrir caixa",
  close: "Fechar caixa",
  withdraw: "Sangria",
  deposit: "Suprimento",
  exports: "Exportar CSV",
  records: "Alterar demais cadastros e pedidos",
} as const;
export type AccessRole = {
  id: string;
  name: string;
  modules: string[];
  rights: string[];
  limit?: number;
};
export function nextSeatCode(people: Pick<Seat, "code" | "name">[]) {
  const occupied = new Set(
    people.flatMap((p) => [p.code, p.name.trim().normalize("NFKC")]),
  );
  let code = 2;
  while (occupied.has(String(code))) code++;
  return String(code);
}
export function reserveSeatCodes<
  T extends Pick<Seat, "code" | "name" | "roleId">,
>(people: T[]) {
  for (const person of people) {
    if (
      person.code === "1" ||
      (person.code === "0" && person.roleId !== "admin")
    )
      person.code = nextSeatCode(people);
  }
}
export type Seat = {
  email?: string;
  roleId?: string;
  limit?: number;
  id: string;
  name: string;
  code: string;
  role: string;
  active: boolean;
  modules: string[];
  rights: string[];
  layout?: keyof typeof layouts;
  appearance?: Appearance;
  employee?: string;
};
export type Register = {
  id: string;
  name: string;
  assigned: string;
  cashier?: string;
};
export const mainRegister: Register = {
  id: "main",
  name: "Caixa principal",
  assigned: "",
};
export type StaffLog = {
  id: string;
  at: number;
  by: string;
  code: string;
  operatorId: string;
  action: string;
  target: string;
  register?: string;
};
export type Session = {
  roles?: AccessRole[];
  ownerEmail?: string;
  seats?: Seat[];
  operator?: Seat;
  registers?: Register[];
  log?: StaffLog[];
  platformAdmin: boolean;
  representation: string;
  account: string;
  evidence?: import("./homologacao").Evidence;
  user: string;
  org: Company;
  companies: Company[];
  entries: Entry[];
  members: Member[];
  support?: SupportInfo;
  revision: number;
  hasAI: boolean;
};
export const emptyRecord = (
  kind: string,
  name: string,
  date = today(),
): Entry => ({
  id: uid(),
  kind,
  name,
  date,
  created: Date.now(),
  amount: 0,
  status: "Ativo",
  category: "",
});
export const formatMoney = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    v / 100,
  );
export const numeric = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const clock = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "medium",
});
export const timestamp = (ms: number) => clock.format(ms);

export const cashIns = [
  "Suprimento",
  "Reforço",
  "Aporte de dinheiro",
  "Outras entradas",
];
export const cashOuts = [
  "Sangria",
  "Despesas operacionais",
  "Pagamento de fornecedores",
  "Retirada do proprietário",
  "Adiantamento de funcionários",
  "Transporte e entregas",
  "Alimentação",
  "Manutenção",
  "Material de consumo",
  "Outras saídas",
];
export const isExpense = (e: Entry) =>
  e.direction === "Saída" &&
  cashOuts.includes(e.category) &&
  !["Sangria", "Retirada do proprietário"].includes(e.category);
export const tender = (e: Entry) => e.method || "Dinheiro";
export const signedAmount = (e: Entry) =>
  e.direction === "Saída"
    ? -e.amount
    : e.direction === "Entrada"
      ? e.amount
      : 0;
export function byMethod(items: Entry[], method: string) {
  return items
    .filter((e) => tender(e) === method)
    .reduce((v, e) => v + signedAmount(e), 0);
}
export const reversedIds = (events: Entry[]) =>
  new Set(events.flatMap((e) => (e.reversalOf ? [e.reversalOf] : [])));
export const entryState = (e: Entry, reversed: Set<string>) =>
  reversed.has(e.id)
    ? "Estornado"
    : e.reversalOf || e.category === "Estorno"
      ? "Estorno"
      : "Confirmado";
export function currentTill(rows: Entry[], registerId = "main") {
  const events = rows.filter(
    (e) => e.kind === "till" && (e.registerId || "main") === registerId,
  );
  const closed = new Set(
    events.filter((e) => e.category === "Fechamento").map((e) => e.shiftId),
  );
  const open = events.find(
    (e) => e.category === "Abertura" && !closed.has(e.id),
  );
  const items = open ? events.filter((e) => e.shiftId === open.id) : [];
  const balance = byMethod(items, "Dinheiro");
  return { events, open, items, balance };
}
export function today() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function shift(day: string, delta: number) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
export function dateLabel(value: string, short = false) {
  if (!value) return "—";
  return value
    .split("-")
    .slice(short ? 1 : 0)
    .reverse()
    .join("/");
}
export const inRange = (date: string, range: Range) =>
  date >= range.from && date <= range.to;
export type Range = { from: string; to: string };
export function period(days: number): Range {
  const to = today();
  return { from: days === 0 ? to.slice(0, 8) + "01" : shift(to, 1 - days), to };
}
export function lengthOf(r: Range) {
  return Math.round((Date.parse(r.to) - Date.parse(r.from)) / 86400000) + 1;
}
export function previous(r: Range) {
  return { from: shift(r.from, -lengthOf(r)), to: shift(r.from, -1) };
}
export function cash(rows: Entry[], range: Range) {
  const active = rows.filter(
    (e) => inRange(e.date, range) && e.status !== "Cancelado",
  );
  const sales = active.filter((e) => e.kind === "sales"),
    invoices = active.filter((e) => e.kind === "finance");
  const paid = invoices.filter((e) => e.status === "Pago");
  const income = total(paid.filter((e) => e.direction === "Entrada")),
    expense = total(paid.filter((e) => e.direction === "Saída"));
  return {
    income,
    expense,
    balance: income - expense,
    count: sales.length,
    sales: total(sales),
    pendingIn: total(
      invoices.filter(
        (e) => e.status === "Pendente" && e.direction === "Entrada",
      ),
    ),
    pendingOut: total(
      invoices.filter(
        (e) => e.status === "Pendente" && e.direction === "Saída",
      ),
    ),
  };
}
export const total = (rows: Entry[]) =>
  rows.reduce((sum, e) => sum + e.amount, 0);
export const statuses: Record<string, string[]> = {
  finance: ["Pendente", "Pago", "Cancelado"],
  delivery: [
    "A separar",
    "Em separação",
    "Em trânsito",
    "Entregue",
    "Cancelado",
  ],
  kitchen: ["Na fila", "Em preparo", "Pronto", "Retirado", "Cancelado"],
  calendar: ["Agendado", "Confirmado", "Concluído", "Cancelado"],
};
export const actions: Record<string, string> = {
  sales: "Nova venda",
  finance: "Novo lançamento",
  stock: "Novo produto",
  delivery: "Nova entrega",
  calendar: "Novo agendamento",
  kitchen: "Novo pedido",
  clients: "Novo cliente",
  suppliers: "Novo fornecedor",
  staff: "Novo profissional",
};
export const personKinds = ["clients", "suppliers", "staff"];
export const methods = [
  "Pix",
  "Cartão de crédito",
  "Cartão de débito",
  "Dinheiro",
  "Boleto",
  "Transferência",
  "Outros",
];
export const photoPath = (org: string, photo: string) =>
  photo.startsWith("/catalog/") ? photo : "/api?id=" + org + "&image=" + photo;
export function warnings(entries: Entry[], config: Config) {
  const now = today();
  return entries.flatMap((e) => {
    if (e.status === "Arquivado") return [];
    if (e.kind === "stock") {
      const notes = [];
      if ((e.quantity || 0) <= (e.min || 0))
        notes.push({
          e,
          info: "Estoque baixo · " + numeric(e.quantity || 0) + " " + e.unit,
        });
      if (
        config.enabled.includes("expiry") &&
        e.expiry &&
        e.expiry <= shift(now, 7)
      )
        notes.push({
          e,
          info:
            (e.expiry < now ? "Vencido em " : "Vence em ") +
            dateLabel(e.expiry),
        });
      return notes;
    }
    if (
      e.kind === "finance" &&
      e.status === "Pendente" &&
      e.due &&
      e.due <= shift(now, 3)
    )
      return [
        {
          e,
          info:
            (e.due < now ? "Em atraso · " : "Vencimento · ") + dateLabel(e.due),
        },
      ];
    if (
      e.kind === "calendar" &&
      e.date === now &&
      ["Agendado", "Confirmado"].includes(e.status)
    )
      return [{ e, info: "Hoje · " + e.time }];
    return [];
  });
}

export function cashStats(events: Entry[], all: Entry[] = events) {
  const reversed = reversedIds(all);
  const active = events.filter(
    (e) =>
      e.direction &&
      !["Abertura", "Estorno", "Fechamento"].includes(e.category) &&
      !e.reversalOf &&
      !reversed.has(e.id),
  );
  const income = active.filter((e) => e.direction === "Entrada"),
    expenses = active.filter((e) => e.direction === "Saída");
  const sum = (cat: string) => total(active.filter((e) => e.category === cat));
  const groups = new Map<string, number>();
  for (const e of expenses.filter(isExpense))
    groups.set(e.category, (groups.get(e.category) || 0) + e.amount);
  return {
    count: active.length,
    income: total(income),
    out: total(expenses),
    withdraw: sum("Sangria"),
    deposit: sum("Suprimento"),
    credit: sum("Recebimento de fiado"),
    largest: expenses.reduce((a, e) => Math.max(a, e.amount), 0),
    top: [...groups].sort((a, b) => b[1] - a[1])[0]?.[0] || "—",
    active,
  };
}
export function freeSlot(
  rows: Entry[],
  day: string,
  minute: number,
  length: number,
  employee: string,
  id?: string,
) {
  return (
    minute >= 0 &&
    length > 0 &&
    minute + length <= 1440 &&
    !rows.some((r) => {
      if (
        r.kind !== "calendar" ||
        r.id === id ||
        r.status === "Cancelado" ||
        r.date !== day ||
        (r.employee || "") !== employee ||
        !r.time
      )
        return false;
      const [h, m] = r.time.split(":").map(Number),
        start = h * 60 + m;
      return start < minute + length && start + (r.duration || 0) > minute;
    })
  );
}
