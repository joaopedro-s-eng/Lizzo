import { numeric } from "@lizzo/domain/format/money";

export const palette = [
  "var(--brand)",
  "#7197eb",
  "#f6b354",
  "#9a80d9",
  "#6ec8c6",
  "#738698",
];

export const trendColor = ["var(--brand)", "#ef895d", "#618be9", "#a080dd"];

export const compact = (x: number) =>
  x >= 100000
    ? (x / 100000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "k"
    : numeric(x / 100);
