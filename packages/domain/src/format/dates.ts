const clock = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "medium",
});

export const timestamp = (ms: number) => clock.format(ms);

const localDay = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const dateInBrazil = (at: number) => localDay.format(at);

export const today = () => dateInBrazil(Date.now());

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
