"use client";
import { useState, type FormEvent } from "react";
import { TicketPercent, Ruler, Trash2 } from "lucide-react";
import {
  canManageCatalog,
  dateLabel,
  formatMoney,
  hasFeature,
  today,
  uid,
  type Config,
  type Entry,
} from "@/lib/business";
import { asCents } from "@/lib/checkout";
import { defaultUnits, unitCatalog, unitKey, type Unit } from "@/lib/units";
import { activeOn, promotionSchema, type Promotion } from "@/lib/pricing";
import { Dialog, useUI } from "./ui";
import "./store-catalogs.css";

export function CatalogActions({
  area,
  disabled = false,
}: {
  area?: "sales" | "stock";
  disabled?: boolean;
}) {
  const { s, show } = useUI();
  const { config } = s.org;
  return (
    <>
      {area !== "sales" &&
        config.enabled.includes("stock") &&
        canManageCatalog(s.org, "stock") && (
          <button
            className="outline"
            disabled={disabled}
            onClick={() => show({ type: "units" })}
          >
            <Ruler />
            Unidades
          </button>
        )}
      {area !== "stock" &&
        config.enabled.includes("sales") &&
        canManageCatalog(s.org, "sales") &&
        hasFeature(config, "discount") && (
          <button
            className="outline"
            disabled={disabled}
            onClick={() => show({ type: "promotions" })}
          >
            <TicketPercent />
            Promoções
          </button>
        )}
    </>
  );
}
function useCatalog() {
  const { s, save, busy } = useUI();
  const config = s.org.config;
  const update = async (patch: Pick<Config, "promotions" | "units">) => {
    await save("configure", { config: { ...config, ...patch } }, "", false);
  };
  return {
    config,
    update,
    busy,
    stock: s.entries.filter((e) => e.kind === "stock"),
  };
}
export function StockUnitField({ item }: { item?: Entry }) {
  const { config, stock } = useCatalog();
  const [symbol, choose] = useState(item?.unit || "un");
  const locked = !!(
    item &&
    (item.quantity ||
      item.parentId ||
      stock.some((p) => p.parentId === item.id))
  );
  const choices = new Map(
    [...defaultUnits, ...(config.units ?? [])].map((u) => [u.symbol, u.name]),
  );
  for (const p of stock)
    if (p.unit && !choices.has(p.unit)) choices.set(p.unit, "");
  if (locked)
    return (
      <label>
        Unidade de medida
        <input name="unit" readOnly value={symbol} />
        <small>A medida fica fixa enquanto houver saldo ou grade.</small>
      </label>
    );
  return (
    <div className="unit-picker">
      <label>
        Unidade de medida
        <select
          name={symbol ? "unit" : undefined}
          value={symbol}
          onChange={(e) => choose(e.target.value)}
        >
          {[...choices].map(([code, name]) => (
            <option value={code} key={code}>
              {name ? name + " (" + code + ")" : code}
            </option>
          ))}
          <option value="">Outra medida…</option>
        </select>
      </label>
      {!symbol && (
        <label>
          Sigla da unidade
          <input
            name="unit"
            required
            maxLength={32}
            placeholder="Ex. bandeja"
          />
        </label>
      )}
      <small>Compra e venda usam a mesma medida.</small>
    </div>
  );
}

export function UnitsDialog() {
  const { config, update, busy, stock } = useCatalog();
  const custom = config.units ?? [];
  const used = new Set(stock.map((p) => unitKey(p.unit ?? "un")));
  const [notice, setNotice] = useState("");
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      data = new FormData(form);
    const item = {
      name: data.get("name"),
      symbol: data.get("symbol"),
      fractional: data.has("fractional"),
    };
    const next = unitCatalog.safeParse([...custom, item]);
    if (!next.success)
      return setNotice(
        "Confira o nome e use uma sigla válida e única. Limite de 80 unidades próprias.",
      );
    await update({ units: next.data });
    form.reset();
    setNotice("Unidade disponível no cadastro de produtos.");
  }
  function row(unit: Unit, removable = false) {
    const inUse = used.has(unitKey(unit.symbol));
    return (
      <div className="catalog-row" key={unit.symbol}>
        <span>
          <strong>{unit.symbol}</strong> · {unit.name}
          <small>
            {unit.fractional
              ? "Até três casas decimais"
              : "Somente quantidades inteiras"}
            {inUse ? " · Em uso" : ""}
          </small>
        </span>
        {removable && (
          <button
            className="icon outline"
            title={inUse ? "Unidade vinculada a um produto" : "Remover unidade"}
            aria-label={"Remover " + unit.name}
            disabled={busy || inUse}
            onClick={() =>
              update({ units: custom.filter((u) => u !== unit) })
                .then(() => setNotice("Unidade removida."))
                .catch(() => {})
            }
          >
            <Trash2 />
          </button>
        )}
      </div>
    );
  }
  return (
    <Dialog title="Unidades de medida">
      <p>
        Escolha a mesma medida na compra e na venda. As unidades criadas aqui
        ficam disponíveis para toda a empresa.
      </p>
      <form
        className="catalog-form"
        onSubmit={(e) => void add(e).catch(() => {})}
      >
        <label>
          Nome da unidade
          <input required name="name" maxLength={64} placeholder="Bandeja" />
        </label>
        <label>
          Sigla
          <input required name="symbol" maxLength={32} placeholder="bdj" />
        </label>
        <label className="check">
          <input type="checkbox" name="fractional" />
          Permitir frações
        </label>
        <button className="primary" disabled={busy}>
          Adicionar unidade
        </button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {!!custom.length && (
        <section>
          <h3>Da empresa</h3>
          {custom.map((u) => row(u, true))}
        </section>
      )}
      <details open={!custom.length}>
        <summary>Unidades padrão · {defaultUnits.length}</summary>
        {defaultUnits.map((u) => row(u))}
      </details>
    </Dialog>
  );
}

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
