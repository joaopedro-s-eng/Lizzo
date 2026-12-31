"use client";

import { useState } from "react";
import { ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { lineTotal } from "@lizzo/domain/sales/pricing";
import { inRange } from "@lizzo/domain/format/dates";
import { formatMoney } from "@lizzo/domain/format/money";
import { useUI } from "../../shared/context/workspace";
import { NoData } from "../../shared/ui/fields";
import { palette } from "./chart-options";

export function Breakdown({ sales }: { sales: boolean }) {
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
