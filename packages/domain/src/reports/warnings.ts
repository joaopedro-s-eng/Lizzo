import type { Config } from "@lizzo/contracts/companies/config";
import type { Entry } from "@lizzo/contracts/records/entry";
import { numeric } from "../format/money";
import { today, shift, dateLabel } from "../format/dates";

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
