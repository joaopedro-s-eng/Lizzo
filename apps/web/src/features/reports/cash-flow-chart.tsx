"use client";

import { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { lengthOf } from "@lizzo/domain/format/dates";
import { formatMoney } from "@lizzo/domain/format/money";
import { useUI } from "../../shared/context/workspace";
import { NoData } from "../../shared/ui/fields";
import { compact } from "./chart-options";
import { periods } from "./metric";

export function Flow({ finance }: { finance: boolean }) {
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
