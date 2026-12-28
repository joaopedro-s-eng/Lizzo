"use client";
import { wholeUnit, units } from "@/lib/units";
import { useCharge } from "./payment-gate";
import { printThermal, saleTicket } from "@/lib/thermal";
import { CheckoutButton } from "./checkout-button";
import { RegisterPick, registersOf } from "./operators";
import { useState, type FormEvent } from "react";
import { CircleCheck } from "lucide-react";
import {
  Plus,
  Tags,
  Wallet,
  ScanBarcode,
  Grid2X2,
  Search,
  Download,
  Ellipsis,
  History,
  ArrowLeft,
  ArrowDownUp,
  Trash2,
  Pencil,
  Archive,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  LoaderCircle,
} from "lucide-react";
import {
  type Entry,
  type ItemLine,
  lineTotal,
  outstanding,
  currentTill,
  methods,
  formatMoney,
  numeric,
  label,
  actions,
  today,
  dateLabel,
  timestamp,
  hasFeature,
  statuses,
  personKinds,
  total,
} from "@/lib/business";
import {
  useUI,
  Dialog,
  Field,
  Footer,
  Select,
  EntryIcon,
  NoData,
  Badge,
  Upload,
  post,
  stateOf,
  type Body,
} from "./ui";
import { download } from "./dashboard";
import { findProductByGtin, normalizeGtin } from "@/lib/gtin";
import ProductFields, { CatalogCredit } from "./product-fields";
import BarcodeCamera from "./barcode-camera";
const cents = (v: unknown) => Math.round(Number(v) * 100);
function caption(key: string) {
  return (
    (
      {
        sales: "Acompanhe vendas e recebimentos.",
        finance: "Controle contas a pagar, a receber e lançamentos realizados.",
        stock: "Gerencie produtos e níveis de estoque.",
        moves: "Consulte entradas, saídas e ajustes.",
        clients: "Consulte o cadastro e o histórico de clientes.",
        suppliers: "Organize os contatos de fornecimento.",
        staff: "Acompanhe sua equipe e o desempenho individual.",
        delivery: "Acompanhe cada pedido da separação à entrega.",
        kitchen: "Organize a fila de preparo.",
        calendar: "Organize os próximos atendimentos.",
      } as Record<string, string>
    )[key] || "Consulte e edite os registros da empresa."
  );
}
export function Records({ kind }: { kind: string }) {
  const { s, show, go } = useUI(),
    c = s.org.config;
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [p, setPage] = useState(0);
  const [only, setOnly] = useState(""),
    [start, from] = useState(""),
    [end, to] = useState("");
  const entries = s.entries.filter((e) => e.kind === kind),
    search = query.toLocaleLowerCase("pt-BR");
  const get = (id?: string) => s.entries.find((e) => e.id === id)?.name;
  const person = personKinds.includes(kind),
    stock = kind === "stock",
    moves = kind === "moves";
  const linked =
    kind === "calendar" || kind === "delivery" || kind === "kitchen";
  const fields = c.custom.find((x) => x.key === kind)?.fields;
  const statusesInData = [...new Set(entries.map(stateOf))];
  const rows = entries.filter(
    (e) =>
      (filter ? stateOf(e) === filter : e.status !== "Arquivado") &&
      (!only || e.direction === only) &&
      (!start || e.date >= start) &&
      (!end || e.date <= end) &&
      [
        e.name,
        e.notes,
        e.category,
        e.method,
        e.credit ? "Fiado" : "",
        e.seller,
        e.buyer,
        e.operator,
        e.documentNo,
        e.sku,
        e.gtin,
        e.brand,
        e.email,
        e.phone,
        get(e.customer),
        e.driver,
        e.address,
        e.lot,
        ...Object.values(e.custom || {}),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search),
  );
  if (kind === "calendar")
    rows.sort(
      (a, b) =>
        (a.date < today() ? 1 : 0) - (b.date < today() ? 1 : 0) ||
        (a.date + a.time).localeCompare(b.date + b.time),
    );
  if (kind === "kitchen" || kind === "delivery")
    rows.sort(
      (a, b) =>
        statuses[kind].indexOf(a.status) - statuses[kind].indexOf(b.status),
    );
  const qty = 12,
    at = Math.min(p, Math.max(0, Math.ceil(rows.length / qty) - 1));
  const list = rows.slice(at * qty, at * qty + qty);
  const add = () => show({ type: "form", kind });
  const finances = kind === "finance";
  const indicators: (string | number)[][] = stock
    ? [
        [
          "Produtos ativos",
          entries.filter((e) => e.status !== "Arquivado").length,
        ],
        [
          "Valor em estoque",
          formatMoney(
            entries
              .filter((e) => e.status !== "Arquivado")
              .reduce((v, e) => v + lineTotal(e.quantity ?? 0, e.cost ?? 0), 0),
          ),
        ],
        [
          "Abaixo do mínimo",
          entries.filter(
            (e) => e.status !== "Arquivado" && e.quantity! <= e.min!,
          ).length,
        ],
      ]
    : finances
      ? [
          [
            "Saldo em caixa",
            formatMoney(
              rows
                .filter((e) => e.status === "Pago")
                .reduce(
                  (v, e) =>
                    v + (e.direction === "Entrada" ? e.amount : -e.amount),
                  0,
                ),
            ),
          ],
          [
            "A receber",
            formatMoney(
              total(
                rows.filter(
                  (e) => e.status === "Pendente" && e.direction === "Entrada",
                ),
              ),
            ),
          ],
          [
            "A pagar",
            formatMoney(
              total(
                rows.filter(
                  (e) => e.status === "Pendente" && e.direction === "Saída",
                ),
              ),
            ),
          ],
        ]
      : kind === "sales"
        ? [
            ["Vendas", rows.filter((e) => e.status !== "Cancelado").length],
            [
              "Faturamento",
              formatMoney(total(rows.filter((e) => e.status !== "Cancelado"))),
            ],
            [
              "A receber",
              formatMoney(rows.reduce((sum, e) => sum + outstanding(e), 0)),
            ],
          ]
        : [];
  return (
    <>
      <div className="page-title">
        <div>
          {moves && (
            <button className="text-link" onClick={() => go("stock")}>
              <ArrowLeft />
              Estoque
            </button>
          )}
          <h1>{label(c, kind)}</h1>
          <p>
            {kind === "staff" && s.org.manager
              ? "Cadastre pessoas para vendas e comissões. Crie um acesso somente para quem vai entrar no sistema."
              : caption(kind)}
          </p>
        </div>
        <div className="toolbar flex wrap">
          {kind === "sales" && <CheckoutButton />}
          {kind === "sales" &&
            c.enabled.includes("clients") &&
            c.enabled.includes("finance") && (
              <button
                className="outline"
                onClick={() => show({ type: "credit" })}
              >
                <Wallet />
                Fiados
              </button>
            )}
          {stock && (
            <>
              {hasFeature(c, "labels") && (
                <button
                  className="outline"
                  onClick={() => show({ type: "labels" })}
                >
                  <Tags />
                  Etiquetas
                </button>
              )}
              <button className="outline" onClick={() => go("moves")}>
                <History />
                Histórico
              </button>
              {hasFeature(c, "receive") && (
                <button
                  className="outline"
                  onClick={() => show({ type: "receive" })}
                >
                  <Plus /> Dar entrada
                </button>
              )}
              {hasFeature(c, "move") && (
                <button
                  className="outline"
                  onClick={() => show({ type: "form", kind: "moves" })}
                >
                  <ArrowDownUp />
                  Movimentar
                </button>
              )}
            </>
          )}

          {(!s.operator ||
            s.operator.rights.includes(
              stock
                ? "stockEdit"
                : moves
                  ? "move"
                  : kind === "sales"
                    ? "sell"
                    : finances
                      ? "financeEdit"
                      : "records",
            )) &&
            (!moves || hasFeature(c, "move")) && (
              <button className="primary" onClick={add}>
                <Plus />
                {moves ? "Movimentar" : actions[kind] || "Novo registro"}
              </button>
            )}
        </div>
      </div>
      {kind === "staff" && s.org.manager && (
        <div className="tab-buttons">
          <button className="selected" aria-current="page">
            Pessoas
          </button>
          <button onClick={() => go("profiles")}>Perfis de acesso</button>
        </div>
      )}
      {kind === "staff" && s.org.manager && !s.seats && (
        <div className="card staff-panel flex between wrap">
          <p>
            Crie o acesso da primeira pessoa. Você também vai definir a senha de
            gestão do titular.
          </p>
          <button className="outline" onClick={() => show({ type: "seat" })}>
            Criar acesso
          </button>
        </div>
      )}
      {!!indicators.length && (
        <div className="metrics">
          {indicators.map(([text, value]) => (
            <div className="card quick-total" key={text}>
              <small>{text}</small>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="card list-card">
        <div className="filters flex wrap">
          <label className="search-field">
            <Search />
            <input
              aria-label="Pesquisar"
              placeholder="Pesquisar…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </label>
          {finances && (
            <select
              aria-label="Tipo"
              value={only}
              onChange={(e) => {
                setOnly(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Todos os tipos</option>
              <option>Entrada</option>
              <option>Saída</option>
            </select>
          )}
          {!moves && (
            <select
              aria-label="Filtrar situação"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Todos os status</option>
              {statusesInData.map((st) => (
                <option key={st}>{st}</option>
              ))}
            </select>
          )}
          {!stock && !person && (
            <div className="date-pair">
              <input
                aria-label="De"
                type="date"
                value={start}
                onChange={(e) => from(e.target.value)}
              />
              <span>até</span>
              <input
                type="date"
                aria-label="Até"
                value={end}
                onChange={(e) => to(e.target.value)}
              />
            </div>
          )}
          {hasFeature(c, "exports") && c.enabled.includes("reports") && (
            <button
              title="Exportar CSV"
              aria-label="Exportar CSV"
              className="icon outline"
              disabled={!rows.length}
              onClick={() => download(rows, kind)}
            >
              <Download />
            </button>
          )}
        </div>
        {rows.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{stock ? "Produto" : person ? "Nome" : "Descrição"}</th>
                  {stock ? (
                    <>
                      <th>Categoria</th>
                      <th>Em estoque</th>
                      <th>Preço</th>
                      {c.enabled.includes("expiry") && <th>Validade</th>}
                    </>
                  ) : moves ? (
                    <>
                      <th>Tipo</th>
                      <th>Quantidade</th>
                      <th>Data e hora</th>
                      <th>Motivo</th>
                    </>
                  ) : person ? (
                    <>
                      <th>Telefone</th>
                      <th>E-mail</th>
                      <th>{kind === "staff" ? "Função" : "Categoria"}</th>
                    </>
                  ) : fields ? (
                    <>
                      {fields.slice(0, 3).map((f) => (
                        <th key={f.key}>{f.label}</th>
                      ))}
                      <th>Data</th>
                    </>
                  ) : linked ? (
                    <>
                      <th>
                        {kind === "kitchen"
                          ? "Itens"
                          : kind === "calendar"
                            ? "Profissional"
                            : "Destino"}
                      </th>
                      <th>{kind === "delivery" ? "Responsável" : "Cliente"}</th>
                      <th>Data</th>
                    </>
                  ) : (
                    <>
                      <th>{finances ? "Categoria" : "Cliente"}</th>
                      <th>{finances ? "Vencimento" : "Data e hora"}</th>
                      <th>Pagamento</th>
                      <th>Valor</th>
                    </>
                  )}
                  {!moves && <th>Status</th>}
                  <th className={stock ? "stock-actions-heading" : undefined}>
                    {stock && "Ações"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((e) => (
                  <tr
                    key={e.id}
                    onClick={() => show({ type: "detail", item: e })}
                  >
                    <td>
                      <button className="record-title">
                        <EntryIcon e={e} />
                        <span>
                          {e.name}
                          {stock && (
                            <small>
                              {[e.sku, e.gtin].filter(Boolean).join(" · ")}
                            </small>
                          )}
                        </span>
                      </button>
                    </td>
                    {stock ? (
                      <>
                        <td>{e.category || "—"}</td>
                        <td>
                          {numeric(e.quantity!)} {e.unit}
                        </td>
                        <td>{formatMoney(e.amount)}</td>
                        {c.enabled.includes("expiry") && (
                          <td>{dateLabel(e.expiry || "")}</td>
                        )}
                      </>
                    ) : moves ? (
                      <>
                        <td>{e.direction}</td>
                        <td>
                          {e.quantity} {e.unit}
                        </td>
                        <td>{timestamp(e.created)}</td>
                        <td>{e.category}</td>
                      </>
                    ) : person ? (
                      <>
                        <td>{e.phone || "—"}</td>
                        <td>{e.email || "—"}</td>
                        <td>{e.category || "—"}</td>
                      </>
                    ) : fields ? (
                      <>
                        {fields.slice(0, 3).map((f) => (
                          <td key={f.key}>{e.custom?.[f.key] || "—"}</td>
                        ))}
                        <td>{dateLabel(e.date)}</td>
                      </>
                    ) : linked ? (
                      <>
                        <td className="clip">
                          {(kind === "calendar"
                            ? get(e.employee)
                            : kind === "delivery"
                              ? e.address
                              : e.notes) || "—"}
                        </td>
                        <td>
                          {(kind === "delivery" ? e.driver : get(e.customer)) ||
                            "—"}
                        </td>
                        <td>
                          {kind === "calendar"
                            ? dateLabel(e.date) + " " + e.time
                            : timestamp(e.created)}
                        </td>
                      </>
                    ) : (
                      <>
                        <td>
                          {(finances ? e.category : get(e.customer)) || "—"}
                        </td>
                        <td>
                          {finances
                            ? dateLabel(e.due || e.date)
                            : timestamp(e.created)}
                          {finances && (
                            <small className="pos-sub">
                              Registro · {timestamp(e.created)}
                            </small>
                          )}
                        </td>
                        <td>{e.method || "—"}</td>
                        <td
                          className={
                            finances
                              ? e.direction === "Saída"
                                ? "negative"
                                : "positive"
                              : ""
                          }
                        >
                          {e.direction === "Saída" ? "− " : ""}
                          {formatMoney(e.amount)}
                        </td>
                      </>
                    )}
                    {!moves && (
                      <td>
                        <Badge status={stateOf(e)} />
                      </td>
                    )}
                    <td>
                      <div
                        className={
                          stock || kind === "staff"
                            ? "stock-actions"
                            : undefined
                        }
                      >
                        {kind === "staff" &&
                          s.org.manager &&
                          e.status !== "Arquivado" &&
                          (() => {
                            const profile = s.seats?.find(
                              (p) => p.employee === e.id,
                            );
                            return (
                              <button
                                className="outline stock-action"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  show({
                                    type: "seat",
                                    key: profile?.id,
                                    item: e,
                                  });
                                }}
                              >
                                {profile
                                  ? profile.active
                                    ? "Editar acesso"
                                    : "Acesso inativo"
                                  : "Criar acesso"}
                              </button>
                            );
                          })()}
                        {stock && e.status !== "Arquivado" && (
                          <>
                            {hasFeature(c, "variants") && !e.parentId && (
                              <button
                                className="outline stock-action"
                                title="Grade de variações"
                                aria-label={"Grade de " + e.name}
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  show({ type: "variants", item: e });
                                }}
                              >
                                <Grid2X2 /> <span>Grade</span>
                              </button>
                            )}
                            {hasFeature(c, "receive") && (
                              <button
                                className="outline stock-action stock-receive"
                                title="Dar entrada no estoque"
                                aria-label={"Dar entrada em " + e.name}
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  show({ type: "receive", item: e });
                                }}
                              >
                                <Plus /> <span>Entrada</span>
                              </button>
                            )}
                          </>
                        )}
                        <button
                          aria-label={"Detalhes de " + e.name}
                          title="Ver detalhes"
                          className="icon"
                        >
                          <Ellipsis />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <NoData
            text={
              entries.length
                ? "Revise os filtros para encontrar outros registros."
                : "Use o botão acima para cadastrar o primeiro registro."
            }
          />
        )}
        <footer className="list-footer flex between">
          <small>
            {rows.length ? at * qty + 1 : 0}–{at * qty + list.length} de{" "}
            {rows.length}
          </small>
          <div className="flex">
            <button
              disabled={!at}
              className="icon outline"
              aria-label="Anterior"
              onClick={() => setPage(at - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              className="icon outline"
              disabled={(at + 1) * qty >= rows.length}
              aria-label="Próxima"
              onClick={() => setPage(at + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </footer>
      </div>
    </>
  );
}
export function CreditDesk() {
  const { s, show } = useUI();
  const [query, search] = useState("");
  const [late, onlyLate] = useState(false);
  const day = today();
  const names = new Map(
    s.entries.filter((e) => e.kind === "clients").map((e) => [e.id, e.name]),
  );
  const byClient = new Map<string, Entry[]>();
  for (const sale of s.entries
    .filter((e) => e.kind === "sales" && e.credit && outstanding(e) > 0)
    .sort(
      (a, b) =>
        (a.due ?? "").localeCompare(b.due ?? "") || a.created - b.created,
    )) {
    const key = sale.customer ?? "";
    if (late && (!sale.due || sale.due >= day)) continue;
    if (
      ![names.get(key), sale.name]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
      continue;
    const rows = byClient.get(key) ?? [];
    rows.push(sale);
    byClient.set(key, rows);
  }
  const sum = (rows: Entry[]) => rows.reduce((v, r) => v + outstanding(r), 0);
  return (
    <Dialog title="Fiados em aberto" wide>
      <div className="stack">
        <div className="flex between wrap">
          <b>A receber · {formatMoney(sum([...byClient.values()].flat()))}</b>
          <label className="check">
            <input
              type="checkbox"
              checked={late}
              onChange={(e) => onlyLate(e.target.checked)}
            />
            Somente vencidos
          </label>
        </div>
        <input
          aria-label="Buscar cliente ou venda"
          placeholder="Buscar cliente ou venda"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {!byClient.size && <p>Nenhum fiado encontrado.</p>}
        {[...byClient].map(([id, rows]) => (
          <section className="stack" key={id}>
            <h3>
              {names.get(id) ?? "Cliente não disponível"} ·{" "}
              {formatMoney(sum(rows))}
            </h3>
            <div className="choices">
              {rows.map((e) => (
                <button
                  key={e.id}
                  onClick={() => show({ type: "detail", item: e })}
                >
                  <span>
                    {e.name}
                    <small>
                      {e.due && e.due < day ? "Vencido em " : "Vence em "}
                      {dateLabel(e.due ?? "")} · {formatMoney(outstanding(e))}{" "}
                      em aberto de {formatMoney(e.amount)}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
export function FormDialog({ kind, item }: { kind: string; item?: Entry }) {
  const { charge, prompt } = useCharge();
  const { s, save } = useUI(),
    c = s.org.config;
  const [photo, setPhoto] = useState(item?.photo || ""),
    [cart, setCart] = useState<ItemLine[]>([]),
    [query, search] = useState(""),
    [deliver, setDeliver] = useState(false);
  const [registerId, pickRegister] = useState(
    () =>
      registersOf(s).find((r) => currentTill(s.entries, r.id).open)?.id ??
      registersOf(s)[0]?.id ??
      "",
  );
  const [manual, setManual] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [scanSale, setScanSale] = useState(false);
  const [scanNotice, setScanNotice] = useState("");
  const [customName, setName] = useState(""),
    [customPrice, setPrice] = useState("");
  const can = (k: string) => c.enabled.includes(k);
  const items = (k: string) =>
    s.entries.filter((e) => e.kind === k && e.status !== "Arquivado");
  const choices = (k: string) =>
    items(k).map((e) => [e.id, e.name] as [string, string]);
  const people = personKinds.includes(kind),
    stock = kind === "stock",
    sell = kind === "sales",
    finance = kind === "finance",
    moves = kind === "moves";
  const retail = stock && can("sales") && hasFeature(c, "barcode");
  const amount = cart.reduce(
    (sum, l) => sum + lineTotal(l.quantity, l.price),
    0,
  );
  const custom = c.custom.find((x) => x.key === kind);
  const customer = can("clients") && (
    <Select
      label="Cliente"
      name="customer"
      options={choices("clients")}
      initial={item?.customer}
      blank="Sem vínculo"
    />
  );
  const employee = can("staff") && (
    <Select
      label="Profissional"
      name="employee"
      options={choices("staff")}
      initial={item?.employee}
      blank="Sem vínculo"
    />
  );
  const date = (
    <Field
      name="date"
      type="date"
      label={finance ? "Data do lançamento" : "Data"}
      required
      initial={item?.date || today()}
    />
  );
  const value = (
    <Field
      name="amount"
      label={finance ? "Valor (R$)" : "Preço (R$)"}
      type="number"
      initial={item ? item.amount / 100 : undefined}
      min={finance ? 0.01 : 0}
      step=".01"
      required={stock || finance}
    />
  );
  const [payment, setPayment] = useState(methods[0]);
  const [cashGiven, setCashGiven] = useState(""),
    [payState, setPayState] = useState("Pago");
  const cashSale = sell && payment === "Dinheiro" && payState === "Pago";
  const change = cents(cashGiven || "0") - amount;
  const method = (
    <Select
      name="method"
      label="Meio de pagamento"
      options={methods}
      initial={item?.method}
    />
  );
  const due = (
    <Field
      type="date"
      label="Vencimento"
      name="due"
      initial={item?.due || today()}
    />
  );
  const category = (
    <Field
      name="category"
      label={kind === "staff" ? "Função" : "Categoria"}
      initial={item?.category}
    />
  );
  const productMap = new Map(items("stock").map((p) => [p.id, p]));
  const cartWarning = cart
    .map((line) => {
      const p = productMap.get(line.product);
      if (p && wholeUnit(p.unit) && !Number.isInteger(line.quantity))
        return "Use quantidades inteiras para " + p.name + ".";
      if (p && line.quantity > (p.quantity ?? 0))
        return (
          "Estoque insuficiente para " +
          p.name +
          ". Disponível: " +
          numeric(p.quantity ?? 0) +
          " " +
          p.unit +
          "."
        );
      return "";
    })
    .find(Boolean);
  const hasDraft =
    (manual || !can("stock")) && !!(customName.trim() || customPrice);
  const validDraft =
    !!customName.trim() &&
    Number(customPrice) > 0 &&
    /^\d+(?:\.\d{1,2})?$/.test(customPrice);
  function addManual() {
    if (!validDraft || cart.length >= 80) return;
    add({
      product: "",
      name: customName.trim(),
      price: cents(customPrice),
      quantity: 1,
      category: "Avulso",
    });
    setPrice("");
    setName("");
  }
  function add(row: ItemLine) {
    setScanNotice("");
    const found = cart.find((x) => x.product && x.product === row.product);
    const product = productMap.get(row.product);
    if (product && found && found.quantity + 1 > (product.quantity ?? 0)) {
      setScanNotice(
        "Estoque insuficiente para " + product.name + ". Confira a quantidade.",
      );
      search("");
      return;
    }
    if (!found && cart.length >= 80) {
      setScanNotice("Limite de 80 itens por venda.");
      return;
    }
    if (found)
      setCart(
        cart.map((x) =>
          x === found
            ? { ...x, quantity: Math.round((x.quantity + 1) * 1000) / 1000 }
            : x,
        ),
      );
    else setCart([...cart, row]);
    search("");
  }
  function addProduct(i: Entry) {
    add({
      product: i.id,
      name: i.name,
      category: i.category,
      quantity: wholeUnit(i.unit) ? 1 : Math.min(1, i.quantity ?? 0),
      price: i.amount,
    });
  }
  function readSaleCode(value: string) {
    setScanSale(false);
    const gtin = normalizeGtin(value);
    const products = items("stock");
    const product =
      (gtin && findProductByGtin(products, gtin)) ||
      products.find(
        (i) => i.sku && i.sku.toLowerCase() === value.trim().toLowerCase(),
      );
    if (product?.quantity) return addProduct(product);
    search(product?.gtin || value);
    setScanNotice(
      product ? "Produto sem estoque." : "Código não encontrado no estoque.",
    );
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lookingUp || (sell && (cartWarning || hasDraft))) return;
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const entry: Body = { kind };
    if (item && !moves) entry.id = item.id;
    for (const [k, v] of Object.entries(form)) {
      if (
        k.startsWith("custom-") ||
        (v === "" && !["gtin", "brand", "catalogSource"].includes(k))
      )
        continue;
      if (["amount", "cost"].includes(k)) entry[k] = cents(v);
      else if (["min", "quantity", "duration", "rate"].includes(k))
        entry[k] = Number(v);
      else if (["delivery", "kitchen"].includes(k)) entry[k] = true;
      else entry[k] = String(v);
    }
    if (custom)
      entry.custom = Object.fromEntries(
        custom.fields.map((f) => [f.key, form["custom-" + f.key] || ""]),
      );
    if (sell) entry.lines = cart;
    if (stock) entry.photo = photo;
    if (sell && payment !== "Fiado" && payState === "Pago" && !cashSale)
      return charge({
        op: "sell",
        body: { entry, registerId },
        method: payment,
        amount,
      });
    if (cashSale && (!cashGiven || change < 0)) return;
    await save(
      sell ? "sell" : moves ? "move" : "save",
      {
        entry,
        registerId: sell ? registerId : undefined,
        cashReceived: cashSale ? cents(cashGiven) : undefined,
      },
      sell
        ? "Venda registrada."
        : moves
          ? "Estoque atualizado."
          : "Registro salvo.",
    ).catch(() => {});
  }
  return (
    <Dialog
      title={
        moves
          ? "Movimentar estoque"
          : item
            ? "Editar registro"
            : actions[kind] || "Novo registro"
      }
      wide
    >
      <form onSubmit={submit} className="stack">
        <div className="field-grid">
          {retail && <ProductFields item={item} onPending={setLookingUp} />}
          {!retail && !sell && !moves && (
            <Field
              label={
                stock
                  ? "Nome do produto"
                  : people
                    ? "Nome"
                    : kind === "calendar"
                      ? "Atendimento"
                      : "Descrição"
              }
              name="name"
              initial={item?.name}
              full
              required
            />
          )}
          {people && (
            <>
              {category}
              <Field label="Telefone" name="phone" initial={item?.phone} />
              <Field
                label="E-mail"
                name="email"
                type="email"
                initial={item?.email}
              />
              <Field label="Endereço" name="address" initial={item?.address} />
              {kind === "staff" && can("commission") && (
                <Field
                  label="Comissão (%)"
                  name="rate"
                  initial={item?.rate || 0}
                  type="number"
                  min={0}
                  max={100}
                  step=".01"
                />
              )}
            </>
          )}
          {stock && (
            <>
              {!retail && category}
              <Field label="Código (SKU)" name="sku" initial={item?.sku} />
              {value}
              <Field
                label="Custo unitário (R$)"
                type="number"
                step=".01"
                min={0}
                initial={(item?.cost || 0) / 100}
                name="cost"
              />
              {!item && (
                <Field
                  label="Quantidade inicial"
                  type="number"
                  name="quantity"
                  min={0}
                  initial={0}
                  step=".001"
                />
              )}
              <Field
                label="Estoque mínimo"
                type="number"
                name="min"
                min={0}
                step=".001"
                initial={item?.min || 0}
              />
              <label>
                Unidade de medida
                <input
                  name="unit"
                  required
                  maxLength={32}
                  list="stock-units"
                  defaultValue={item?.unit || "un"}
                  placeholder="Ex. fardo, bandeja ou kg"
                  readOnly={
                    !!(
                      item?.quantity ||
                      item?.parentId ||
                      (item &&
                        items("stock").some((p) => p.parentId === item.id))
                    )
                  }
                />
                <datalist id="stock-units">
                  {Array.from(
                    new Set([
                      ...units,
                      ...items("stock")
                        .map((p) => p.unit)
                        .filter(Boolean),
                    ]),
                  ).map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
                <small>
                  Escolha ou digite uma unidade. Compra e venda usam a mesma
                  medida.
                </small>
              </label>
              {can("suppliers") && (
                <Select
                  name="supplier"
                  label="Fornecedor"
                  options={choices("suppliers")}
                  initial={item?.supplier}
                  blank="Nenhum"
                />
              )}
              {can("expiry") && (
                <>
                  <Field name="lot" label="Lote" initial={item?.lot} />
                  <Field
                    type="date"
                    name="expiry"
                    label="Validade"
                    initial={item?.expiry}
                  />
                </>
              )}
              <Upload
                image={photo}
                setImage={setPhoto}
                description="Foto do produto"
              />
            </>
          )}
          {moves && (
            <>
              <Select
                name="product"
                label="Produto"
                options={choices("stock")}
                initial={item?.id}
                full
              />
              <Select
                label="Tipo"
                name="direction"
                options={["Entrada", "Saída"]}
              />
              <Field
                label="Quantidade"
                name="quantity"
                type="number"
                min=".001"
                step=".001"
                required
              />
            </>
          )}
          {finance && (
            <>
              <Select
                label="Tipo"
                name="direction"
                options={["Entrada", "Saída"]}
                initial={item?.direction}
              />
              {value}
              {category}
              {method}
              {date}
              {due}
              <Select
                name="status"
                label="Situação"
                options={["Pago", "Pendente"]}
                initial={item?.status}
              />
            </>
          )}
          {sell && (
            <>
              <div className="span stack sale-items">
                {can("stock") && (
                  <>
                    <div className="flex between">
                      <b>Itens da venda</b>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => {
                          setScanSale(false);
                          setScanNotice("");
                          setManual(!manual);
                          setPrice("");
                          setName("");
                        }}
                      >
                        {manual ? "Ver estoque" : "Item avulso"}
                      </button>
                    </div>
                    {!manual && (
                      <>
                        <div className="flex">
                          <label className="search-field" style={{ flex: 1 }}>
                            <Search />
                            <input
                              aria-label="Buscar produto por nome, SKU ou código de barras"
                              placeholder="Buscar nome ou código"
                              value={query}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  if (!e.repeat && query.trim())
                                    readSaleCode(e.currentTarget.value);
                                }
                              }}
                              onChange={(e) => {
                                setScanNotice("");
                                search(e.target.value);
                              }}
                            />
                          </label>
                          {hasFeature(c, "barcode") && (
                            <button
                              className="outline"
                              type="button"
                              aria-label="Ler código de barras com a câmera"
                              aria-expanded={scanSale}
                              onClick={() => setScanSale(!scanSale)}
                            >
                              <ScanBarcode /> Ler
                            </button>
                          )}
                        </div>
                        {scanSale && (
                          <BarcodeCamera
                            allowSku
                            onRead={readSaleCode}
                            onClose={() => setScanSale(false)}
                          />
                        )}
                        {scanNotice && (
                          <small role="status">{scanNotice}</small>
                        )}
                        <div className="product-pick">
                          {items("stock")
                            .filter((i) =>
                              [i.name, i.sku, i.gtin, i.brand]
                                .join(" ")
                                .toLowerCase()
                                .includes(query.toLowerCase()),
                            )
                            .map((i) => (
                              <button
                                key={i.id}
                                type="button"
                                disabled={!i.quantity}
                                onClick={() => addProduct(i)}
                              >
                                <EntryIcon e={i} />
                                <span>
                                  <b>{i.name}</b>
                                  <small>
                                    {formatMoney(i.amount)} · {i.quantity}{" "}
                                    {i.unit}
                                  </small>
                                </span>
                                <Plus />
                              </button>
                            ))}
                          {!items("stock").length && (
                            <small>
                              Cadastre produtos no estoque ou use um item
                              avulso.
                            </small>
                          )}
                        </div>
                      </>
                    )}
                  </>
                )}
                {(manual || !can("stock")) && (
                  <div
                    className="manual flex"
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        e.target instanceof HTMLInputElement
                      ) {
                        e.preventDefault();
                        if (!e.repeat && !e.nativeEvent.isComposing)
                          addManual();
                      }
                    }}
                  >
                    <input
                      placeholder="Produto ou serviço"
                      value={customName}
                      onChange={(e) => setName(e.target.value)}
                    />
                    <input
                      type="number"
                      placeholder="Preço (R$)"
                      min="0"
                      step=".01"
                      value={customPrice}
                      onChange={(e) => setPrice(e.target.value)}
                    />
                    <button
                      type="button"
                      className="outline"
                      aria-label="Adicionar item"
                      disabled={!validDraft || cart.length >= 80}
                      onClick={addManual}
                    >
                      <Plus />
                    </button>
                  </div>
                )}
                {hasDraft && (
                  <small role="status">
                    Use + ou Enter para incluir o item avulso antes de
                    confirmar.
                  </small>
                )}
                {cartWarning && (
                  <p className="error" role="alert">
                    {cartWarning}
                  </p>
                )}
                {cart.map((line, k) => (
                  <div key={k} className="cart-row">
                    <span>{line.name}</span>
                    <input
                      aria-label={"Quantidade de " + line.name}
                      type="number"
                      min={
                        wholeUnit(productMap.get(line.product)?.unit)
                          ? 1
                          : 0.001
                      }
                      step={
                        wholeUnit(productMap.get(line.product)?.unit)
                          ? 1
                          : 0.001
                      }
                      max={productMap.get(line.product)?.quantity}
                      required
                      value={line.quantity || ""}
                      onChange={(e) =>
                        setCart(
                          cart.map((x, i) =>
                            i === k
                              ? { ...x, quantity: Number(e.target.value) }
                              : x,
                          ),
                        )
                      }
                    />
                    <b>{formatMoney(lineTotal(line.quantity, line.price))}</b>
                    <button
                      className="icon"
                      type="button"
                      aria-label="Remover item"
                      onClick={() => setCart(cart.filter((_, i) => i !== k))}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
                <div className="flex between total">
                  <b>Total</b>
                  <strong>{formatMoney(amount)}</strong>
                </div>
              </div>
              {customer}
              {employee}
              {can("finance") && hasFeature(c, "till") && (
                <RegisterPick value={registerId} onChange={pickRegister} info />
              )}
              <label>
                Meio de pagamento
                <select
                  name="method"
                  value={payment}
                  onChange={(e) => {
                    setPayment(e.target.value);
                    setPayState("Pago");
                    setCashGiven("");
                  }}
                >
                  {methods.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                  <option
                    value="Fiado"
                    disabled={!can("clients") || !can("finance")}
                  >
                    Fiado
                  </option>
                </select>
              </label>
              {payment === "Fiado" ? (
                <>
                  <input type="hidden" name="status" value="Pendente" />
                  <label>
                    Vencimento do fiado
                    <input type="date" name="due" min={today()} required />
                  </label>
                  <p>
                    Selecione o cliente. A venda ficará em Contas a receber até
                    a quitação.
                  </p>
                </>
              ) : (
                <>
                  <label>
                    Pagamento
                    <select
                      name="status"
                      value={payState}
                      onChange={(ev) => {
                        setPayState(ev.target.value);
                        setCashGiven("");
                      }}
                    >
                      <option>Pago</option>
                      <option>Pendente</option>
                    </select>
                  </label>
                  {payState === "Pendente" && due}
                  {cashSale && (
                    <>
                      <label>
                        Dinheiro recebido (R$)
                        <input
                          type="number"
                          min={amount / 100}
                          step="0.01"
                          placeholder="Informe o valor"
                          required
                          value={cashGiven}
                          onChange={(ev) => setCashGiven(ev.target.value)}
                        />
                      </label>
                      <strong role="status">
                        {cashGiven && change < 0
                          ? "Faltam " + formatMoney(-change)
                          : "Troco · " + formatMoney(cashGiven ? change : 0)}
                      </strong>
                    </>
                  )}
                </>
              )}
              {can("delivery") && (
                <label className="check">
                  <input
                    type="checkbox"
                    name="delivery"
                    checked={deliver}
                    onChange={(e) => setDeliver(e.target.checked)}
                  />
                  Criar entrega
                </label>
              )}
              {can("kitchen") && (
                <label className="check">
                  <input type="checkbox" name="kitchen" defaultChecked />
                  Enviar à cozinha
                </label>
              )}
              {deliver && (
                <Field
                  name="address"
                  label="Endereço de entrega"
                  required
                  full
                />
              )}
            </>
          )}
          {["calendar", "delivery", "kitchen"].includes(kind) && (
            <>
              {date}
              {customer}
              <Select
                name="status"
                label="Situação"
                options={statuses[kind]}
                initial={item?.status}
              />
              {kind === "calendar" && (
                <>
                  {employee}
                  <Field
                    label="Horário"
                    name="time"
                    type="time"
                    initial={item?.time}
                    required
                  />
                  <Field
                    label="Duração em minutos"
                    name="duration"
                    min={1}
                    type="number"
                    initial={item?.duration || 30}
                    required
                  />
                  {value}
                </>
              )}
              {kind === "delivery" && (
                <>
                  <Field
                    label="Responsável"
                    name="driver"
                    initial={item?.driver}
                  />
                  <Field
                    label="Destino"
                    name="address"
                    initial={item?.address}
                    full
                    required
                  />
                </>
              )}
            </>
          )}
          {custom && (
            <>
              {date}
              {custom.fields.map((f) =>
                f.type === "check" ? (
                  <label className="check" key={f.key}>
                    <input
                      type="checkbox"
                      name={"custom-" + f.key}
                      value="Sim"
                      defaultChecked={!!item?.custom?.[f.key]}
                    />
                    {f.label}
                  </label>
                ) : (
                  <Field
                    key={f.key}
                    name={"custom-" + f.key}
                    label={f.label}
                    type={f.type === "money" ? "number" : f.type}
                    step={f.type === "money" ? ".01" : "any"}
                    initial={item?.custom?.[f.key]}
                  />
                ),
              )}
            </>
          )}
          <label className="span">
            {moves
              ? "Motivo da movimentação"
              : kind === "kitchen"
                ? "Itens e instruções"
                : "Observações"}
            <textarea
              name="notes"
              rows={2}
              defaultValue={moves ? "" : item?.notes}
              maxLength={2000}
            />
          </label>
        </div>
        <Footer
          disabled={
            lookingUp ||
            (cashSale && (!cashGiven || change < 0)) ||
            (sell && (!amount || !!cartWarning || hasDraft)) ||
            (moves && !items("stock").length)
          }
          action={
            sell
              ? payment === "Fiado" || payState === "Pendente"
                ? "Registrar em aberto"
                : payment === "Pix"
                  ? "Gerar QR Code"
                  : cashSale
                    ? "Confirmar venda"
                    : "Verificar pagamento"
              : moves
                ? "Confirmar movimentação"
                : "Salvar"
          }
        />
      </form>
      {prompt}
    </Dialog>
  );
}

export function Details({ item: e }: { item: Entry }) {
  const { charge, prompt } = useCharge();
  const { s, save, show, busy, message } = useUI(),
    c = s.org.config;
  const [confirm, set] = useState(false);
  const get = (id?: string) => s.entries.find((v) => v.id === id)?.name;
  const kind = e.kind;
  const status = stateOf(e);
  const sales = s.entries.filter(
    (r) =>
      r.kind === "sales" &&
      r.status !== "Cancelado" &&
      (r.employee === e.id || r.customer === e.id),
  );
  const custom = c.custom.find((x) => x.key === kind);
  const values: [string, unknown][] = [
    ["Situação", status],
    ["Data", dateLabel(e.date)],
    ["Registrado em", timestamp(e.created)],
    ["Última alteração", e.updatedAt && timestamp(e.updatedAt)],
    ["Operador", e.operator],
    ["Última alteração por", e.updatedBy],
    ["Caixa", e.registerName],
    ["Responsável do caixa", e.cashier],
    ["Documento", e.documentNo],
    ["Categoria", e.category],
    ["Tipo", e.direction],
    ["Vencimento", e.due && dateLabel(e.due)],
    ["Valor", e.amount ? formatMoney(e.amount) : ""],
    ["Meio de pagamento", e.method],
    ["Venda a prazo", e.credit ? "Fiado" : ""],
    [
      "Saldo do fiado",
      e.credit && kind === "sales" && e.status !== "Cancelado"
        ? formatMoney(outstanding(e))
        : "",
    ],
    ["Recebido em", e.receivedAt ? timestamp(e.receivedAt) : ""],
    ["Recebido por", e.receivedBy],
    ["Telefone", e.phone],
    ["E-mail", e.email],
    ["Endereço", e.address],
    ["Responsável", e.driver],
    ["SKU", e.sku],
    ["Código de barras", e.gtin],
    ["Marca", e.brand],
    [
      "Quantidade",
      e.quantity != null ? numeric(e.quantity) + " " + (e.unit || "") : "",
    ],
    ["Estoque mínimo", e.min],
    ["Custo", e.cost != null ? formatMoney(e.cost) : ""],
    ["Validade", e.expiry && dateLabel(e.expiry)],
    ["Lote", e.lot],
    [
      "Cliente",
      kind === "sales"
        ? e.buyer || get(e.customer) || "Consumidor final"
        : get(e.customer),
    ],
    ["Fornecedor", get(e.supplier)],
    [
      kind === "sales" ? "Vendedor" : "Profissional",
      kind === "sales"
        ? e.seller || get(e.employee) || e.operator
        : get(e.employee),
    ],
    ["Horário", e.time],
    ["Duração", e.duration ? e.duration + " min" : ""],
    [
      "Comissão",
      e.rate != null ? e.rate + "%" : e.bonus ? formatMoney(e.bonus) : "",
    ],
    ...(custom?.fields || []).map(
      (f) => [f.label, e.custom?.[f.key] || "—"] as [string, string],
    ),
    ["Observações", e.notes],
  ];
  const [registerId, pickRegister] = useState(
    registersOf(s).find((r) => r.id === e.registerId)?.id ??
      registersOf(s)[0]?.id,
  );
  const [received, setReceived] = useState("");
  const [part, setPart] = useState("");
  const balance = outstanding(e);
  const portion = part === "" ? balance : cents(part);
  const receipts = s.entries.filter(
    (r) =>
      r.kind === "finance" &&
      r.sale === e.id &&
      r.status === "Pago" &&
      r.credit,
  );
  const cashRefund = receipts
    .filter((r) => r.method === "Dinheiro")
    .reduce((v, r) => v + r.amount, 0);
  const linkedSale = s.entries.find(
    (row) => row.kind === "sales" && row.id === e.sale,
  );
  const canCollect =
    c.enabled.includes("finance") &&
    (!s.operator || s.operator.rights.includes("settle"));
  function run(op: string, next?: string) {
    const body = {
      registerId,
      entry: {
        kind,
        id: e.id,
        status: next,
        method: op === "settle" && e.credit ? received : undefined,
        amount: op === "settle" && e.credit ? portion : undefined,
      },
    };
    if (op === "settle")
      return charge({
        op,
        body,
        method: e.credit ? received : e.method || "Pix",
        amount: e.credit ? portion : e.amount,
      });
    save(op, body).catch(() => {});
  }
  return (
    <Dialog title={e.name}>
      {prompt}
      {kind === "sales" && e.status === "Pago" && !!saleTicket(c, e) && (
        <button
          className="outline"
          onClick={() => {
            if (!printThermal(saleTicket(c, e)))
              message("Permita abrir a janela de impressão.");
          }}
        >
          Imprimir comprovante
        </button>
      )}
      <div className="details">
        {values
          .filter(([, v]) => v !== undefined && v !== null && v !== "")
          .map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <b>{String(v)}</b>
            </div>
          ))}
      </div>
      {e.catalogSource && e.gtin && (
        <CatalogCredit source={e.catalogSource} gtin={e.gtin} />
      )}
      {e.lines?.map((l, i) => (
        <p className="flex between" key={i}>
          {numeric(l.quantity)} {l.unit} × {l.name}
          <b>{formatMoney(lineTotal(l.quantity, l.price))}</b>
        </p>
      ))}
      {!!sales.length && (
        <>
          {kind === "clients" && (
            <p>
              Fiado em aberto ·{" "}
              <b>
                {formatMoney(
                  sales
                    .filter((r) => r.credit)
                    .reduce((v, r) => v + outstanding(r), 0),
                )}
              </b>
            </p>
          )}
          <h3>Vendas vinculadas · {formatMoney(total(sales))}</h3>
          {kind === "staff" && c.enabled.includes("commission") && (
            <p>
              Comissões ·{" "}
              {formatMoney(sales.reduce((v, r) => v + (r.bonus || 0), 0))}
            </p>
          )}
          <div className="choices">
            {sales.map((r) => (
              <button
                key={r.id}
                onClick={() => show({ type: "detail", item: r })}
              >
                {r.name} · {dateLabel(r.date)} · {formatMoney(r.amount)}
              </button>
            ))}
          </div>
        </>
      )}
      {(kind === "clients" || (kind === "stock" && !!e.quantity)) &&
        e.status !== "Arquivado" && <CheckoutButton item={e} />}
      {kind === "stock" && e.status !== "Arquivado" && (
        <div className="flex wrap">
          {hasFeature(c, "labels") && (
            <button
              className="outline"
              onClick={() => show({ type: "labels", item: e })}
            >
              <Tags />
              Gerar etiquetas
            </button>
          )}
          {hasFeature(c, "variants") && !e.parentId && (
            <button
              className="outline"
              onClick={() => show({ type: "variants", item: e })}
            >
              Grade de produtos
            </button>
          )}
          {hasFeature(c, "receive") && (
            <button
              className="primary"
              onClick={() => show({ type: "receive", item: e })}
            >
              Dar entrada
            </button>
          )}
          {hasFeature(c, "move") && (
            <button
              className="outline"
              onClick={() => show({ type: "form", kind: "moves", item: e })}
            >
              <ArrowDownUp />
              Movimentar estoque
            </button>
          )}
        </div>
      )}
      {receipts.length > 0 && (
        <div className="stack">
          <h3>Recebimentos</h3>
          {receipts.map((r) => (
            <div key={r.id} className="flex between wrap">
              <span>
                {r.receivedAt ? timestamp(r.receivedAt) : dateLabel(r.date)} ·{" "}
                {r.method} {r.registerName && " · " + r.registerName}
              </span>
              <b>{formatMoney(r.amount)}</b>
            </div>
          ))}
        </div>
      )}
      {kind === "finance" && linkedSale && (
        <button
          className="outline"
          onClick={() => show({ type: "detail", item: linkedSale })}
        >
          Abrir venda vinculada
        </button>
      )}
      {e.sale && e.status === "Pendente" && kind === "finance" && (
        <p>
          Para dar baixa, abra a venda correspondente em Vendas e informe o meio
          de recebimento.
        </p>
      )}
      {e.credit &&
        e.status === "Pendente" &&
        kind === "sales" &&
        canCollect && (
          <div className="stack">
            <label>
              Valor recebido (R$)
              <input
                type="number"
                min="0.01"
                max={balance / 100}
                step="0.01"
                value={part}
                onChange={(ev) => setPart(ev.target.value)}
                placeholder={(balance / 100).toFixed(2)}
              />
            </label>
            <small role="status">
              {part === ""
                ? "Em branco, quita o saldo integral."
                : portion > 0 && portion <= balance
                  ? "Saldo após receber · " + formatMoney(balance - portion)
                  : "Informe um valor positivo até o saldo em aberto."}
            </small>
            <label>
              Receber fiado · meio de pagamento
              <select
                value={received}
                onChange={(ev) => setReceived(ev.target.value)}
              >
                <option value="">Escolha como recebeu</option>
                {methods.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
        )}
      {(e.method === "Dinheiro" || received === "Dinheiro" || cashRefund > 0) &&
        (kind === "sales" || e.sale) &&
        e.status !== "Cancelado" &&
        c.enabled.includes("finance") &&
        hasFeature(c, "till") && (
          <RegisterPick value={registerId || ""} onChange={pickRegister} info />
        )}
      {(!s.operator ||
        s.operator.rights.includes(
          kind === "finance" ? "financeEdit" : "records",
        )) &&
        statuses[kind] &&
        !(kind === "finance" && e.sale) &&
        !e.credit &&
        (!s.operator ||
          kind !== "finance" ||
          !e.sale ||
          (c.enabled.includes("sales") &&
            s.operator.rights.includes(
              e.status === "Pago" ? "void" : "settle",
            ))) &&
        e.status !== "Cancelado" && (
          <label>
            Alterar situação
            <select
              disabled={busy}
              value={e.status}
              onChange={(ev) => run("status", ev.target.value)}
            >
              {statuses[kind]
                .filter(
                  (st) => !e.sale || st !== "Cancelado" || kind !== "finance",
                )
                .map((st) => (
                  <option key={st}>{st}</option>
                ))}
            </select>
          </label>
        )}
      {kind === "sales" && e.status !== "Cancelado" && (
        <>
          {e.status === "Pendente" &&
            (e.credit
              ? canCollect
              : !s.operator || s.operator.rights.includes("settle")) && (
              <button
                className="primary"
                disabled={
                  busy ||
                  (!!e.credit &&
                    (!received ||
                      portion <= 0 ||
                      portion > balance ||
                      (!!part && !/^\d+(?:\.\d{1,2})?$/.test(part))))
                }
                onClick={() => run("settle")}
              >
                <CircleCheck />
                {(e.credit ? received : e.method) === "Pix"
                  ? "Gerar QR Code"
                  : "Verificar recebimento"}
              </button>
            )}
          {hasFeature(c, "void") && confirm && (
            <p>
              {cashRefund > 0 &&
                "Saída em dinheiro no caixa selecionado: " +
                  formatMoney(cashRefund) +
                  ". "}
              O estorno cancela os registros vinculados e devolve as quantidades
              ao estoque. O reembolso ao cliente é feito pelo meio de pagamento
              usado.
            </p>
          )}
          {hasFeature(c, "void") && (
            <button
              className="outline danger"
              disabled={busy}
              onClick={() => (confirm ? run("void") : set(true))}
            >
              {confirm ? "Confirmar estorno" : "Estornar venda"}
            </button>
          )}
        </>
      )}
      {(!s.operator ||
        s.operator.rights.includes(
          kind === "stock"
            ? "stockEdit"
            : kind === "finance"
              ? "financeEdit"
              : "records",
        )) &&
        kind !== "till" &&
        kind !== "moves" &&
        kind !== "sales" &&
        (!e.sale || kind === "delivery" || kind === "kitchen") && (
          <footer className="actions">
            {(!statuses[kind] || e.status === "Arquivado") && (
              <button
                disabled={busy}
                className="outline"
                onClick={() => run("archive")}
              >
                <Archive />
                {e.status === "Arquivado" ? "Reativar" : "Arquivar"}
              </button>
            )}
            {e.status !== "Arquivado" && e.status !== "Cancelado" && (
              <button
                className="primary"
                onClick={() => show({ type: "form", kind, item: e })}
              >
                <Pencil />
                Editar
              </button>
            )}
          </footer>
        )}
    </Dialog>
  );
}
export function AskAI() {
  const { s } = useUI();
  const [answer, set] = useState(""),
    [busy, working] = useState(false);
  return (
    <>
      <div className="page-title">
        <h1>{label(s.org.config, "ai")}</h1>
      </div>
      <form
        className="card stack config-card"
        onSubmit={async (e) => {
          e.preventDefault();
          working(true);
          const prompt = new FormData(e.currentTarget).get("query");
          try {
            set(
              (
                await post<{ answer: string }>({
                  op: "ask",
                  id: s.org.id,
                  prompt,
                })
              ).answer,
            );
          } catch (e) {
            set((e as Error).message);
          } finally {
            working(false);
          }
        }}
      >
        <p>
          {s.hasAI
            ? "Consulte os totais dos últimos 30 dias. A pergunta e os indicadores permitidos serão enviados à OpenAI."
            : "Consultas de IA estão desativadas na homologação. Nenhum dado é enviado."}
        </p>
        <textarea
          required
          rows={4}
          name="query"
          placeholder="Como variou meu saldo no período?"
          disabled={!s.hasAI}
        />
        <button disabled={!s.hasAI || busy} className="primary">
          {busy ? <LoaderCircle className="spin" /> : <Sparkles />}Consultar
        </button>
        {answer && <p className="multiline">{answer}</p>}
      </form>
    </>
  );
}
