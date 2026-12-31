"use client";

import { ResponsiveContainer, AreaChart, Area, YAxis } from "recharts";
import { Wallet, TrendingUp, TrendingDown } from "lucide-react";
import type { Entry } from "@lizzo/contracts/records/entry";
import { type Range, shift, dateLabel } from "@lizzo/domain/format/dates";
import { cash } from "@lizzo/domain/finance/summary";
import { formatMoney, numeric } from "@lizzo/domain/format/money";
import { useUI } from "../../shared/context/workspace";
import { trendColor } from "./chart-options";

export type Stat = {
  name: string;
  value: number;
  prev: number;
  monetary: boolean;
  icon: typeof Wallet;
  points: number[];
  kind: string;
  inverse?: boolean;
};

export function periods(rows: Entry[], r: Range, step: number) {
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

export function Metric({ stat, i }: { stat: Stat; i: number }) {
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
