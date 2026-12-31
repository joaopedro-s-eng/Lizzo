import type { Entry } from "@lizzo/contracts/records/entry";

export const outstanding = (sale: Entry) =>
  sale.status === "Pendente" ? (sale.remaining ?? sale.amount) : 0;
