import type { ReactNode } from "react";
import type { Config } from "@lizzo/contracts/companies/config";
import type { Entry } from "@lizzo/contracts/records/entry";
import { dateLabel, timestamp } from "@lizzo/domain/format/dates";
import { formatMoney, numeric } from "@lizzo/domain/format/money";
import { personKinds } from "@lizzo/contracts/records/options";

type Column = {
  label: string;
  render: (e: Entry) => ReactNode;
  className?: string;
};

// A tabela e os cartões usam as mesmas colunas, inclusive nos módulos da loja.
export function recordColumns(
  kind: string,
  config: Config,
  nameOf: (id?: string) => string | undefined,
): Column[] {
  const date: Column = { label: "Data", render: (e) => dateLabel(e.date) };
  const created: Column = {
    label: "Data e hora",
    render: (e) => timestamp(e.created),
  };
  const category: Column = {
    label: "Categoria",
    render: (e) => e.category || "—",
  };
  const customer: Column = {
    label: "Cliente",
    render: (e) => nameOf(e.customer) || e.buyer || "—",
  };
  const quantity = (e: Entry) =>
    numeric(e.quantity ?? 0) + " " + (e.unit ?? "");
  if (kind === "stock") {
    const columns: Column[] = [
      category,
      { label: "Em estoque", render: quantity },
      { label: "Preço", render: (e) => formatMoney(e.amount) },
    ];
    if (config.enabled.includes("expiry"))
      columns.push({
        label: "Validade",
        render: (e) => dateLabel(e.expiry ?? ""),
      });
    return columns;
  }
  if (kind === "moves")
    return [
      { label: "Tipo", render: (e) => e.direction },
      { label: "Quantidade", render: quantity },
      created,
      { label: "Motivo", render: category.render },
    ];
  if (personKinds.includes(kind))
    return [
      { label: "Telefone", render: (e) => e.phone || "—" },
      { label: "E-mail", render: (e) => e.email || "—" },
      { ...category, label: kind === "staff" ? "Função" : "Categoria" },
    ];
  const custom = config.custom.find((m) => m.key === kind);
  if (custom)
    return [
      ...custom.fields.slice(0, 3).map((f) => ({
        label: f.label,
        render: (e: Entry) => e.custom?.[f.key] || "—",
      })),
      date,
    ];
  if (kind === "calendar")
    return [
      {
        label: "Profissional",
        render: (e) => nameOf(e.employee) || "—",
        className: "clip",
      },
      customer,
      {
        label: "Data",
        render: (e) => dateLabel(e.date) + " " + (e.time ?? ""),
      },
    ];
  if (kind === "delivery")
    return [
      { label: "Destino", render: (e) => e.address || "—", className: "clip" },
      { label: "Responsável", render: (e) => e.driver || "—" },
      created,
    ];
  if (kind === "kitchen")
    return [
      { label: "Itens", render: (e) => e.notes || "—", className: "clip" },
      customer,
      created,
    ];
  const finance = kind === "finance";
  return [
    finance ? category : customer,
    finance
      ? {
          label: "Vencimento",
          render: (e) => (
            <>
              {dateLabel(e.due || e.date)}
              <small className="pos-sub">
                Registro · {timestamp(e.created)}
              </small>
            </>
          ),
        }
      : created,
    { label: "Pagamento", render: (e) => e.method || "—" },
    {
      label: "Valor",
      className: "record-value",
      render: (e) => (
        <span
          className={
            finance
              ? e.direction === "Saída"
                ? "negative"
                : "positive"
              : undefined
          }
        >
          {e.direction === "Saída" ? "− " : ""}
          {formatMoney(e.amount)}
        </span>
      ),
    },
  ];
}
