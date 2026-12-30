"use client";
import { useState, type ReactNode } from "react";
import { MovementReport } from "./movement-report";
import { downloadCsv, decimal } from "@/lib/csv";
import { StoreHome } from "./pos";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Plus,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  ShoppingCart,
  TrendingUp,
  TrendingDown,
  ChevronRight,
  Download,
  Layers3,
} from "lucide-react";
import {
  type Entry,
  type Range,
  timestamp,
  hasFeature,
  lineTotal,
  cash,
  shift,
  inRange,
  previous,
  lengthOf,
  formatMoney,
  numeric,
  dateLabel,
  canConfigure,
  operational,
  label,
} from "@/lib/business";
import {
  useUI,
  EntryIcon,
  Badge,
  PeriodPicker,
  stateOf,
  NoData,
  SymbolIcon,
} from "./ui";

const palette = [
  "var(--brand)",
  "#7197eb",
  "#f6b354",
  "#9a80d9",
  "#6ec8c6",
  "#738698",
];
const trendColor = ["var(--brand)", "#ef895d", "#618be9", "#a080dd"];
const compact = (x: number) =>
  x >= 100000
    ? (x / 100000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "k"
    : numeric(x / 100);
type Stat = {
  name: string;
  value: number;
  prev: number;
  monetary: boolean;
  icon: typeof Wallet;
  points: number[];
  kind: string;
  inverse?: boolean;
};
function periods(rows: Entry[], r: Range, step: number) {
  const data = [];
  for (let day = r.from; day <= r.to; day = shift(day, step)) {
    const end = shift(day, step - 1) > r.to ? r.to : shift(day, step - 1);
    const stats = cash(rows, { from: day, to: end });
    data.push({
      ...stats,
      day: dateLabel(day, true),
      span:
        step === 1
          ? dateLabel(day)
          : dateLabel(day, true) + " – " + dateLabel(end, true),
    });
  }
  return data;
}
function Metric({ stat, i }: { stat: Stat; i: number }) {
  const { go } = useUI();
  const { value, prev, monetary, points, icon: Icon, name, kind } = stat;
  const diff = prev ? ((value - prev) / Math.abs(prev)) * 100 : 0;
  const good = stat.inverse ? diff <= 0 : diff >= 0;
  const ink = trendColor[i];
  return (
    <button
      className="card metric"
      onClick={() => go(kind)}
      style={{ "--ink": ink } as React.CSSProperties}
    >
      <span className="flex">
        <span className="metric-icon">
          <Icon />
        </span>
        <span>{name}</span>
      </span>
      <strong>{monetary ? formatMoney(value) : numeric(value)}</strong>
      <div className="metric-foot">
        <span className={"delta " + (good ? "positive" : "negative")}>
          {diff >= 0 ? <TrendingUp /> : <TrendingDown />}
          {prev
            ? Math.abs(diff).toLocaleString("pt-BR", {
                maximumFractionDigits: 1,
                minimumFractionDigits: 1,
              }) + "%"
            : value
              ? "Novo"
              : "0%"}
        </span>
        <small>vs. anterior</small>
      </div>
      <span className="spark" aria-hidden="true">
        <ResponsiveContainer
          initialDimension={{ width: 62, height: 36 }}
          width="100%"
          height="100%"
        >
          <AreaChart
            data={points.map((v) => ({ v }))}
            margin={{ top: 4, right: 1, left: 1, bottom: 0 }}
          >
            <defs>
              <linearGradient id={"trend" + i} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={ink} stopOpacity={0.22} />
                <stop offset="100%" stopColor={ink} stopOpacity={0} />
              </linearGradient>
            </defs>
            <YAxis hide domain={["dataMin", "dataMax"]} />
            <Area
              dataKey="v"
              type="monotone"
              stroke={ink}
              strokeWidth={2}
              fill={"url(#trend" + i + ")"}
              dot={false}
              isAnimationActive={false}
              baseValue="dataMin"
            />
          </AreaChart>
        </ResponsiveContainer>
      </span>
    </button>
  );
}
function Flow({ finance }: { finance: boolean }) {
  const { range, s } = useUI();
  const [scale, set] = useState("auto");
  const span = lengthOf(range);
  const step =
    scale === "week"
      ? 7
      : scale === "day"
        ? 1
        : Math.max(1, Math.ceil(span / 32));
  const data = periods(s.entries, range, step);
  const ticks = data
    .filter((_, k) => k % Math.ceil(data.length / 7) === 0)
    .map((d) => d.day);
  if (
    data.length > 6 &&
    data.at(-1)?.day !== ticks.at(-1) &&
    data.length % Math.ceil(data.length / 7) !== 2
  )
    ticks.push(data.at(-1)!.day);
  const has = data.some((t) => (finance ? t.income || t.expense : t.sales));
  const series = finance
    ? [
        ["income", "Entradas", "var(--brand)"],
        ["expense", "Saídas", "#f49464"],
      ]
    : [["sales", "Vendas", "var(--brand)"]];
  return (
    <section className="card flow">
      <div className="flex between">
        <h2>{finance ? "Fluxo de caixa" : "Evolução das vendas"}</h2>
        <select
          aria-label="Agrupar gráfico"
          value={scale}
          onChange={(e) => set(e.target.value)}
        >
          <option value="auto">{span > 32 ? "Automático" : "Diário"}</option>
          {span > 32 && <option value="day">Diário</option>}
          <option value="week">Semanal</option>
        </select>
      </div>
      <div className="legend flex">
        {series.map(([key, n, color]) => (
          <span key={key}>
            <i style={{ background: color }} />
            {n}
          </span>
        ))}
      </div>
      <div className="graph">
        {!has ? (
          <NoData title="Sem movimentações no período" />
        ) : (
          <ResponsiveContainer
            initialDimension={{ width: 500, height: 240 }}
            width="100%"
            height="100%"
          >
            <AreaChart
              data={data}
              margin={{ top: 10, right: 18, bottom: 5, left: 0 }}
            >
              <defs>
                {series.map(([key, , color]) => (
                  <linearGradient
                    key={key}
                    id={key + "fill"}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor={color} stopOpacity={0.18} />
                    <stop offset="100%" stopColor={color} stopOpacity={0.005} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid
                stroke="var(--line)"
                strokeDasharray="4 4"
                vertical={false}
              />
              <XAxis
                dataKey="day"
                ticks={ticks}
                axisLine={false}
                tickLine={false}
                minTickGap={12}
                tickMargin={11}
                tick={{ fontSize: 12, fill: "var(--muted)" }}
              />
              <YAxis
                width={65}
                tickCount={5}
                axisLine={false}
                tickLine={false}
                tickMargin={10}
                tick={{ fontSize: 12, fill: "var(--muted)" }}
                tickFormatter={(v) => "R$ " + compact(v)}
              />
              <Tooltip
                labelFormatter={(_, items) =>
                  String(items?.[0]?.payload?.span || "")
                }
                formatter={(v) => formatMoney(Number(v))}
                contentStyle={{
                  borderRadius: 12,
                  borderColor: "var(--line)",
                  backgroundColor: "var(--surface)",
                  color: "var(--ink)",
                  fontSize: 13,
                }}
              />
              {series.map(([key, n, color]) => (
                <Area
                  key={key}
                  type="monotone"
                  dataKey={key}
                  name={n}
                  stroke={color}
                  fill={"url(#" + key + "fill)"}
                  strokeWidth={2.6}
                  dot={data.length === 1}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
function Breakdown({ sales }: { sales: boolean }) {
  const { s, range } = useUI();
  const [hover, setHover] = useState(-1);
  const map = new Map<string, number>();
  const increment = (category: string, value: number) =>
    map.set(category, (map.get(category) || 0) + value);
  for (const e of s.entries) {
    if (!inRange(e.date, range) || e.status === "Cancelado") continue;
    if (sales && e.kind === "sales")
      for (const row of e.lines || [])
        increment(row.category || "Outros", lineTotal(row.quantity, row.price));
    if (
      !sales &&
      e.kind === "finance" &&
      e.direction === "Saída" &&
      e.status === "Pago"
    )
      increment(e.category || "Outros", e.amount);
  }
  const all = [...map].sort((a, b) => b[1] - a[1]);
  const groups =
    all.length > 5
      ? [
          ...all.slice(0, 4),
          ["Demais", all.slice(4).reduce((sum, v) => sum + v[1], 0)] as [
            string,
            number,
          ],
        ]
      : all;
  const data = groups.map(([name, value]) => ({ name, value }));
  const sum = data.reduce((acc, v) => acc + v.value, 0);
  return (
    <section className="card breakdown">
      <h2>{sales ? "Vendas" : "Despesas"} por categoria</h2>
      {sum ? (
        <div className="donut-contents">
          <div className="ring" onMouseLeave={() => setHover(-1)}>
            <ResponsiveContainer
              initialDimension={{ width: 179, height: 179 }}
              width="100%"
              height="100%"
            >
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  innerRadius="73%"
                  outerRadius="100%"
                  paddingAngle={2}
                  startAngle={90}
                  endAngle={-270}
                  cornerRadius={4}
                  stroke="none"
                  isAnimationActive={false}
                  onMouseEnter={(_, i) => setHover(i)}
                >
                  {data.map((e, i) => (
                    <Cell
                      key={e.name}
                      fill={palette[i]}
                      opacity={hover < 0 || hover === i ? 1 : 0.5}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="ring-center">
              <small>{data[hover]?.name || "Total"}</small>
              <strong>{formatMoney(data[hover]?.value ?? sum)}</strong>
            </div>
          </div>
          <div className="slices">
            {data.map((e, i) => (
              <div
                className="flex between"
                key={e.name}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(-1)}
              >
                <span>
                  <i style={{ background: palette[i] }} />
                  {e.name}
                </span>
                <b>
                  {((100 * e.value) / sum).toLocaleString("pt-BR", {
                    maximumFractionDigits: 1,
                  })}
                  %
                </b>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <NoData title="Sem valores no período" />
      )}
    </section>
  );
}
export function download(records: Entry[], name: string) {
  const rows = [
    [
      "Data",
      "Nome",
      "Categoria",
      "Situação",
      "Tipo",
      "Valor (R$)",
      "Quantidade",
      "Detalhes",
      "Registro (Brasília)",
      "Atualização",
      "Operador",
      "Caixa",
      "Responsável pelo caixa",
      "Última alteração por",
      "Pagamento",
      "Documento",
      "Turno",
      "Esperado (R$)",
      "Diferença (R$)",
      "SKU",
      "GTIN",
      "Variação",
      "Unidade",
      "Itens",
      "Módulo",
      "Valor bruto (R$)",
      "Desconto (R$)",
      "Motivo do desconto",
    ],
    ...records.map((r) => [
      dateLabel(r.date),
      r.name,
      r.category,
      stateOf(r),
      r.direction || r.kind,
      decimal(r.amount),
      String(r.quantity ?? ""),
      r.notes || Object.values(r.custom || {}).join(" | "),
      timestamp(r.created),
      r.updatedAt ? timestamp(r.updatedAt) : "",
      r.operator || "",
      r.registerName || "",
      r.cashier || "",
      r.updatedBy || "",
      r.method || "",
      r.documentNo || "",
      r.shiftId || "",
      r.expected === undefined ? "" : decimal(r.expected),
      r.expected === undefined ? "" : decimal(r.amount - r.expected),
      r.sku || "",
      r.gtin || "",
      r.variant || "",
      r.unit || "",
      r.lines?.map((l) => numeric(l.quantity) + " × " + l.name).join(" | ") ||
        "",
      r.kind,
      r.kind === "sales" ? decimal(r.amount + (r.discount?.amount ?? 0)) : "",
      r.discount ? decimal(r.discount.amount) : "",
      r.discount?.label ?? "",
    ]),
  ];
  downloadCsv(rows, name);
}
function Recent({ items, kind }: { items: Entry[]; kind: string }) {
  const { show, go, s } = useUI();
  const monetary = ["finance", "sales"].includes(kind);
  return (
    <section className="card recent">
      <div className="flex between section-pad">
        <h2>
          {kind === "finance"
            ? "Últimas movimentações"
            : label(s.org.config, kind) + " recentes"}
        </h2>
        <button className="text-link" onClick={() => go(kind)}>
          Ver tudo <ChevronRight />
        </button>
      </div>
      {items.length ? (
        <div className="table-wrap">
          <table className="record-table">
            <thead>
              <tr>
                <th>Descrição</th>
                <th>Categoria</th>
                <th>Data</th>
                <th>Status</th>
                {monetary && <th className="right">Valor</th>}
              </tr>
            </thead>
            <tbody>
              {items.slice(0, 6).map((row) => (
                <tr
                  key={row.id}
                  onClick={() => show({ type: "detail", item: row })}
                >
                  <td>
                    <button className="record-title">
                      <EntryIcon e={row} />
                      {row.name}
                    </button>
                  </td>
                  <td data-field="Categoria">{row.category || "—"}</td>
                  <td data-field="Data">
                    {monetary ? timestamp(row.created) : dateLabel(row.date)}
                  </td>
                  <td className="record-status">
                    <Badge status={stateOf(row)} />
                  </td>
                  {monetary && (
                    <td
                      className={
                        "right amount record-value " +
                        (row.direction === "Saída" ? "negative" : "positive")
                      }
                    >
                      {row.direction === "Saída" ? "− " : "+ "}
                      {formatMoney(row.amount)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <NoData text="Os próximos registros aparecerão aqui." />
      )}
    </section>
  );
}
function Highlights() {
  const { s, go, show } = useUI();
  const low = s.entries
    .filter(
      (e) =>
        e.kind === "stock" && e.status !== "Arquivado" && e.quantity! <= e.min!,
    )
    .sort((a, b) => a.quantity! - b.quantity!);
  return (
    <section className="card low">
      <div className="flex between">
        <h2>Estoque baixo</h2>
        <button className="text-link" onClick={() => go("stock")}>
          Ver tudo <ChevronRight />
        </button>
      </div>
      {low.length ? (
        low.slice(0, 5).map((e) => (
          <button
            key={e.id}
            className="warn-item flex"
            onClick={() => show({ type: "detail", item: e })}
          >
            <EntryIcon e={e} />
            <span>
              <b>{e.name}</b>
              <small>
                Mínimo de {e.min} {e.unit}
              </small>
            </span>
            <strong>
              {e.quantity} {e.unit}
            </strong>
          </button>
        ))
      ) : (
        <NoData title="Estoque em dia" />
      )}
    </section>
  );
}
function DashboardHeader({
  report,
  children,
}: {
  report: boolean;
  children?: ReactNode;
}) {
  const { s } = useUI();
  const c = s.org.config;
  return (
    <div className="page-title">
      <div>
        <h1>{label(c, report ? "reports" : "home")}</h1>
        <p>
          {report
            ? "Resultados e registros do período."
            : c.name + " · " + c.sector}
        </p>
      </div>
      <div className="flex toolbar">
        <PeriodPicker />
        {children}
      </div>
    </div>
  );
}

export default function Dashboard({ report = false }: { report?: boolean }) {
  const [ledger, showLedger] = useState(false);
  const { range } = useUI();
  const tabs = report && (
    <div className="tab-buttons">
      <button
        className={!ledger ? "selected" : ""}
        aria-pressed={!ledger}
        onClick={() => showLedger(false)}
      >
        Visão geral
      </button>
      <button
        className={ledger ? "selected" : ""}
        aria-pressed={ledger}
        onClick={() => showLedger(true)}
      >
        Movimentação da empresa
      </button>
    </div>
  );
  if (report && ledger)
    return (
      <>
        <DashboardHeader report />
        {tabs}
        <MovementReport key={range.from + range.to} />
      </>
    );
  return <Overview report={report} tabs={tabs} />;
}

function Overview({ report, tabs }: { report: boolean; tabs: ReactNode }) {
  const { s, go, show, range } = useUI();
  const c = s.org.config,
    enabled = c.enabled;
  const finance = enabled.includes("finance"),
    sales = enabled.includes("sales"),
    stock = enabled.includes("stock");
  const rows = s.entries,
    now = cash(rows, range),
    prevRange = previous(range),
    prev = cash(rows, prevRange);
  const points = periods(
    rows,
    range,
    Math.max(1, Math.ceil(lengthOf(range) / 16)),
  );
  const stats: Stat[] = [];
  if (finance)
    stats.push(
      {
        name: "Entradas",
        kind: "finance",
        icon: ArrowDownLeft,
        value: now.income,
        prev: prev.income,
        monetary: true,
        points: points.map((p) => p.income),
      },
      {
        name: "Saídas",
        kind: "finance",
        icon: ArrowUpRight,
        value: now.expense,
        prev: prev.expense,
        monetary: true,
        inverse: true,
        points: points.map((p) => p.expense),
      },
      {
        name: "Saldo do período",
        kind: "finance",
        icon: Wallet,
        value: now.balance,
        prev: prev.balance,
        monetary: true,
        points: points.map((p) => p.balance),
      },
    );
  if (sales && !finance)
    stats.push({
      name: "Faturamento",
      kind: "sales",
      icon: Wallet,
      value: now.sales,
      prev: prev.sales,
      monetary: true,
      points: points.map((p) => p.sales),
    });
  if (sales)
    stats.push({
      name: "Total de vendas",
      kind: "sales",
      icon: ShoppingCart,
      value: now.count,
      prev: prev.count,
      monetary: false,
      points: points.map((p) => p.count),
    });
  const mods = operational(c);
  const filter = rows.filter((e) => inRange(e.date, range));
  const [topic, setTopic] = useState("geral");
  const [detail, setDetail] = useState("");
  const [register, setRegister] = useState("");
  const topics: [string, string, Entry[]][] = [
    ["geral", "Geral · todos os registros", filter],
  ];
  if (sales)
    topics.push([
      "sales",
      "Vendas por pagamento",
      filter.filter((e) => e.kind === "sales"),
    ]);
  if (finance)
    topics.push(
      [
        "finance",
        "Financeiro por situação",
        filter.filter((e) => e.kind === "finance"),
      ],
      [
        "till",
        "Movimentações de caixa",
        filter.filter((e) => e.kind === "till"),
      ],
      [
        "close",
        "Fechamentos e diferenças",
        filter.filter((e) => e.kind === "till" && e.category === "Fechamento"),
      ],
    );
  if (stock)
    topics.push(
      [
        "documents",
        "Entradas por documento",
        filter.filter(
          (e) =>
            e.kind === "moves" && e.documentNo && e.direction === "Entrada",
        ),
      ],
      [
        "moves",
        "Estoque por movimentação",
        filter.filter((e) => e.kind === "moves"),
      ],
      [
        "stock",
        "Inventário atual · sem filtro de datas",
        rows.filter((e) => e.kind === "stock" && e.status !== "Arquivado"),
      ],
    );
  for (const k of mods.filter(
    (k) => !["sales", "finance", "stock"].includes(k),
  ))
    topics.push([k, label(c, k), filter.filter((e) => e.kind === k)]);
  const [selected, , source] = topics.find(([k]) => k === topic) ?? topics[0];
  const group = (e: Entry) =>
    selected === "sales"
      ? e.method
      : selected === "finance"
        ? stateOf(e)
        : selected === "documents"
          ? e.documentNo
          : selected === "moves"
            ? e.direction
            : selected === "till"
              ? e.category
              : selected === "stock"
                ? e.category
                : undefined;
  const groups = Array.from(new Set(source.map(group).filter(Boolean)));
  const byRegister = ["sales", "till", "close"].includes(selected);
  const output = source.filter(
    (e) =>
      (!detail || group(e) === detail) &&
      (!byRegister || !register || (e.registerId || "main") === register),
  );
  const main = finance ? "finance" : sales ? "sales" : mods[0];

  return (
    <>
      <DashboardHeader report={report}>
        {report
          ? hasFeature(c, "exports") && (
              <button
                className="primary"
                disabled={!output.length}
                onClick={() =>
                  download(
                    output,
                    "relatorio-" +
                      selected +
                      (selected === "stock"
                        ? ""
                        : "-" + range.from + "-" + range.to),
                  )
                }
              >
                <Download />
                Exportar CSV
              </button>
            )
          : !!mods.length && (
              <button className="primary" onClick={() => show({ type: "new" })}>
                <Plus />
                Novo registro
              </button>
            )}
      </DashboardHeader>
      {tabs}
      {!report && hasFeature(c, "shortcuts") && <StoreHome />}
      {report && hasFeature(c, "exports") && (
        <section className="card pos-panel pos-stack">
          <h2>Escolha o que exportar</h2>
          <div className="pos-pair">
            <label>
              Relatório
              <select
                value={selected}
                onChange={(e) => {
                  setTopic(e.target.value);
                  setDetail("");
                  setRegister("");
                }}
              >
                {topics.map(([k, name]) => (
                  <option key={k} value={k}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Detalhamento
              <select
                disabled={!groups.length && !detail}
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
              >
                <option value="">Todos</option>
                {groups.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
          {byRegister && !!s.registers?.length && (
            <label>
              Caixa
              <select
                value={register}
                onChange={(e) => setRegister(e.target.value)}
              >
                <option value="">Todos os caixas</option>
                {s.registers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <small>
            {output.length} registros para exportação. Os gráficos abaixo
            mostram a visão geral do período.
          </small>
        </section>
      )}
      {stats.length > 0 && (
        <div className="metrics">
          {stats.map((stat, i) => (
            <Metric key={stat.name} stat={stat} i={i} />
          ))}
        </div>
      )}
      {(finance || sales) && (
        <div className="dash-grid">
          <Flow finance={finance} />
          <Breakdown sales={sales} />
        </div>
      )}
      {!finance && !sales && !!mods.length && (
        <div className="module-grid">
          {mods.map((k) => (
            <button className="card mini-card" key={k} onClick={() => go(k)}>
              <SymbolIcon k={k} />
              <span>
                {label(c, k)}
                <small>
                  {filter.filter((e) => e.kind === k).length} registros no
                  período
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
      {report && finance && (
        <div className="card report-totals">
          <h2>Contas pendentes no período</h2>
          <div className="flex wrap">
            <p>
              A receber <b>{formatMoney(now.pendingIn)}</b>
            </p>
            <p>
              A pagar <b>{formatMoney(now.pendingOut)}</b>
            </p>
          </div>
        </div>
      )}
      {main ? (
        <div className={stock && main !== "stock" ? "dash-grid" : ""}>
          <Recent kind={main} items={filter.filter((e) => e.kind === main)} />
          {stock && main !== "stock" && <Highlights />}
        </div>
      ) : (
        <section className="card start-card">
          <Layers3 />
          <h2>Nenhum módulo operacional ativo</h2>
          {canConfigure(s.org) ? (
            <button className="primary" onClick={() => go("settings")}>
              Escolher módulos
            </button>
          ) : (
            <p>Peça acesso ao responsável pela empresa.</p>
          )}
        </section>
      )}
    </>
  );
}
