"use client";

import { useMemo, useState } from "react";
import { Camera, PackageOpen, Plus, ScanLine } from "lucide-react";
import { formatMoney, numeric } from "@lizzo/domain/format/money";
import { hasFeature } from "@lizzo/domain/companies/modules";
import type { Entry, ItemLine } from "@lizzo/contracts/records/entry";
import {
  asCents,
  lookupCode,
  normalizeSearch,
  productLine,
} from "@lizzo/domain/sales/cart";
import { useUI } from "../../shared/context/workspace";
import BarcodeCamera from "../inventory/barcode-camera";

export type Mode = "catalog" | "produce" | "manual";

export function Reader({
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
