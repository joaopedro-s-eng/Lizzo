"use client";

import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { dateLabel, today } from "@lizzo/domain/format/dates";
import { formatMoney } from "@lizzo/domain/format/money";
import { uid } from "@lizzo/domain/records/identity";
import { asCents } from "@lizzo/domain/sales/cart";
import { activeOn } from "@lizzo/domain/sales/pricing";
import {
  promotionSchema,
  type Promotion,
} from "@lizzo/contracts/sales/pricing";
import { Dialog } from "../../shared/ui/dialog";
import { useCatalog } from "../settings/store-catalogs";

export function PromotionsDialog() {
  const { config, update, busy, stock } = useCatalog();
  const list = config.promotions ?? [];
  const [type, setType] = useState("percent");
  const [error, warn] = useState("");
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      data = new FormData(form);
    const promotion = promotionSchema.safeParse({
      id: uid(),
      name: data.get("name"),
      active: true,
      cpf: data.has("cpf"),
      type,
      value: asCents(String(data.get("value"))),
      start: data.get("start"),
      end: data.get("end"),
      product: data.get("product") || undefined,
    });
    if (!promotion.success)
      return warn(
        "Confira nome, período e valor positivo. O percentual deve ser inferior a 100%.",
      );
    if (list.length >= 60)
      return warn("Remova uma promoção antes de incluir outra. Limite de 60.");
    if (
      list.some(
        (p) => p.name.toLowerCase() === promotion.data.name.toLowerCase(),
      )
    )
      return warn("Já existe uma promoção com esse nome.");
    await update({ promotions: [promotion.data, ...list] });
    form.reset();
    setType("percent");
    warn("");
  }
  function change(item: Promotion, remove = false) {
    if (
      remove &&
      !window.confirm(
        "Remover esta promoção? As vendas registradas serão preservadas.",
      )
    )
      return;
    const promotions = remove
      ? list.filter((p) => p !== item)
      : list.map((p) => (p === item ? { ...p, active: !p.active } : p));
    void update({ promotions }).catch(() => {});
  }
  return (
    <Dialog title="Promoções" wide>
      <p>
        O operador autorizado escolhe um desconto por venda. Deixe as datas em
        branco para uma promoção sem prazo.
      </p>
      <form
        className="catalog-form"
        onSubmit={(e) => void add(e).catch(() => {})}
      >
        <label>
          Nome da promoção
          <input
            required
            name="name"
            maxLength={80}
            placeholder="Semana do cliente"
          />
        </label>
        <label>
          Aplicar em
          <select name="product">
            <option value="">Compra inteira</option>
            {stock
              .filter((p) => p.status !== "Arquivado")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Tipo de desconto
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="percent">Percentual</option>
            <option value="fixed">Valor fixo</option>
          </select>
        </label>
        <label>
          {type === "percent" ? "Percentual (%)" : "Valor (R$)"}
          <input
            inputMode="decimal"
            required
            name="value"
            placeholder={type === "percent" ? "10" : "5,00"}
          />
        </label>
        <label>
          Início
          <input type="date" name="start" />
        </label>
        <label>
          Fim
          <input type="date" name="end" />
        </label>
        <label className="check">
          <input type="checkbox" name="cpf" />
          Exigir CPF informado no caixa
        </label>
        <button className="primary" disabled={busy}>
          Cadastrar promoção
        </button>
      </form>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <section>
        <h3>Promoções da empresa · {list.length}</h3>
        {list.map((p) => (
          <div className="catalog-row" key={p.id}>
            <span>
              <strong>{p.name}</strong> ·{" "}
              {p.type === "percent"
                ? (p.value / 100).toLocaleString("pt-BR") + "%"
                : formatMoney(p.value)}
              <small>
                {p.product
                  ? (stock.find((s) => s.id === p.product)?.name ??
                    "Produto indisponível")
                  : "Compra inteira"}
                {p.cpf ? " · Com CPF" : ""} ·{" "}
                {p.active
                  ? activeOn(p, today())
                    ? "Ativa"
                    : "Fora do período"
                  : "Pausada"}
              </small>
              {(p.start || p.end) && (
                <small>
                  {p.start ? dateLabel(p.start) : "Sem início definido"} →{" "}
                  {p.end ? dateLabel(p.end) : "Sem término"}
                </small>
              )}
            </span>
            <button
              className="outline"
              disabled={busy}
              onClick={() => change(p)}
            >
              {p.active ? "Pausar" : "Ativar"}
            </button>
            <button
              className="icon outline"
              disabled={busy}
              aria-label={"Remover " + p.name}
              onClick={() => change(p, true)}
            >
              <Trash2 />
            </button>
          </div>
        ))}
      </section>
    </Dialog>
  );
}
