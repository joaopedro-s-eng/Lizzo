"use client";

import { useSalePricing } from "../checkout/sale-discount";
import { wholeUnit, quantityLimits } from "@lizzo/domain/inventory/units";
import { addToCart, cartError, productLine } from "@lizzo/domain/sales/cart";
import { useCharge } from "../checkout/payment-gate";
import { RegisterPick, registersOf } from "../cash-register/register-picker";
import { useState, type FormEvent } from "react";
import { Plus, ScanBarcode, Search, Trash2 } from "lucide-react";
import type { Entry, ItemLine } from "@lizzo/contracts/records/entry";
import { lineTotal } from "@lizzo/domain/sales/pricing";
import { currentTill } from "@lizzo/domain/finance/current-till";
import {
  methods,
  actions,
  personKinds,
} from "@lizzo/contracts/records/options";
import { formatMoney } from "@lizzo/domain/format/money";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { today } from "@lizzo/domain/format/dates";
import { useUI, type Body } from "../../shared/context/workspace";
import { Dialog, Footer } from "../../shared/ui/dialog";
import { Field, Select } from "../../shared/ui/fields";
import { EntryIcon } from "../../shared/ui/entry";
import { findProductByGtin, normalizeGtin } from "@lizzo/domain/inventory/gtin";
import ProductFields from "../inventory/product-fields";
import BarcodeCamera from "../inventory/barcode-camera";
import { cents } from "./amount";

import { StockFields, MovementFields } from "../inventory/stock-fields";
import { ContactFields } from "./contact-fields";
import { ServiceFields } from "./service-fields";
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
  const pricing = useSalePricing(cart);
  const amount = pricing.quote.total;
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
  const cartWarning =
    pricing.quote.error ||
    cart
      .map((line) => cartError(line, productMap.get(line.product), c.units))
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
    const result = addToCart(cart, row, productMap.get(row.product), c.units);
    setScanNotice(result.error);
    setCart(result.cart);
    search("");
  }
  function addProduct(i: Entry) {
    const quantity = wholeUnit(i.unit, c.units)
      ? 1
      : Math.min(1, i.quantity ?? 0);
    add(productLine(i, quantity));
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
    if (sell) Object.assign(entry, { lines: cart, ...pricing.fields });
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
              <ContactFields
                item={item}
                commission={kind === "staff" && can("commission")}
              />
            </>
          )}
          {stock && (
            <StockFields
              item={item}
              value={value}
              category={!retail && category}
              photo={photo}
              setPhoto={setPhoto}
              choices={choices}
            />
          )}
          {moves && <MovementFields item={item} choices={choices} />}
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
                      {...quantityLimits(
                        productMap.get(line.product)?.unit,
                        c.units,
                      )}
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
                {pricing.control}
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
              <ServiceFields
                kind={kind}
                item={item}
                employee={employee}
                value={value}
              />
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
