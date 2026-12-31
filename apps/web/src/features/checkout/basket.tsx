"use client";

import { useEffect, useRef } from "react";
import { ReceiptText, ShoppingBasket, Trash2 } from "lucide-react";
import { formatMoney, numeric } from "@lizzo/domain/format/money";
import { lineTotal } from "@lizzo/domain/sales/pricing";
import type { Entry, ItemLine } from "@lizzo/contracts/records/entry";
import { quantityLimits } from "@lizzo/domain/inventory/units";
import { useUI } from "../../shared/context/workspace";

export function Basket({
  cart,
  stock,
  total,
  discount,
  editable,
  update,
}: {
  cart: ItemLine[];
  stock: Map<string, Entry>;
  total: number;
  discount: React.ReactNode;
  editable: boolean;
  update: (rows: ItemLine[]) => void;
}) {
  const { s } = useUI();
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
                        {...quantityLimits(unit, s.org.config.units)}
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
      {discount}
      <div className="fd-total" aria-live="polite">
        <span>Total da compra</span>
        <strong>{formatMoney(total)}</strong>
      </div>
    </section>
  );
}
