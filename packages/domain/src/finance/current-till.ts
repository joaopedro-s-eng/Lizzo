import type { Entry } from "@lizzo/contracts/records/entry";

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
  const balance = items.reduce(
    (v, e) => v + (e.direction === "Saída" ? -e.amount : e.amount),
    0,
  );
  return { events, open, items, balance };
}
