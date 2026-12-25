"use client";
import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  LockKeyhole,
  Vault,
  Download,
} from "lucide-react";
import { Dialog, Footer, useUI, parse } from "./ui";
import { RegisterPick, registersOf } from "./operators";
import {
  type Entry,
  byMethod,
  cashIns,
  cashOuts,
  currentTill,
  cashStats,
  hasFeature,
  formatMoney as money,
  methods,
  today,
  shift,
  timestamp,
  tender,
  entryState,
  reversedIds,
  isExpense,
} from "@/lib/business";
import "./cashbook.css";
function Totals({ items }: { items: [string, string | number][] }) {
  return (
    <div className="book-totals">
      {items.map(([title, value]) => (
        <div className="card quick-total" key={title}>
          <small>{title}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
export function Till() {
  const { s, show } = useUI(),
    boxes = registersOf(s),
    [chosen, choose] = useState(""),
    box = boxes.find((b) => b.id === chosen) || boxes[0];
  const { open, balance, items } = currentTill(s.entries, box?.id),
    stats = cashStats(items);
  const allowed = (key: string) =>
    !s.operator || s.operator.rights.includes(key);
  if (!box)
    return (
      <section className="card staff-panel">
        <h1>Caixa</h1>
        <p>Solicite ao titular a atribuição de um caixa.</p>
      </section>
    );
  const act = (kind: string) => show({ type: "till", kind, key: box.id });
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Caixa</h1>
          <p>
            {open
              ? "Turno aberto em " +
                timestamp(open.created) +
                " por " +
                (open.operator || "—")
              : "Selecione o caixa e abra o turno para começar."}
          </p>
        </div>
        <div className="flex wrap toolbar">
          {s.org.manager && (
            <button
              className="outline"
              onClick={() => show({ type: "register" })}
            >
              <Plus />
              Novo caixa
            </button>
          )}
          {open
            ? allowed("close") && (
                <button className="outline" onClick={() => act("Fechamento")}>
                  <LockKeyhole />
                  Fechar caixa
                </button>
              )
            : allowed("open") && (
                <button className="primary" onClick={() => act("Abertura")}>
                  <Vault />
                  Abrir caixa
                </button>
              )}
        </div>
      </div>
      <section className="card staff-panel stack">
        <div className="flex between wrap">
          <RegisterPick value={box.id} onChange={choose} />
          {s.org.manager && (
            <button
              disabled={!!open}
              className="outline"
              onClick={() => show({ type: "register", key: box.id })}
            >
              Editar caixa e responsável
            </button>
          )}
        </div>
        {open && (
          <>
            <div className="flex wrap toolbar">
              {allowed("cashIn") && (
                <button className="primary" onClick={() => act("Entrada")}>
                  <ArrowDownLeft />
                  Entrada
                </button>
              )}
              {allowed("cashOut") && (
                <button className="outline" onClick={() => act("Saída")}>
                  <ArrowUpRight />
                  Saída
                </button>
              )}
              {hasFeature(s.org.config, "deposit") && allowed("deposit") && (
                <button className="outline" onClick={() => act("Suprimento")}>
                  Suprimento
                </button>
              )}
              {hasFeature(s.org.config, "withdraw") && allowed("withdraw") && (
                <button className="outline" onClick={() => act("Sangria")}>
                  Sangria
                </button>
              )}
              {allowed("settle") && s.org.config.enabled.includes("sales") && (
                <button
                  className="outline"
                  onClick={() => act("Recebimento de fiado")}
                >
                  Receber fiado
                </button>
              )}
            </div>
            <Totals
              items={[
                ["Fundo inicial", money(open.amount)],
                ["Entradas · todos os meios", money(stats.income)],
                ["Saídas · todos os meios", money(stats.out)],
                ["Dinheiro na gaveta", money(balance)],
              ]}
            />
            <div className="book-chips">
              {methods
                .filter(
                  (m) => m !== "Dinheiro" && items.some((e) => e.method === m),
                )
                .map((m) => (
                  <span key={m}>
                    {m} · {money(byMethod(items, m))}
                  </span>
                ))}
            </div>
          </>
        )}
      </section>
      <CashHistory key={box.id} initial={box.id} />
    </>
  );
}
const shortcuts: Record<string, string[]> = {
  Sangria: ["Depósito no cofre", "Depósito bancário", "Excesso de numerário"],
  Suprimento: ["Fundo para troco", "Reposição de troco"],
  Reforço: ["Aumento de movimento", "Reposição de troco"],
  "Pagamento de fornecedores": [
    "Pagamento de mercadoria",
    "Quitação de fatura",
  ],
  "Despesas operacionais": ["Conta de energia", "Aluguel", "Internet"],
  "Transporte e entregas": ["Combustível", "Frete", "Entrega"],
  Estorno: [
    "Lançamento duplicado",
    "Valor incorreto",
    "Destino incorreto",
    "Operação cancelada",
  ],
};
function Quick({
  items,
  change,
}: {
  items: string[];
  change: (x: string) => void;
}) {
  return (
    <div className="book-chips">
      {items.map((text) => (
        <button key={text} type="button" onClick={() => change(text)}>
          {text}
        </button>
      ))}
    </div>
  );
}
export function TillDialog({
  action,
  initial,
  original,
}: {
  action: string;
  initial?: string;
  original?: Entry;
}) {
  const { s, save } = useUI(),
    [registerId, pick] = useState(initial || registersOf(s)[0]?.id || "main"),
    [category, setCategory] = useState(
      action === "Entrada"
        ? "Aporte de dinheiro"
        : action === "Saída"
          ? "Despesas operacionais"
          : action,
    );
  const [method, setMethod] = useState("Dinheiro"),
    [reason, explain] = useState(""),
    [origin, setOrigin] = useState(""),
    [destination, setDestination] = useState(""),
    [value, amount] = useState(""),
    [ref, link] = useState(""),
    [file, attach] = useState<File>(),
    [error, fail] = useState(""),
    [busy, work] = useState(false);
  const { items, open, balance } = currentTill(s.entries, registerId);
  const opening = action === "Abertura",
    closing = action === "Fechamento",
    reversing = !!original,
    credit = action === "Recebimento de fiado",
    manual = !opening && !closing && !reversing && !credit;
  const out = original
    ? original.direction === "Entrada"
    : cashOuts.includes(category);
  const payment = original ? tender(original) : method;
  const available = byMethod(items, payment);
  const bills = s.entries.filter(
    (e) =>
      e.status === "Pendente" &&
      (credit
        ? e.kind === "sales" && e.credit
        : e.kind === "finance" &&
          !e.sale &&
          !e.movementId &&
          e.direction === (out ? "Saída" : "Entrada")),
  );
  const bill = bills.find((e) => e.id === ref);
  const canLink =
    manual &&
    (isExpense({ direction: "Saída", category } as Entry) ||
      category === "Outras entradas");
  const total =
    original?.amount ?? bill?.amount ?? Math.round(Number(value) * 100);
  const problem = opening ? !!open : !open,
    insufficient = out && total > available;
  const people = (kind: string) =>
    s.entries.filter((e) => e.kind === kind && e.status !== "Arquivado");
  const contact = (id?: string) => s.entries.find((e) => e.id === id)?.name;
  const reset = () => {
    link("");
    amount("");
    explain("");
    setOrigin("");
    setDestination("");
    attach(undefined);
    fail("");
  };
  const fixed = ["Sangria", "Suprimento", "Reforço"].includes(category);
  return (
    <Dialog title={category} wide={manual}>
      <form
        className="pos-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || problem || insufficient) return;
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          work(true);
          fail("");
          try {
            let proof: string | undefined;
            if (file) {
              const r = await fetch(
                "/api/comprovante?id=" + s.org.id + "&register=" + registerId,
                {
                  method: "POST",
                  headers: { "x-nexo": "1", "Content-Type": file.type },
                  body: file,
                },
              );
              proof = (await parse<{ key: string }>(r)).key;
            }
            const entry = credit
              ? { kind: "sales", id: bill?.id, method }
              : {
                  ...fields,
                  category,
                  kind: "finance",
                  origin,
                  destination,
                  method: payment,
                  amount: total,
                  reason,
                  proof,
                  billId: bill?.id,
                  reversalOf: original?.id,
                };
            await save(
              credit ? "settle" : "till",
              { registerId, entry },
              category + " · operação registrada.",
            );
          } catch (err) {
            fail((err as Error).message);
          } finally {
            work(false);
          }
        }}
      >
        {original ? (
          <p>
            #{original.id.slice(0, 8)} · {original.registerName} ·{" "}
            {original.category} · {money(original.amount)} · {payment}
          </p>
        ) : (
          <RegisterPick
            value={registerId}
            label={out ? "Caixa de origem" : "Caixa de destino"}
            onChange={(v) => {
              reset();
              pick(v);
            }}
            info
          />
        )}
        {problem && (
          <p className="error">
            {opening
              ? "Este caixa já está aberto."
              : "Selecione um caixa aberto."}
          </p>
        )}
        {(action === "Entrada" || action === "Saída") && (
          <label>
            Categoria
            <select
              value={category}
              onChange={(e) => {
                reset();
                setCategory(e.target.value);
                setMethod("Dinheiro");
              }}
            >
              {(action === "Entrada" ? cashIns : cashOuts)
                .filter((c) => c !== "Sangria" && c !== "Suprimento")
                .map((c) => (
                  <option key={c}>{c}</option>
                ))}
            </select>
          </label>
        )}
        {(canLink || credit) && (
          <label>
            {credit
              ? "Venda fiado"
              : out
                ? "Vincular conta a pagar"
                : "Vincular conta a receber"}
            <select
              required={credit}
              value={ref}
              onChange={(e) => {
                link(e.target.value);
                const b = bills.find((r) => r.id === e.target.value);
                explain(b?.name || "");
                if (out) setDestination(contact(b?.supplier) || "");
                else setOrigin(contact(b?.customer) || "");
              }}
            >
              <option value="">
                {credit
                  ? bills.length
                    ? "Escolha o cliente e a venda"
                    : "Nenhuma venda fiado pendente"
                  : "Novo lançamento"}
              </option>
              {bills.map((b) => (
                <option key={b.id} value={b.id}>
                  {contact(b.customer) || contact(b.supplier) || ""} {b.name} ·{" "}
                  {money(b.amount)} · {b.due}
                </option>
              ))}
            </select>
          </label>
        )}
        {category === "Pagamento de fornecedores" && (
          <label>
            Fornecedor
            <select
              key={ref}
              required
              defaultValue={bill?.supplier || ""}
              name="supplier"
              onChange={(e) => setDestination(contact(e.target.value) || "")}
            >
              <option value="">Escolha o fornecedor</option>
              {people("suppliers").map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {category === "Adiantamento de funcionários" && (
          <label>
            Funcionário beneficiado
            <select
              required
              name="employee"
              onChange={(e) => setDestination(contact(e.target.value) || "")}
            >
              <option value="">Escolha a pessoa</option>
              {people("staff").map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="pos-pair">
          {!original && (
            <label>
              {opening
                ? "Fundo inicial"
                : closing
                  ? "Dinheiro contado"
                  : "Valor"}{" "}
              (R$)
              <input
                type="number"
                min={opening || closing ? 0 : 0.01}
                step=".01"
                max={out ? available / 100 : undefined}
                required
                readOnly={!!bill}
                value={bill ? bill.amount / 100 : value}
                onChange={(e) => amount(e.target.value)}
              />
            </label>
          )}
          {(manual || credit) && (
            <label>
              Forma de pagamento
              <select
                disabled={fixed}
                value={method}
                onChange={(e) => {
                  setMethod(e.target.value);
                  setOrigin("");
                }}
              >
                {methods.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        {manual && (
          <div className="pos-pair">
            <div>
              <label>
                Origem
                <input
                  required
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  maxLength={160}
                />
              </label>
              <Quick
                items={
                  out
                    ? [
                        registersOf(s).find((b) => b.id === registerId)?.name ||
                          "Caixa",
                        method,
                      ]
                    : ["Cofre", "Banco", "Proprietário"]
                }
                change={setOrigin}
              />
            </div>
            {out && (
              <div>
                <label>
                  Destino
                  <input
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    maxLength={160}
                  />
                </label>
                <Quick
                  items={
                    category === "Sangria"
                      ? ["Cofre", "Banco"]
                      : ["Fornecedor", "Proprietário", "Funcionário"]
                  }
                  change={setDestination}
                />
              </div>
            )}
          </div>
        )}
        {(manual || reversing) && (
          <div>
            <label>
              Justificativa
              <input
                required
                maxLength={500}
                value={reason}
                onChange={(e) => explain(e.target.value)}
                placeholder="Escolha abaixo ou digite o motivo"
              />
            </label>
            <Quick
              items={
                shortcuts[category] || [
                  category,
                  "Pagamento autorizado",
                  "Ajuste de saldo",
                ]
              }
              change={explain}
            />
          </div>
        )}
        {!credit && (
          <label>
            Observações opcionais
            <input key={registerId + category} name="notes" maxLength={500} />
          </label>
        )}
        {manual && (
          <label>
            Comprovante opcional · JPG, PNG ou WebP até 4 MB
            <input
              key={registerId + category + "file"}
              type="file"
              accept="image/jpeg,image/webp,image/png"
              onChange={(e) => attach(e.target.files?.[0])}
            />
          </label>
        )}
        <small>
          {s.user} ·{" "}
          {closing
            ? "Esperado " +
              money(balance) +
              " · diferença " +
              money(total - balance)
            : payment +
              " · " +
              money(available) +
              " → " +
              money(available + (out ? -total : total))}
        </small>
        {insufficient && (
          <p className="error">Saldo insuficiente em {payment}.</p>
        )}
        {error && <p className="error">{error}</p>}
        <Footer
          action={busy ? "Registrando…" : "Confirmar " + category.toLowerCase()}
          disabled={busy || problem || insufficient || (credit && !bill)}
        />
      </form>
    </Dialog>
  );
}

export function CashHistory({
  initial = "",
  report = false,
}: {
  initial?: string;
  report?: boolean;
}) {
  const { s, show, range } = useUI();
  const all = s.entries.filter((e) => e.kind === "till"),
    reversed = reversedIds(all),
    now = today();
  const [from, start] = useState(report ? range.from : ""),
    [to, end] = useState(report ? range.to : ""),
    [box, choose] = useState(initial),
    [term, search] = useState(""),
    [type, select] = useState(""),
    [category, group] = useState(""),
    [person, who] = useState(""),
    [method, paid] = useState(""),
    [state, status] = useState(""),
    [detail, view] = useState<Entry>(),
    [axis, by] = useState("Categoria");
  const subset = all.filter(
    (e) =>
      (!box || (e.registerId || "main") === box) &&
      (!person || e.operator === person) &&
      (!method || tender(e) === method) &&
      (!category || category === e.category) &&
      (!type || e.direction === type) &&
      (!state || entryState(e, reversed) === state) &&
      (!term ||
        [
          e.id,
          e.notes,
          e.reason,
          e.name,
          e.destination,
          e.origin,
          e.operator,
          e.category,
          e.registerName,
        ]
          .join(" ")
          .toLowerCase()
          .includes(term.toLowerCase())),
  );
  const matches = subset.filter(
    (e) => (!from || e.date >= from) && (!to || e.date <= to),
  );
  const stats = cashStats(matches, all);
  const groups = new Map<string, Entry[]>();
  for (const e of stats.active) {
    const k =
      (axis === "Categoria"
        ? e.category
        : axis === "Funcionário"
          ? e.operator
          : axis === "Pagamento"
            ? tender(e)
            : axis === "Caixa"
              ? e.registerName
              : e.date) || "—";
    const list = groups.get(k) || [];
    list.push(e);
    groups.set(k, list);
  }
  const options = (items: (string | undefined)[]) =>
    [...new Set(items)]
      .filter(Boolean)
      .sort()
      .map((k) => <option key={k}>{k}</option>);
  const shifts = all.filter(
    (e) =>
      e.category === "Abertura" &&
      (!box || box === (e.registerId || "main")) &&
      matches.some((r) => r.shiftId === e.id),
  );
  const code = (e: Entry) => e.id.slice(0, 8).toUpperCase();
  const moneyRows = (label: string, rows: Entry[]) => {
    const t = cashStats(rows);
    return (
      <tr key={label}>
        <td>{label}</td>
        <td>{t.count}</td>
        <td>{money(t.income)}</td>
        <td>{money(t.out)}</td>
      </tr>
    );
  };
  return (
    <section className="card stack staff-panel book">
      <div className="flex between wrap">
        <h2>{report ? "Caixa por período" : "Histórico de caixa"}</h2>
        {hasFeature(s.org.config, "exports") &&
          s.org.config.enabled.includes("reports") && (
            <button
              disabled={!matches.length}
              className="outline"
              onClick={async () => {
                const { download } = await import("./dashboard");
                download(
                  matches.map((e) => ({
                    ...e,
                    status: entryState(e, reversed),
                  })),
                  "caixa-" + now,
                );
              }}
            >
              <Download />
              Exportar histórico
            </button>
          )}
      </div>
      <div className="book-chips">
        {["Hoje", "7 dias", "Este mês", "Tudo"].map((p, i) => (
          <button
            key={p}
            onClick={() => {
              start([now, shift(now, -6), now.slice(0, 7) + "-01", ""][i]);
              end(i === 3 ? "" : now);
            }}
          >
            {p}
          </button>
        ))}
      </div>
      <div className="book-filters">
        <label>
          De
          <input
            type="date"
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          Até
          <input type="date" value={to} onChange={(e) => end(e.target.value)} />
        </label>
        <label>
          Caixa
          <select value={box} onChange={(e) => choose(e.target.value)}>
            <option value="">Todos</option>
            {registersOf(s).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tipo
          <select value={type} onChange={(e) => select(e.target.value)}>
            <option value="">Todos</option>
            <option>Entrada</option>
            <option>Saída</option>
          </select>
        </label>
        <label>
          Categoria
          <select value={category} onChange={(e) => group(e.target.value)}>
            <option value="">Todas</option>
            {options(all.map((e) => e.category))}
          </select>
        </label>
        <label>
          Funcionário
          <select value={person} onChange={(e) => who(e.target.value)}>
            <option value="">Todos</option>
            {options(all.map((e) => e.operator))}
          </select>
        </label>
        <label>
          Pagamento
          <select value={method} onChange={(e) => paid(e.target.value)}>
            <option value="">Todos</option>
            {options(all.map(tender))}
          </select>
        </label>
        <label>
          Situação
          <select value={state} onChange={(e) => status(e.target.value)}>
            <option value="">Todas</option>
            <option>Confirmado</option>
            <option>Estornado</option>
            <option>Estorno</option>
          </select>
        </label>
        <label>
          Buscar
          <input
            type="search"
            placeholder="Código, motivo…"
            value={term}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      {report && (
        <>
          <Totals
            items={[
              ["Entradas", money(stats.income)],
              ["Saídas", money(stats.out)],
              ["Sangrias", money(stats.withdraw)],
              ["Suprimentos", money(stats.deposit)],
              ["Fiado recebido", money(stats.credit)],
              ["Movimentos", stats.count],
              ["Maior saída", money(stats.largest)],
              ["Principal despesa", stats.top],
              [
                "Saídas hoje",
                money(
                  cashStats(
                    subset.filter((e) => e.date === now),
                    all,
                  ).out,
                ),
              ],
              [
                "Saídas do mês",
                money(
                  cashStats(
                    subset.filter(
                      (e) => e.date.slice(0, 7) === now.slice(0, 7),
                    ),
                    all,
                  ).out,
                ),
              ],
            ]}
          />
          <small>
            Totais líquidos de estornos, sem abertura e fechamento. Dia e mês
            atuais usam os demais filtros.
          </small>
          <div className="tab-buttons">
            {["Categoria", "Funcionário", "Pagamento", "Caixa", "Data"].map(
              (k) => (
                <button
                  className={axis === k ? "selected" : ""}
                  key={k}
                  onClick={() => by(k)}
                >
                  {k}
                </button>
              ),
            )}
          </div>
          {hasFeature(s.org.config, "exports") && (
            <button
              className="outline"
              disabled={!groups.size}
              onClick={async () => {
                const { downloadCSV } = await import("./dashboard");
                const value = (n: number) =>
                  (n / 100).toFixed(2).replace(".", ",");
                downloadCSV(
                  [
                    [
                      axis,
                      "Quantidade",
                      "Entradas (R$)",
                      "Saídas (R$)",
                      "Saldo (R$)",
                    ],
                    ...[...groups].map(([key, rows]) => {
                      const t = cashStats(rows);
                      return [
                        key,
                        String(t.count),
                        value(t.income),
                        value(t.out),
                        value(t.income - t.out),
                      ];
                    }),
                  ],
                  "caixa-por-" + axis.toLowerCase() + "-" + now,
                );
              }}
            >
              <Download />
              Exportar por {axis.toLowerCase()}
            </button>
          )}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{axis}</th>
                  <th>Quantidade</th>
                  <th>Entradas</th>
                  <th>Saídas</th>
                </tr>
              </thead>
              <tbody>{[...groups].map(([k, v]) => moneyRows(k, v))}</tbody>
            </table>
          </div>
          <h3>Dinheiro por turno</h3>
          <small>
            Turnos com movimentos no filtro. Os saldos consideram o turno
            completo.
          </small>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Caixa</th>
                  <th>Abertura</th>
                  <th>Inicial</th>
                  <th>Saldo calculado</th>
                  <th>Contagem</th>
                </tr>
              </thead>
              <tbody>
                {shifts.map((e) => {
                  const list = all.filter((r) => r.shiftId === e.id);
                  const close = list.find((r) => r.category === "Fechamento");
                  return (
                    <tr key={e.id}>
                      <td>{e.registerName || "Principal"}</td>
                      <td>{timestamp(e.created)}</td>
                      <td>{money(e.amount)}</td>
                      <td>{money(byMethod(list, "Dinheiro"))}</td>
                      <td>{close ? money(close.amount) : "Aberto"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {[
                "Código",
                "Data e hora",
                "Caixa",
                "Tipo",
                "Categoria",
                "Valor",
                "Meio",
                "Operador",
                "Situação",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matches.map((e) => (
              <tr key={e.id} onClick={() => view(e)}>
                <td>
                  <button className="text-link" onClick={() => view(e)}>
                    #{code(e)}
                  </button>
                </td>
                <td>{timestamp(e.created)}</td>
                <td>{e.registerName || "Principal"}</td>
                <td>{e.direction || "Conferência"}</td>
                <td>{e.category}</td>
                <td>{money(e.amount)}</td>
                <td>{tender(e)}</td>
                <td>{e.operator || "—"}</td>
                <td>{entryState(e, reversed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!matches.length && <p>Nenhum movimento encontrado.</p>}
      {detail && (
        <div
          className="stack book-detail"
          role="region"
          aria-label="Detalhes da movimentação"
        >
          <div className="flex between">
            <h3>
              {detail.category} · {money(detail.amount)}
            </h3>
            <button className="outline" onClick={() => view(undefined)}>
              Fechar detalhes
            </button>
          </div>
          <small>
            {detail.id} · {entryState(detail, reversed)} ·{" "}
            {timestamp(detail.created)}
          </small>
          <p>
            {detail.operator} · {detail.registerName || "Principal"} ·{" "}
            {tender(detail)}
          </p>
          <p>
            {detail.origin || "—"} → {detail.destination || "—"}
          </p>
          <p>
            {detail.reason || detail.name} {detail.notes}
          </p>
          {detail.expected !== undefined && (
            <p>
              Esperado {money(detail.expected)} · Diferença{" "}
              {money(detail.amount - detail.expected)}
            </p>
          )}
          {[
            detail.employee,
            detail.customer,
            detail.supplier,
            detail.billId,
            detail.saleRef,
          ]
            .filter(Boolean)
            .map((id) => (
              <small key={id}>
                {s.entries.find((e) => e.id === id)?.name} · {id}
              </small>
            ))}
          {detail.reversalOf && <small>Estorno de {detail.reversalOf}</small>}
          {all
            .filter((e) => e.reversalOf === detail.id)
            .map((e) => (
              <p key={e.id}>
                Estornado por {e.operator} · {timestamp(e.created)} · {e.reason}{" "}
                · {e.id}
              </p>
            ))}
          {detail.proof && (
            <a
              href={"/api/comprovante?id=" + s.org.id + "&file=" + detail.proof}
              target="_blank"
              rel="noreferrer"
            >
              Ver comprovante
            </a>
          )}
          {(!s.operator || s.operator.rights.includes("reverseCash")) &&
            !reversed.has(detail.id) &&
            [...cashIns, ...cashOuts].includes(detail.category) &&
            currentTill(all, detail.registerId).open?.id === detail.shiftId && (
              <button
                className="outline danger"
                onClick={() => {
                  show({
                    type: "till",
                    item: detail,
                    kind: "Estorno",
                    key: detail.registerId,
                  });
                  view(undefined);
                }}
              >
                Estornar movimentação
              </button>
            )}
        </div>
      )}
    </section>
  );
}
