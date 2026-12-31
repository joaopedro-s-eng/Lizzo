"use client";

import { useState, type ReactNode } from "react";
import { MovementReport } from "./movement-report";
import { StoreHome } from "../workspace/store-home";
import {
  Plus,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  ShoppingCart,
  ChevronRight,
  Download,
  Layers3,
} from "lucide-react";
import type { Entry } from "@lizzo/contracts/records/entry";
import {
  hasFeature,
  operational,
  label,
} from "@lizzo/domain/companies/modules";
import { cash } from "@lizzo/domain/finance/summary";
import { inRange, previous, lengthOf } from "@lizzo/domain/format/dates";
import { formatMoney } from "@lizzo/domain/format/money";
import { canConfigure } from "@lizzo/domain/companies/permissions";
import { useUI } from "../../shared/context/workspace";
import { stateOf } from "../../shared/ui/entry";
import { SymbolIcon } from "../../shared/ui/icons";
import { type Stat, periods, Metric } from "./metric";
import { Flow } from "./cash-flow-chart";
import { Breakdown } from "./breakdown";
import { download } from "./download";
import { Recent, Highlights, DashboardHeader } from "./highlights";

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
