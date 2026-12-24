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
export const presets: Record<string, string[]> = {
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
        settings: "Personalização",
        admin: "Modelos internos",
        access: "Acessos",
        moves: "Movimentações de estoque",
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
export const canConfigure = (org: Company) =>
  org.founder || org.manager || !!org.supportUntil;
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
export type Session = {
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
