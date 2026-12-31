"use client";

import { quantityLimits } from "@lizzo/domain/inventory/units";
import { unitKey } from "@lizzo/contracts/inventory/units";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Entry } from "@lizzo/contracts/records/entry";
import { formatMoney } from "@lizzo/domain/format/money";
import { lineTotal } from "@lizzo/domain/sales/pricing";
import { findProductByGtin, normalizeGtin } from "@lizzo/domain/inventory/gtin";
import { Dialog, Footer } from "../../shared/ui/dialog";
import { useUI } from "../../shared/context/workspace";
import "./receive.css";

const blank = (product = "") => ({
  product,
  quantity: "",
  cost: "",
  description: "",
  unit: "",
});
// Arredonda pela terceira casa decimal do XML antes de converter para centavos.
function invoiceCost(value: string) {
  if (!/^\d+(?:\.\d+)?$/.test(value)) return "";
  const [whole, fraction = ""] = value.split(".");
  const cents =
    Number(whole) * 100 +
    Number(fraction.padEnd(2, "0").slice(0, 2)) +
    (Number(fraction[2]) >= 5 ? 1 : 0);
  return Number.isSafeInteger(cents) ? (cents / 100).toFixed(2) : "";
}

function parseInvoice(xml: string, products: Entry[]) {
  if (/<!DOCTYPE/i.test(xml)) throw Error("XML inválido.");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const info = doc.getElementsByTagNameNS("*", "infNFe");
  if (doc.querySelector("parsererror") || info.length !== 1)
    throw Error("Use o XML de uma única NF-e.");
  const read = (el: Element, key: string) =>
    el.getElementsByTagNameNS("*", key)[0]?.textContent?.trim() || "";
  const ref = info[0].getAttribute("Id")?.replace(/^NFe/, "");
  if (!ref || !/^\d{44}$/.test(ref)) throw Error("Chave da NF-e inválida.");
  const items = info[0].getElementsByTagNameNS("*", "det");
  if (!items.length || items.length > 100)
    throw Error("A entrada aceita de 1 a 100 itens.");
  const lines = Array.from(items).map((node) => {
    const prod = node.getElementsByTagNameNS("*", "prod")[0];
    if (!prod) throw Error("Item sem dados de produto.");
    const gtin = normalizeGtin(read(prod, "cEAN"));
    const sku = read(prod, "cProd");
    const match = gtin
      ? findProductByGtin(products, gtin)
      : products.find((e) => sku && e.sku?.toLowerCase() === sku.toLowerCase());
    const unit = read(prod, "uCom");
    const quantity = read(prod, "qCom");
    const cost = read(prod, "vUnCom");
    const compatible = match && unitKey(match.unit ?? "un") === unitKey(unit);
    return {
      product: match?.id || "",
      unit,
      description: [
        sku,
        read(prod, "xProd"),
        quantity + " " + unit,
        cost && "R$ " + cost.replace(".", ","),
      ]
        .filter(Boolean)
        .join(" · "),
      quantity:
        compatible && /^\d+(?:\.\d+)?$/.test(quantity)
          ? String(Number(quantity))
          : "",
      cost: compatible ? invoiceCost(cost) : "",
    };
  });
  return { ref, lines };
}

export function ReceiveDialog({ item }: { item?: Entry }) {
  const { s, save, show } = useUI();
  const products = s.entries.filter(
    (e) => e.kind === "stock" && e.status !== "Arquivado",
  );
  const [lines, setLines] = useState([blank(item?.id)]);
  const [reading, setReading] = useState(false);
  const [documentNo, setRef] = useState(""),
    [error, setError] = useState(""),
    [imported, setImported] = useState(false);
  const change = (index: number, patch: Partial<ReturnType<typeof blank>>) =>
    setLines(lines.map((l, i) => (index === i ? { ...l, ...patch } : l)));
  const receipt = lines.map((l) => ({
    product: l.product,
    quantity: Number(l.quantity),
    cost: l.cost ? Math.round(Number(l.cost) * 100) : undefined,
  }));
  const costs = new Map(products.map((p) => [p.id, p.cost ?? 0]));
  const previousCosts = receipt.map((line) => {
    const previous = costs.get(line.product) ?? 0;
    if (line.cost !== undefined) costs.set(line.product, line.cost);
    return previous;
  });
  const total = receipt.reduce(
    (sum, line, i) =>
      sum + lineTotal(line.quantity, line.cost ?? previousCosts[i]),
    0,
  );
  return (
    <Dialog title="Entrada de mercadorias" wide>
      {!products.length ? (
        <button
          className="primary"
          onClick={() => show({ type: "form", kind: "stock" })}
        >
          Cadastrar primeiro produto
        </button>
      ) : (
        <form
          className="receipt-stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (reading || error) return;
            save(
              "receive",
              {
                entry: {
                  kind: "moves",
                  documentNo,
                  receipt,
                  notes: new FormData(e.currentTarget).get("notes"),
                },
              },
              "Estoque atualizado.",
            ).catch(() => {});
          }}
        >
          <p>
            Preencha os itens ou importe um XML de NF-e para substituir a lista.
            Confira produtos, unidades e custos antes de confirmar.
          </p>
          <label>
            Importar NF-e (XML, até 3 MB)
            <input
              type="file"
              accept=".xml"
              disabled={reading}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setReading(true);
                try {
                  if (file.size > 3000000)
                    throw Error("Arquivo maior que 3 MB.");
                  const invoice = parseInvoice(await file.text(), products);
                  setLines(invoice.lines);
                  setRef(invoice.ref);
                  setImported(true);
                  setError("");
                } catch (err) {
                  setError((err as Error).message);
                } finally {
                  setReading(false);
                }
              }}
            />
          </label>
          {error && (
            <div role="alert" className="error">
              {error}{" "}
              <button
                type="button"
                className="text-link"
                onClick={() => setError("")}
              >
                Voltar à revisão
              </button>
            </div>
          )}
          <label>
            Documento {imported ? "· chave da NF-e" : "· opcional"}
            <input
              placeholder="Fornecedor e número do pedido"
              value={documentNo}
              maxLength={100}
              readOnly={imported}
              onChange={(e) => setRef(e.target.value)}
            />
          </label>
          <div className="receipt-scroll">
            {lines.map((l, i) => {
              const product = products.find((e) => e.id === l.product);
              return (
                <div className="receipt-line" key={i}>
                  {l.description && <small>{l.description}</small>}
                  <label>
                    Produto {i + 1}
                    <select
                      required
                      value={l.product}
                      onChange={(e) => {
                        const id = e.target.value;
                        change(i, {
                          product: id,
                          ...(imported ? { quantity: "", cost: "" } : {}),
                        });
                      }}
                    >
                      <option value="">Selecione o produto</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {products.some((v) => v.parentId === p.id)
                            ? " · Geral"
                            : ""}
                          {p.sku ? " · " + p.sku : ""} ({p.quantity} {p.unit})
                        </option>
                      ))}
                    </select>
                  </label>
                  {imported &&
                    product &&
                    unitKey(product.unit ?? "un") !== unitKey(l.unit) && (
                      <small role="status">
                        Unidade diferente da nota. Converta a quantidade e o
                        custo para {product.unit}.
                      </small>
                    )}
                  <div className="receipt-pair">
                    <label>
                      Quantidade {product?.unit}
                      <input
                        required
                        type="number"
                        {...quantityLimits(product?.unit, s.org.config.units)}
                        value={l.quantity}
                        onChange={(e) =>
                          change(i, { quantity: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Custo unitário (R$)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder={(previousCosts[i] / 100).toFixed(2)}
                        value={l.cost}
                        onChange={(e) => change(i, { cost: e.target.value })}
                      />
                    </label>
                  </div>
                  {!imported && lines.length > 1 && (
                    <button
                      type="button"
                      className="text-link danger"
                      onClick={() => setLines(lines.filter((_, k) => k !== i))}
                    >
                      <Trash2 />
                      Remover item
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {!imported && lines.length < 100 && (
            <button
              className="outline"
              type="button"
              onClick={() => setLines([...lines, blank()])}
            >
              <Plus />
              Adicionar item
            </button>
          )}
          <label>
            Observações
            <input name="notes" maxLength={500} />
          </label>
          <small>
            O custo informado substitui o custo atual do produto. Em branco,
            mantém o atual. A entrada não gera conta a pagar.
          </small>
          <div className="flex between">
            <b>{lines.length} item(ns)</b>
            <strong>{formatMoney(total)}</strong>
          </div>
          <Footer action="Confirmar entrada" disabled={!!error || reading} />
        </form>
      )}
    </Dialog>
  );
}
