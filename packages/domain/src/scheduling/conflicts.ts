import type { Entry } from "@lizzo/contracts/records/entry";
import { requireThat } from "../errors";

export function overlap(rows: Entry[], item: Entry) {
  if (item.status === "Cancelado") return;
  const minutes = (value: string) =>
    Number(value.slice(0, 2)) * 60 + Number(value.slice(-2));
  const start = minutes(item.time!),
    end = start + item.duration!;
  requireThat(end <= 1440, "O horário deve terminar no mesmo dia.");
  requireThat(
    !rows.some(
      (r) =>
        r.id !== item.id &&
        r.kind === "calendar" &&
        r.date === item.date &&
        r.employee === item.employee &&
        r.status !== "Cancelado" &&
        minutes(r.time!) < end &&
        minutes(r.time!) + r.duration! > start,
    ),
    "Este horário já está reservado.",
    409,
  );
}
