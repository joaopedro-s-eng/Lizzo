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
  Check,
  ChevronRight,
  CircleHelp,
  CreditCard,
  FileText,
  Keyboard,
  Landmark,
  NotebookPen,
  QrCode,
  ScanLine,
  UserRound,
  X,
} from "lucide-react";
import { currentTill } from "@lizzo/domain/finance/current-till";
import { formatMoney } from "@lizzo/domain/format/money";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { methods } from "@lizzo/contracts/records/options";
import { today } from "@lizzo/domain/format/dates";
import { uid } from "@lizzo/domain/records/identity";
import type { Entry, ItemLine } from "@lizzo/contracts/records/entry";
import {
  addToCart,
  asCents,
  cartError,
  productLine,
} from "@lizzo/domain/sales/cart";
import { useSalePricing } from "./sale-discount";
import { useUI, type Result } from "../../shared/context/workspace";
import { useCharge } from "./payment-gate";
import { RegisterPick, registersOf } from "../cash-register/register-picker";
import { Basket } from "./basket";
import { type Mode, Reader } from "./reader";
import "./checkout.css";

import { CpfStep } from "./cpf-step";
import { ReceiptStep } from "./receipt-step";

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
      ? addToCart(
          [],
          productLine(item, Math.min(item.quantity ?? 1, 1)),
          item,
          c.units,
        )
      : undefined,
  );
  const [cart, setCart] = useState<ItemLine[]>(() => prefill?.cart ?? []);
  const [error, warn] = useState(prefill?.error ?? "");
  const [method, setMethod] = useState("");
  const [due, setDue] = useState("");
  const [received, setReceived] = useState("");
  const [receipt, setReceipt] = useState<Entry>();
  const { charge, prompt } = useCharge();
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
  const pricing = useSalePricing(cart, !!mask);
  const { total } = pricing.quote;
  const invalid =
    cart
      .map((line) => cartError(line, stock.get(line.product), c.units))
      .find(Boolean) ||
    pricing.quote.error ||
    "";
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
    const result = addToCart(cart, line, stock.get(line.product), c.units);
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
  function finish(next: Result, key: string) {
    const sale = next.entries.find(
      (e) => e.kind === "sales" && e.checkoutRequest === key,
    );
    if (!sale?.lines) {
      warn("Confira a venda no histórico antes de continuar.");
      return;
    }
    setReceipt(sale);
    setStep(5);
  }
  async function complete() {
    if (cannotPay || busy || receipt) return;
    warn("");
    const body = {
      checkout: true,
      registerId,
      entry: {
        kind: "sales",
        lines: cart,
        ...pricing.fields,
        customer,
        employee,
        method,
        status: credit ? "Pendente" : "Pago",
        due: credit ? due : undefined,
      },
    };
    if (!credit && method !== "Dinheiro")
      return charge({ op: "sell", body, amount: total, method, done: finish });
    try {
      finish(
        await save(
          "sell",
          { ...body, request, cashReceived: paid ?? undefined },
          "",
          false,
        ),
        request,
      );
    } catch {
      /* O servidor mostra o erro no cabeçalho. */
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
          <CpfStep
            cpf={cpf}
            setCpf={setCpf}
            warn={warn}
            done={(value) => {
              setMask(value);
              go(backFromCpf);
            }}
          />
        ) : step === 5 && receipt ? (
          <ReceiptStep
            receipt={receipt}
            mask={mask}
            restart={() => restart(registerId)}
            warn={warn}
          />
        ) : (
          <div className="fd-grid">
            <Basket
              cart={cart}
              stock={stock}
              total={total}
              discount={
                atSale
                  ? pricing.control
                  : pricing.quote.discount && (
                      <div className="discount-bar">
                        Desconto · −{" "}
                        {formatMoney(pricing.quote.discount.amount)}
                      </div>
                    )
              }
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
                <p>O comprovante só fica disponível depois da quitação.</p>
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
                        {credit ? "Selecione um cliente" : "Consumidor final"}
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
                      <option value="">Operador da venda</option>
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
                    : method === "Pix"
                      ? "Gere o QR Code e aguarde a confirmação do banco."
                      : method === "Dinheiro"
                        ? "Conte o dinheiro antes de confirmar a venda."
                        : "Informe a referência após conferir o pagamento no terminal ou extrato."}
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
                ? "Registrar fiado"
                : method === "Pix"
                  ? "Gerar QR Code"
                  : method === "Dinheiro"
                    ? "Confirmar venda"
                    : "Verificar pagamento"}{" "}
            · {formatMoney(total)}
          </button>
        )}
      </footer>
      {prompt}
    </dialog>
  );
}
