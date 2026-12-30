import {
  type Entry,
  type Config,
  formatMoney,
  timestamp,
  numeric,
  lineTotal,
  methods,
} from "./business";
const width = 42;
const rule = "-".repeat(width);
function wrap(text: string) {
  const out: string[] = [];
  let value = text.replace(/\s+/g, " ").trim();
  while (value.length > width) {
    const next = value.lastIndexOf(" ", width);
    const n = next > width / 2 ? next : width;
    out.push(value.slice(0, n));
    value = value.slice(n).trim();
  }
  return [...out, value];
}
const center = (s: string) =>
  wrap(s)
    .map((t) => " ".repeat(Math.floor((width - t.length) / 2)) + t)
    .join("\n");
const pair = (left: string, money: number) => {
  const right = formatMoney(money).replace(/\s/g, " ");
  return left.length + right.length >= width
    ? left + "\n" + right.padStart(width)
    : left.padEnd(width - right.length) + right;
};
function header(c: Config) {
  const info = c.receiptInfo;
  return [
    center(c.name),
    info?.taxId && center("CNPJ " + info.taxId),
    info?.stateId && center("IE " + info.stateId),
    info?.address && center(info.address),
    rule,
  ];
}
const join = (rows: (string | undefined | false)[]) =>
  rows.filter(Boolean).join("\n");
export function saleTicket(c: Config, sale: Entry, mask = "") {
  if (
    sale.kind !== "sales" ||
    sale.status !== "Pago" ||
    (sale.remaining ?? 0) > 0
  )
    return "";
  const collections = sale.collections ?? [];
  const sum = collections.reduce((v, x) => v + x.amount, 0);
  if (collections.length && sum !== sale.amount) return "";
  return join([
    ...header(c),
    center("COMPROVANTE NÃO FISCAL"),
    center(sale.name),
    collections.some((p) => p.simulated) &&
      center("TESTE · SEM VALOR BANCÁRIO"),
    center("Operador(a) " + (sale.operator || "Não informado")),
    center("Vendedor(a) " + (sale.seller || sale.operator || "Não informado")),
    center("Cliente " + (sale.buyer || "Consumidor final")),
    mask && center("CPF " + mask),
    sale.registerName && center(sale.registerName),
    center(timestamp(sale.created)),
    rule,
    ...(sale.lines ?? []).flatMap((l) => [
      ...wrap(l.name),
      pair(
        numeric(l.quantity) +
          " " +
          (l.unit ?? "") +
          " × " +
          formatMoney(l.price),
        lineTotal(l.quantity, l.price),
      ),
    ]),
    rule,
    ...(sale.discount
      ? [
          pair("SUBTOTAL", sale.amount + sale.discount.amount),
          ...wrap(sale.discount.label),
          pair("DESCONTO", -sale.discount.amount),
        ]
      : []),
    pair("TOTAL DA VENDA", sale.amount),
    rule,
    ...(collections.length
      ? collections.flatMap((p) => [
          pair(p.method, p.amount),
          p.cashReceived !== undefined ? pair("Recebido", p.cashReceived) : "",
          p.cashReceived !== undefined
            ? pair("Troco", p.cashReceived - p.amount)
            : "",
        ])
      : [pair(sale.method || "Pago", sale.amount)]),
    rule,
    center("PAGAMENTO CONCLUÍDO"),
    center("Sistema Lizzo"),
    center(timestamp(collections.at(-1)?.at ?? sale.updatedAt ?? sale.created)),
  ]);
}
export function shiftTicket(c: Config, end: Entry, events: Entry[]) {
  if (
    end.kind !== "till" ||
    end.category !== "Fechamento" ||
    end.expected === undefined ||
    !end.shiftId
  )
    return "";
  const rows = events.filter(
    (r) =>
      r.kind === "till" &&
      r.shiftId === end.shiftId &&
      (r.registerId ?? "main") === (end.registerId ?? "main"),
  );
  const opening = rows.find((e) => e.category === "Abertura");
  if (!opening) return "";
  const sum = (kind: string) =>
    rows.filter((e) => e.category === kind).reduce((n, e) => n + e.amount, 0);
  const totals = end.shiftTotals ?? { Dinheiro: sum("Recebimento") };
  const delta = end.amount - end.expected;
  const ordinal = events.filter(
    (r) =>
      r.kind === "till" &&
      r.category === "Abertura" &&
      (r.registerId ?? "main") === (end.registerId ?? "main") &&
      r.created <= opening.created,
  ).length;
  return join([
    ...header(c),
    center("Operador(a) " + (end.operator || "Não informado")),
    center("Data do movimento " + timestamp(opening.created).split(",")[0]),
    center((end.registerName || "Caixa") + " · Turno " + ordinal),
    rule,
    pair(
      "ENTRADAS NO CAIXA",
      Object.values(totals).reduce((n, v) => n + v, 0),
    ),
    rule,
    ...[
      "Dinheiro",
      "Pix",
      "Cartão de crédito",
      "Cartão de débito",
      ...methods.filter(
        (m) =>
          ![
            "Dinheiro",
            "Pix",
            "Cartão de crédito",
            "Cartão de débito",
          ].includes(m),
      ),
    ]
      .filter((m) => !!end.shiftTotals || m === "Dinheiro")
      .map((m) => pair("  " + m, totals[m] ?? 0)),
    !end.shiftTotals && center("Histórico antigo · somente dinheiro"),
    rule,
    pair("FUNDO DE ABERTURA", opening.amount),
    pair("SUPRIMENTOS", sum("Suprimento")),
    pair("SANGRIAS", sum("Sangria")),
    pair("ESTORNOS EM DINHEIRO", sum("Estorno")),
    rule,
    pair("DINHEIRO ESPERADO", end.expected),
    pair("DINHEIRO CONTADO", end.amount),
    rule,
    pair(
      delta < 0 ? "FALTA" : delta > 0 ? "SOBRA" : "CONFERIDO",
      Math.abs(delta),
    ),
    rule,
    center("Sistema Lizzo · Fechamento não fiscal"),
    center(timestamp(end.created)),
  ]);
}
export function printThermal(text: string) {
  if (!text) return false;
  const page = window.open("", "_blank", "width=420,height=700");
  if (!page) return false;
  page.opener = null;
  page.document.title = "Lizzo · Impressão";
  const style = page.document.createElement("style");
  style.textContent =
    "@page {margin:3mm}body{margin:0;color:#000;background:white}pre{font: 10.5px/1.4 monospace;white-space:pre-wrap;overflow-wrap:anywhere;width:42ch;max-width:100%;margin:0 auto} @media screen{pre{padding:16px 0;font-size:13px}}";
  page.document.head.appendChild(style);
  const paper = page.document.createElement("pre");
  paper.textContent = text;
  page.document.body.appendChild(paper);
  page.onafterprint = () => page.close();
  page.print();
  return true;
}
