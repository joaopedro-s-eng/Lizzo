"use client";

import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import type { Entry } from "@lizzo/contracts/records/entry";
import {
  defaultUnits,
  unitCatalog,
  unitKey,
  type Unit,
} from "@lizzo/contracts/inventory/units";
import { Dialog } from "../../shared/ui/dialog";
import { useCatalog } from "../settings/store-catalogs";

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
