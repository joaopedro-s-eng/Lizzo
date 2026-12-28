"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  Apple,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Barcode,
  Camera,
  Check,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  CreditCard,
  FileText,
  Keyboard,
  Landmark,
  NotebookPen,
  PackageOpen,
  Plus,
  Printer,
  QrCode,
  ReceiptText,
  ScanLine,
  ShoppingBasket,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import {
  currentTill,
  formatMoney,
  hasFeature,
  lineTotal,
  methods,
  numeric,
  today,
  timestamp,
  uid,
  type Entry,
  type ItemLine,
} from "@/lib/business";
import {
  addToCart,
  asCents,
  cartError,
  lookupCode,
  normalizeSearch,
  productLine,
  validCpf,
} from "@/lib/checkout";
import { useUI } from "./ui";
import { RegisterPick, registersOf } from "./operators";
import BarcodeCamera from "./barcode-camera";
import "./checkout.css";

const steps = [
  "Início",
  "Informar CPF",
  "Efetuar compra",
  "Forma de pagamento",
  "Pagamento",
  "Finalização",
];
const icons = [
  QrCode,
  CreditCard,
  CreditCard,
  Banknote,
  Barcode,
  Landmark,
  NotebookPen,
];
type Props = { initialRegister?: string; item?: Entry };
type Receipt = {
  title: string;
  timestamp: string;
  store: string;
  register: string;
  total: number;
  change: number;
  paid: number | null;
  lines: ItemLine[];
  method: string;
  cpf: string;
  due: string;
};

function printReceipt(receipt: Receipt) {
  const page = window.open("", "_blank", "width=500,height=700");
  if (!page) return false;
  page.opener = null;
  page.document.title = "Comprovante de venda";
  const content = page.document.createElement("pre");
  content.style.cssText =
    "font:13px/1.55 monospace;white-space:pre-wrap;overflow-wrap:anywhere;max-width:72mm;margin:0 auto";
  content.textContent = [
    receipt.store,
    receipt.register,
    receipt.timestamp,
    receipt.title,
    "COMPROVANTE NÃO FISCAL",
    receipt.cpf && "CPF " + receipt.cpf,
    "–".repeat(30),
    ...receipt.lines.map(
      (l) =>
        l.name +
        "\n" +
        numeric(l.quantity) +
        " × " +
        formatMoney(l.price) +
        "   " +
        formatMoney(lineTotal(l.quantity, l.price)),
    ),
    "–".repeat(30),
    "TOTAL   " + formatMoney(receipt.total),
    receipt.method,
    receipt.paid !== null && "Recebido   " + formatMoney(receipt.paid),
    receipt.paid !== null && "Troco   " + formatMoney(receipt.change),
    receipt.due &&
      "A receber até " + receipt.due.split("-").reverse().join("/"),
  ]
    .filter(Boolean)
    .join("\n");
  page.document.body.appendChild(content);
  page.onafterprint = () => page.close();
  page.print();
  return true;
}

export default function Checkout(props: Props) {
  const [purchase, setPurchase] = useState({ index: 0, ...props });
  return (
    <Purchase
      key={purchase.index}
      initialRegister={purchase.initialRegister}
      item={purchase.item}
      restart={(id) =>
        setPurchase({ index: purchase.index + 1, initialRegister: id })
      }
    />
  );
}

function Purchase({
  initialRegister,
  item,
  restart,
}: Props & { restart: (id: string) => void }) {
  const { s, save, busy, show } = useUI();
  const c = s.org.config;
  const enabled = (k: string) => c.enabled.includes(k);
  const boxes = registersOf(s);
  const withTill = enabled("finance") && hasFeature(c, "till");
  const [registerId, chooseRegister] = useState(
    () =>
      initialRegister ??
      boxes.find((r) => currentTill(s.entries, r.id).open)?.id ??
      boxes[0]?.id ??
      "",
  );
  const box = boxes.find((r) => r.id === registerId);
  const canSeeTill = !s.operator || s.operator.rights.includes("till");
  const closed =
    withTill && canSeeTill && !currentTill(s.entries, registerId).open;
  const ready = !withTill || (!!box && !closed);
  const [fund, setFund] = useState("0,00");
  const [step, setStep] = useState(ready ? 2 : 0);
  const [help, setHelp] = useState(false);
  const [cpf, setCpf] = useState("");
  const [mask, setMask] = useState("");
  const [backFromCpf, returnTo] = useState(2);
  const [customer, setCustomer] = useState(
    item?.kind === "clients" ? item.id : "",
  );
  const [employee, setEmployee] = useState("");
  const [prefill] = useState(() =>
    item?.kind === "stock"
      ? addToCart([], productLine(item, Math.min(item.quantity ?? 1, 1)), item)
      : undefined,
  );
  const [cart, setCart] = useState<ItemLine[]>(() => prefill?.cart ?? []);
  const [error, warn] = useState(prefill?.error ?? "");
  const [method, setMethod] = useState("");
  const [due, setDue] = useState("");
  const [received, setReceived] = useState("");
  const [receipt, setReceipt] = useState<Receipt>();
  const [request] = useState(uid);
  const modal = useRef<HTMLDialogElement>(null);
  const reader = useRef<HTMLInputElement>(null);
  const [entryMode, setMode] = useState<Mode>(
    enabled("stock") ? "catalog" : "manual",
  );

  const active = useMemo(
    () => s.entries.filter((e) => e.status !== "Arquivado"),
    [s.entries],
  );
  const products = useMemo(
    () => active.filter((e) => e.kind === "stock"),
    [active],
  );
  const stock = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );
  const total = cart.reduce(
    (sum, line) => sum + lineTotal(line.quantity, line.price),
    0,
  );
  const invalid =
    cart
      .map((line) => cartError(line, stock.get(line.product)))
      .find(Boolean) ||
    (total > 99999999999 ? "O valor excede o limite por venda." : "");
  const credit = method === "Fiado";
  const paid = method === "Dinheiro" ? asCents(received) : null;
  const change = (paid ?? 0) - total;
  const cannotPay =
    !ready ||
    !cart.length ||
    !!invalid ||
    !method ||
    (credit && (!customer || !due || due < today())) ||
    (method === "Dinheiro" && (paid === null || change < 0));

  useEffect(() => {
    const node = modal.current!;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    if (modal.current) modal.current.scrollTop = 0;
    if (step === 2) reader.current?.focus({ preventScroll: true });
    else modal.current?.querySelector<HTMLElement>("[data-initial]")?.focus();
  }, [step, entryMode]);
  function go(target: number) {
    if (busy || receipt) return;
    warn("");
    if (target !== 1) setCpf("");
    if (target === 1) returnTo(step === 4 ? 4 : 2);
    setStep(target);
  }
  function close() {
    if (
      !busy &&
      (receipt ||
        !cart.length ||
        window.confirm(
          "Sair da frente de caixa e descartar os itens desta compra?",
        ))
    )
      show(null);
  }
  function readMode(mode: typeof entryMode) {
    if (!enabled("stock")) return;
    setMode(mode);
    warn("");
    if (step !== 2) go(2);
    reader.current?.focus();
    reader.current?.select();
  }
  function checkout() {
    if (!ready) return go(0);
    if (!cart.length || invalid)
      return warn(invalid || "Inclua um item antes de continuar.");
    go(3);
  }
  function keys(e: KeyboardEvent<HTMLDialogElement>) {
    if (busy || receipt || e.altKey || e.metaKey || e.ctrlKey) return;
    if (step === 2 && e.key === "F2") {
      e.preventDefault();
      readMode("catalog");
    }
    if ((step === 2 || step === 4) && e.key === "F4") {
      e.preventDefault();
      go(1);
    }
    if (step === 2 && e.key === "F8") {
      e.preventDefault();
      checkout();
    }
  }
  function add(line: ItemLine) {
    const result = addToCart(cart, line, stock.get(line.product));
    warn(result.error);
    if (result.error) return false;
    setCart(result.cart);
    return true;
  }
  async function start() {
    if (!box && withTill) return;
    if (closed) {
      const amount = asCents(fund);
      if (amount === null) return warn("Informe o valor de abertura em reais.");
      try {
        await save(
          "till",
          {
            entry: { kind: "finance", category: "Abertura", amount },
            registerId,
          },
          "",
          false,
        );
      } catch {
        return;
      }
    }
    go(2);
  }
  async function complete() {
    if (cannotPay || busy || receipt) return;
    warn("");
    try {
      const next = await save(
        "sell",
        {
          request,
          checkout: true,
          cashReceived: paid ?? undefined,
          registerId,
          entry: {
            kind: "sales",
            lines: cart,
            customer,
            employee,
            method,
            status: credit ? "Pendente" : "Pago",
            due: credit ? due : undefined,
          },
        },
        "",
        false,
      );
      const sale = next.entries.find(
        (e) => e.kind === "sales" && e.checkoutRequest === request,
      );
      if (!sale?.lines) {
        warn(
          "Confira a venda no histórico antes de continuar. Não foi possível recuperar o comprovante.",
        );
        return;
      }
      setReceipt({
        title: sale.name,
        store: c.name,
        register: sale.registerName ?? "",
        timestamp: timestamp(sale.created),
        method: sale.method ?? method,
        lines: sale.lines,
        cpf: mask,
        paid: sale.cashReceived ?? null,
        change: (sale.cashReceived ?? sale.amount) - sale.amount,
        total: sale.amount,
        due: sale.credit ? (sale.due ?? "") : "",
      });
      setStep(5);
    } catch {
      /* O erro da API aparece no cabeçalho do diálogo. */
    }
  }
  const atSale = step === 2;
  const back = () => go(step === 1 ? backFromCpf : step === 2 ? 0 : step - 1);
  return (
    <dialog
      className="frontdesk"
      ref={modal}
      aria-label="Frente de caixa"
      onKeyDown={keys}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header className="dialog-head fd-head">
        <div className="fd-brand">
          <span>
            <ScanLine />
          </span>
          <div>
            <h2>Frente de caixa</h2>
            <small>
              {withTill ? (box?.name ?? "Selecione um caixa") : c.name}
            </small>
          </div>
        </div>
        <button
          className="fd-help"
          aria-expanded={help}
          onClick={() => setHelp(!help)}
        >
          <CircleHelp /> Ajuda
        </button>
        <button
          className="icon"
          aria-label="Fechar frente de caixa"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
      </header>
      {help && (
        <aside className="fd-help-text">
          <strong>Atalhos da compra</strong> Use o leitor como teclado ou digite
          um código e pressione Enter. F2 volta ao leitor, F4 informa o CPF e F8
          leva ao pagamento. Para produtos pesados, informe a quantidade em kg
          antes de incluir. A venda só é registrada ao confirmar.
        </aside>
      )}
      <nav className="fd-steps" aria-label="Etapas da venda">
        {steps.map((label, i) => (
          <button
            key={label}
            aria-label={label}
            aria-current={i === step ? "step" : undefined}
            className={i < step && (i !== 1 || mask) ? "fd-complete" : ""}
            disabled={busy || !!receipt || i >= step || (i === 1 && !ready)}
            onClick={() => go(i)}
          >
            <span>{i < step && (i !== 1 || mask) ? <Check /> : i + 1}</span>
            <b>{label}</b>
          </button>
        ))}
      </nav>
      <div className="fd-center" key={step}>
        {step === 0 ? (
          <section className="fd-form">
            <div className="fd-intro">
              <ScanLine />
              <h2>Iniciar atendimento</h2>
              <p>{c.name}</p>
            </div>
            {withTill && (
              <RegisterPick
                value={registerId}
                onChange={(id) => {
                  chooseRegister(id);
                  warn("");
                }}
                info={canSeeTill}
              />
            )}
            {closed &&
              box &&
              (s.operator && !s.operator.rights.includes("open") ? (
                <p className="error">
                  Peça a um responsável que abra este caixa.
                </p>
              ) : (
                <label>
                  Fundo de caixa (R$)
                  <input
                    data-initial
                    inputMode="decimal"
                    value={fund}
                    onChange={(e) => setFund(e.target.value)}
                  />
                </label>
              ))}
            <button
              className="primary"
              data-initial
              disabled={
                busy ||
                (withTill && !box) ||
                !!(closed && s.operator && !s.operator.rights.includes("open"))
              }
              onClick={start}
            >
              {closed ? "Abrir caixa" : "Continuar compra"}
              <ArrowRight />
            </button>
          </section>
        ) : step === 1 ? (
          <form
            className="fd-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!validCpf(cpf)) return warn("Confira os 11 dígitos do CPF.");
              setMask("***.***.***-" + cpf.replace(/\D/g, "").slice(-2));
              go(backFromCpf);
            }}
          >
            <div className="fd-intro">
              <UserRound />
              <h2>CPF no comprovante</h2>
              <p>
                Opcional. Só os dois últimos dígitos aparecem no comprovante não
                fiscal. O CPF não é enviado nem salvo.
              </p>
            </div>
            <label>
              CPF
              <input
                data-initial
                autoComplete="off"
                inputMode="numeric"
                maxLength={14}
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(e) => setCpf(e.target.value)}
              />
            </label>
            <button className="primary" type="submit">
              Confirmar CPF
              <ArrowRight />
            </button>
            <button
              type="button"
              className="outline"
              onClick={() => {
                setMask("");
                go(backFromCpf);
              }}
            >
              Continuar sem CPF
            </button>
          </form>
        ) : step === 5 && receipt ? (
          <section className="fd-form fd-done">
            <div className="fd-intro">
              <CircleCheck />
              <h2>
                {receipt.due ? "Venda a prazo registrada" : "Venda finalizada"}
              </h2>
              <p>
                {receipt.title} · {receipt.method}
              </p>
            </div>
            <strong>{formatMoney(receipt.total)}</strong>
            {receipt.paid !== null && (
              <p>
                Troco <b>{formatMoney(receipt.change)}</b>
              </p>
            )}
            {receipt.due && (
              <p>Vencimento em {receipt.due.split("-").reverse().join("/")}</p>
            )}
            {receipt.cpf && <small>CPF {receipt.cpf}</small>}
            <button
              className="primary"
              data-initial
              onClick={() => restart(registerId)}
            >
              Nova compra <ArrowRight />
            </button>
            <button
              className="outline"
              onClick={() => {
                if (!printReceipt(receipt))
                  warn("Permita a abertura da janela para imprimir.");
              }}
            >
              <Printer />
              Imprimir comprovante
            </button>
            <small>Documento não fiscal</small>
          </section>
        ) : (
          <div className="fd-grid">
            <Basket
              cart={cart}
              stock={stock}
              total={total}
              editable={atSale}
              update={(rows) => {
                warn("");
                setCart(rows);
              }}
            />
            {atSale ? (
              <Reader
                key={entryMode}
                mode={entryMode}
                changeMode={setMode}
                products={products}
                reader={reader}
                add={add}
                warn={warn}
                cart={cart}
              />
            ) : step === 3 ? (
              <section className="fd-pane fd-pay">
                <h2>Como o cliente vai pagar?</h2>
                <div className="fd-methods">
                  {[
                    ...methods,
                    ...(enabled("clients") && enabled("finance")
                      ? ["Fiado"]
                      : []),
                  ].map((m, i) => {
                    const Icon = icons[i] ?? FileText;
                    return (
                      <button
                        key={m}
                        className="outline"
                        data-initial={i === 0 ? true : undefined}
                        onClick={() => {
                          setMethod(m);
                          setReceived("");
                          go(4);
                        }}
                      >
                        <Icon />
                        {m}
                        <ChevronRight />
                      </button>
                    );
                  })}
                </div>
                <p>
                  Registre o pagamento após conferir o recebimento. O Lizzo não
                  efetua a cobrança bancária.
                </p>
              </section>
            ) : (
              <section className="fd-pane fd-pay">
                <div className="flex between">
                  <h2>{method}</h2>
                  <button
                    className="outline"
                    disabled={busy}
                    onClick={() => go(3)}
                  >
                    Alterar
                  </button>
                </div>
                {method === "Dinheiro" && (
                  <>
                    <label>
                      Valor recebido (R$)
                      <input
                        data-initial
                        inputMode="decimal"
                        placeholder="0,00"
                        value={received}
                        disabled={busy}
                        onChange={(e) => setReceived(e.target.value)}
                      />
                    </label>
                    <div className="flex between wrap">
                      <button
                        className="outline"
                        disabled={busy}
                        onClick={() =>
                          setReceived(
                            (total / 100).toFixed(2).replace(".", ","),
                          )
                        }
                      >
                        Valor exato
                      </button>
                      {paid === null ? (
                        received && (
                          <span className="error">Valor inválido</span>
                        )
                      ) : (
                        <strong>
                          {change < 0 ? "Faltam " : "Troco "}
                          {formatMoney(Math.abs(change))}
                        </strong>
                      )}
                    </div>
                  </>
                )}
                {enabled("clients") && (
                  <label>
                    Cliente{credit ? " (obrigatório)" : ""}
                    <select
                      value={customer}
                      disabled={busy}
                      onChange={(e) => setCustomer(e.target.value)}
                    >
                      <option value="">
                        {credit
                          ? "Selecione um cliente"
                          : "Consumidor não identificado"}
                      </option>
                      {active
                        .filter((e) => e.kind === "clients")
                        .map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {credit && (
                  <label>
                    Vencimento
                    <input
                      type="date"
                      min={today()}
                      value={due}
                      disabled={busy}
                      onChange={(e) => setDue(e.target.value)}
                    />
                  </label>
                )}
                {enabled("staff") && (
                  <label>
                    Vendedor
                    <select
                      value={employee}
                      disabled={busy}
                      onChange={(e) => setEmployee(e.target.value)}
                    >
                      <option value="">Sem vendedor</option>
                      {active
                        .filter((e) => e.kind === "staff")
                        .map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <button
                  className="fd-cpf"
                  disabled={busy}
                  onClick={() => go(1)}
                >
                  <UserRound />
                  {mask || "Informar CPF"}
                  <ChevronRight />
                </button>
                <p>
                  {credit
                    ? "O valor ficará em aberto no Financeiro."
                    : "Confirme somente após receber o pagamento. Esta ação registra a venda e não realiza uma cobrança."}
                </p>
              </section>
            )}
          </div>
        )}
      </div>
      {(error || (!receipt && invalid)) && (
        <div className="fd-alert" role="alert">
          {error || invalid}
        </div>
      )}
      <footer className="fd-footer">
        <button
          className="outline"
          disabled={busy}
          onClick={step === 0 || receipt ? close : back}
        >
          <ArrowLeft />
          {step === 0 || receipt ? "Fechar" : "Voltar"}
        </button>
        {atSale && (
          <>
            {enabled("stock") && (
              <>
                <button
                  className="outline"
                  aria-label="Frutas, legumes e verduras"
                  aria-pressed={entryMode === "produce"}
                  onClick={() =>
                    readMode(entryMode === "produce" ? "catalog" : "produce")
                  }
                >
                  <Apple />
                  Hortifrúti
                </button>
                <button className="outline" onClick={() => readMode("catalog")}>
                  <Keyboard />
                  Digitar código <kbd>F2</kbd>
                </button>
              </>
            )}
            <button className="outline" onClick={() => go(1)}>
              <UserRound />
              {mask || "Informar CPF"} <kbd>F4</kbd>
            </button>
            <button
              className="primary"
              disabled={!cart.length || !!invalid || busy}
              onClick={checkout}
            >
              Finalizar compra{" "}
              <span className="fd-compact-total">{formatMoney(total)}</span>{" "}
              <kbd>F8</kbd>
              <ArrowRight />
            </button>
          </>
        )}
        {step === 4 && (
          <button
            className="primary"
            disabled={busy || cannotPay}
            onClick={complete}
          >
            <Check />
            {busy
              ? "Registrando…"
              : credit
                ? "Confirmar fiado"
                : "Confirmar venda"}{" "}
            · {formatMoney(total)}
          </button>
        )}
      </footer>
    </dialog>
  );
}

function Basket({
  cart,
  stock,
  total,
  editable,
  update,
}: {
  cart: ItemLine[];
  stock: Map<string, Entry>;
  total: number;
  editable: boolean;
  update: (rows: ItemLine[]) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [cart.length]);
  return (
    <section className="fd-pane fd-basket">
      <div className="fd-title">
        <ReceiptText />
        <h2>Seus itens</h2>
        <span>
          {cart.length} {cart.length === 1 ? "item" : "itens"}
        </span>
      </div>
      <div className="fd-list" ref={list}>
        <table>
          <thead>
            <tr>
              <th>Produto</th>
              <th>Qtd.</th>
              <th>Vlr. unit.</th>
              <th>Total</th>
              {editable && <th aria-label="Ações" />}
            </tr>
          </thead>
          <tbody>
            {cart.map((line, i) => {
              const unit = stock.get(line.product)?.unit;
              return (
                <tr key={line.product || i}>
                  <td>
                    <b>{line.name}</b>
                    <small>{unit || "Avulso"}</small>
                  </td>
                  <td>
                    {editable ? (
                      <input
                        type="number"
                        aria-label={"Quantidade de " + line.name}
                        min={unit === "un" ? 1 : 0.001}
                        step={unit === "un" ? 1 : 0.001}
                        value={line.quantity || ""}
                        onChange={(e) =>
                          update(
                            cart.map((l, j) =>
                              j === i
                                ? {
                                    ...l,
                                    quantity: e.target.valueAsNumber || 0,
                                  }
                                : l,
                            ),
                          )
                        }
                      />
                    ) : (
                      numeric(line.quantity)
                    )}
                  </td>
                  <td>{formatMoney(line.price)}</td>
                  <td>
                    <b>{formatMoney(lineTotal(line.quantity, line.price))}</b>
                  </td>
                  {editable && (
                    <td>
                      <button
                        className="icon"
                        aria-label={"Retirar " + line.name}
                        onClick={() => update(cart.filter((_, j) => j !== i))}
                      >
                        <Trash2 />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {!cart.length && (
          <div className="fd-empty">
            <ShoppingBasket />
            <strong>Sua cesta está vazia</strong>
            <span>Leia o código ou selecione um produto.</span>
          </div>
        )}
      </div>
      <div className="fd-total" aria-live="polite">
        <span>Total da compra</span>
        <strong>{formatMoney(total)}</strong>
      </div>
    </section>
  );
}

type Mode = "catalog" | "produce" | "manual";
function Reader({
  mode,
  changeMode,
  products,
  reader,
  add,
  warn,
  cart,
}: {
  mode: Mode;
  changeMode: (mode: Mode) => void;
  products: Entry[];
  reader: React.RefObject<HTMLInputElement | null>;
  add: (line: ItemLine) => boolean;
  warn: (reason: string) => void;
  cart: ItemLine[];
}) {
  const { s } = useUI();
  const [query, setQuery] = useState("");
  const [qty, setQty] = useState("1");
  const [amount, setAmount] = useState("");
  const [camera, setCamera] = useState(false);
  const [last, setLast] = useState<ItemLine>();
  const manual = mode === "manual";
  const produce = mode === "produce";
  const catalog = s.org.config.enabled.includes("stock");
  const search = normalizeSearch(query);
  const available = (p: Entry) =>
    Math.max(
      0,
      (p.quantity ?? 0) - (cart.find((l) => l.product === p.id)?.quantity ?? 0),
    );
  const matches = useMemo(
    () =>
      products.filter(
        (p) =>
          (!produce ||
            /horti|fruta|verdura|legume|flv/.test(
              normalizeSearch(p.category),
            )) &&
          (!search ||
            normalizeSearch(
              [p.name, p.sku, p.gtin, p.category].join(" "),
            ).includes(search)),
      ),
    [produce, products, search],
  );
  function include(p?: Entry) {
    const quantity = /^\d+(?:[.,]\d{1,3})?$/.test(qty.trim())
      ? Number(qty.replace(",", "."))
      : NaN;
    if (!p && !query.trim()) return warn("Informe o nome do item.");
    const line = p
      ? productLine(p, quantity)
      : {
          product: "",
          name: query.trim(),
          category: "Avulso",
          quantity,
          price: asCents(amount) ?? 0,
        };
    if (add(line)) {
      setLast(line);
      setQuery("");
      setQty("1");
      setAmount("");
    }
    reader.current?.focus();
    reader.current?.select();
  }
  function read(value: string) {
    setCamera(false);
    const exact = lookupCode(products, value);
    if (exact.length === 1) return include(exact[0]);
    if (
      !exact.length &&
      value.trim() &&
      normalizeSearch(value) === search &&
      matches.length === 1 &&
      normalizeSearch(matches[0].name) === search
    )
      return include(matches[0]);
    setQuery(value);
    warn(
      exact.length
        ? "Código ambíguo. Escolha o produto na lista."
        : "Código não encontrado. Verifique o SKU ou selecione um produto.",
    );
    reader.current?.focus();
    reader.current?.select();
  }
  const selected =
    last && cart.some((l) => l.product === last.product && l.name === last.name)
      ? last
      : cart.at(-1);
  return (
    <section className="fd-pane fd-reader">
      <div className="fd-prompt">
        <ScanLine />
        <h2>
          {manual
            ? "Adicionar item avulso"
            : produce
              ? "Frutas, legumes e verduras"
              : "Passe o item pelo leitor"}
        </h2>
        {catalog && (
          <button
            onClick={() => {
              warn("");
              changeMode(manual || produce ? "catalog" : "manual");
            }}
          >
            {manual || produce ? "Catálogo" : "Avulso"}
          </button>
        )}
      </div>
      <form
        className="fd-scan"
        onSubmit={(e) => {
          e.preventDefault();
          if (manual) include();
          else read(query);
        }}
      >
        <label>
          {manual ? "Nome do item" : "Código de barras, SKU ou produto"}
          <input
            ref={reader}
            placeholder={
              manual
                ? "Ex. Serviço de montagem"
                : "Leia, digite ou busque pelo nome"
            }
            autoComplete="off"
            maxLength={120}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              warn("");
            }}
          />
        </label>
        <label>
          Qtd.
          <input
            inputMode="decimal"
            aria-label="Quantidade a incluir"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
        {manual && (
          <label className="fd-price">
            Preço unitário (R$)
            <input
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
        )}
        {!manual && hasFeature(s.org.config, "barcode") && (
          <button
            type="button"
            className="outline"
            aria-label="Ler com câmera"
            aria-pressed={camera}
            onClick={() => setCamera(!camera)}
          >
            <Camera />
          </button>
        )}
        <button
          type="submit"
          className="primary"
          aria-label={manual ? "Incluir avulso" : "Incluir por código"}
        >
          <Plus />
        </button>
      </form>
      {camera && (
        <BarcodeCamera
          allowSku
          onRead={read}
          onClose={() => {
            setCamera(false);
            reader.current?.focus();
          }}
        />
      )}
      {!manual && !camera && (
        <div className="fd-results">
          <small>
            {produce ? "Hortifrúti" : search ? "Resultados" : "Produtos"} ·{" "}
            {matches.length}
          </small>
          {matches.slice(0, 40).map((p) => (
            <button
              key={p.id}
              onClick={() => include(p)}
              disabled={available(p) <= 0}
            >
              <span>
                <b>{p.name}</b>
                <small>
                  {[
                    p.sku || p.gtin,
                    numeric(available(p)) + " " + (p.unit || "un") + " livres",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </span>
              <b>{formatMoney(p.amount)}</b>
              <Plus />
            </button>
          ))}
          {matches.length > 40 && (
            <p>Refine a busca para localizar outros produtos.</p>
          )}
          {!matches.length && (
            <div className="fd-empty">
              <PackageOpen />
              {produce
                ? "Nenhum produto nesta seleção."
                : "Nenhum produto encontrado."}
              {produce && (
                <button type="button" onClick={() => changeMode("catalog")}>
                  Ver todos os produtos
                </button>
              )}
            </div>
          )}
        </div>
      )}
      <div className="fd-last" role="status">
        <div>
          <small>Último produto</small>
          <strong>{selected?.name ?? "Aguardando leitura"}</strong>
        </div>
        <div>
          <small>Preço unitário</small>
          <strong>{formatMoney(selected?.price ?? 0)}</strong>
        </div>
      </div>
    </section>
  );
}
