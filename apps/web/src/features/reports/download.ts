import { downloadCsv } from "./download-csv";
import { decimal } from "@lizzo/domain/reports/csv";
import type { Entry } from "@lizzo/contracts/records/entry";
import { timestamp, dateLabel } from "@lizzo/domain/format/dates";
import { numeric } from "@lizzo/domain/format/money";
import { stateOf } from "../../shared/ui/entry";

export function download(records: Entry[], name: string) {
  const rows = [
    [
      "Data",
      "Nome",
      "Categoria",
      "Situação",
      "Tipo",
      "Valor (R$)",
      "Quantidade",
      "Detalhes",
      "Registro (Brasília)",
      "Atualização",
      "Operador",
      "Caixa",
      "Responsável pelo caixa",
      "Última alteração por",
      "Pagamento",
      "Documento",
      "Turno",
      "Esperado (R$)",
      "Diferença (R$)",
      "SKU",
      "GTIN",
      "Variação",
      "Unidade",
      "Itens",
      "Módulo",
      "Valor bruto (R$)",
      "Desconto (R$)",
      "Motivo do desconto",
    ],
    ...records.map((r) => [
      dateLabel(r.date),
      r.name,
      r.category,
      stateOf(r),
      r.direction || r.kind,
      decimal(r.amount),
      String(r.quantity ?? ""),
      r.notes || Object.values(r.custom || {}).join(" | "),
      timestamp(r.created),
      r.updatedAt ? timestamp(r.updatedAt) : "",
      r.operator || "",
      r.registerName || "",
      r.cashier || "",
      r.updatedBy || "",
      r.method || "",
      r.documentNo || "",
      r.shiftId || "",
      r.expected === undefined ? "" : decimal(r.expected),
      r.expected === undefined ? "" : decimal(r.amount - r.expected),
      r.sku || "",
      r.gtin || "",
      r.variant || "",
      r.unit || "",
      r.lines?.map((l) => numeric(l.quantity) + " × " + l.name).join(" | ") ||
        "",
      r.kind,
      r.kind === "sales" ? decimal(r.amount + (r.discount?.amount ?? 0)) : "",
      r.discount ? decimal(r.discount.amount) : "",
      r.discount?.label ?? "",
    ]),
  ];
  downloadCsv(rows, name);
}
