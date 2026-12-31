"use client";

import { useEffect, useRef, useState } from "react";
import { Barcode, Camera, CircleCheck, LoaderCircle, Search } from "lucide-react";
import { catalogSources, type Entry } from "@lizzo/contracts/records/entry";
import { findProductByGtin, normalizeGtin } from "@lizzo/domain/inventory/gtin";
import { catalogLink, type CatalogProduct } from "@lizzo/contracts/inventory/catalog";
import { useUI } from "../../shared/context/workspace";
import BarcodeCamera from "./barcode-camera";
import "./product-fields.css";

const invalidCode = "Confira o código e o dígito verificador. Use 8, 12, 13 ou 14 dígitos.";

export function CatalogCredit({
  source,
  gtin,
}: {
  source: keyof typeof catalogSources;
  gtin: string;
}) {
  const open = source !== "cosmos" && source !== "upcitemdb";
  return (
    <small className="catalog-credit">
      Dados de{" "}
      <a href={catalogLink(source, gtin)} target="_blank" rel="noreferrer">
        {catalogSources[source]}
      </a>{" "}
      {open && (
        <>
          ·{" "}
          <a
            href="https://opendatacommons.org/licenses/odbl/1-0/"
            target="_blank"
            rel="noreferrer"
          >
            ODbL
          </a>
        </>
      )}
    </small>
  );
}

export default function ProductFields({ item, onPending }: {
  item?: Entry;
  onPending: (pending: boolean) => void;
}) {
  const { s, show, busy } = useUI();
  const [code, setCode] = useState(item?.gtin || "");
  const [camera, setCamera] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [product, setProduct] = useState<CatalogProduct | null>(null);
  // Keep manual edits independent of suggestions, including edits during a lookup.
  const [edited, setEdited] = useState({
    name: item?.name,
    brand: item?.brand || undefined,
    category: item?.category || undefined,
  });
  const current = useRef<AbortController | null>(null);
  const gtin = normalizeGtin(code);
  const match = gtin && findProductByGtin(s.entries, gtin);
  const duplicate = match && match.id !== item?.id ? match : null;
  const source = product?.source || (gtin === item?.gtin ? item.catalogSource : undefined);

  useEffect(() => () => current.current?.abort(), []);

  function changeCode(value: string) {
    current.current?.abort();
    current.current = null;
    setCode(value);
    setNotice("");
    setProduct(null);
    setLoading(false);
    onPending(false);
    setCamera(false);
  }

  async function lookup(value: string) {
    if (busy || current.current) return;
    const scanned = normalizeGtin(value);
    changeCode(scanned || value);
    if (!scanned) return setNotice(invalidCode);
    const existing = findProductByGtin(s.entries, scanned);
    if (existing) {
      if (existing.id === item?.id)
        setNotice("Este código já está vinculado ao produto em edição.");
      return;
    }
    const request = new AbortController();
    current.current = request;
    setLoading(true);
    onPending(true);
    try {
      const response = await fetch("/api/produtos", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-nexo": "1" },
        body: JSON.stringify({ id: s.org.id, gtin: scanned }),
        signal: request.signal,
      });
      const data: { product?: CatalogProduct | null; error?: string } = await response.json();
      if (request.signal.aborted) return;
      if (!response.ok) {
        setNotice(data.error || "Consulta indisponível. Preencha os campos manualmente.");
      } else if (data.product) {
        setProduct(data.product);
      } else {
        setNotice("Produto não encontrado nos catálogos. Complete os campos abaixo.");
      }
    } catch {
      if (!request.signal.aborted)
        setNotice("Sem conexão com o catálogo. Preencha os campos manualmente.");
    } finally {
      if (current.current === request) {
        current.current = null;
        setLoading(false);
        onPending(false);
      }
    }
  }

  return (
    <>
      <section className="span product-lookup" aria-label="Cadastro por código de barras">
        <label htmlFor="product-gtin" className="gtin-label">
          <Barcode aria-hidden="true" /> Código de barras
          <small>Opcional</small>
        </label>
        <div className="gtin-tools">
          <input
            id="product-gtin"
            name="gtin"
            inputMode="numeric"
            autoComplete="off"
            maxLength={32}
            placeholder="Digite ou use o leitor USB"
            aria-describedby="gtin-info"
            value={code}
            ref={(field) => {
              field?.setCustomValidity(
                duplicate ? "Este código já está cadastrado." : code.trim() && !gtin ? invalidCode : "",
              );
            }}
            onChange={(e) => changeCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (!e.repeat) void lookup(e.currentTarget.value);
              }
            }}
          />
          <button
            className="outline"
            type="button"
            disabled={busy || loading || !code.trim() || !!duplicate}
            onClick={() => lookup(code)}
          >
            {loading ? <LoaderCircle className="spin" /> : <Search />} Buscar
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy || loading}
            aria-expanded={camera}
            onClick={() => setCamera(!camera)}
          >
            <Camera /> {camera ? "Fechar câmera" : "Ler com câmera"}
          </button>
        </div>
        {camera && <BarcodeCamera onRead={lookup} onClose={() => setCamera(false)} />}
        <div id="gtin-info" role="status" aria-live="polite">
          {duplicate ? (
            <div className="gtin-duplicate">
              <small>Código já cadastrado em <b>{duplicate.name}</b>{duplicate.status === "Arquivado" && " (arquivado)"}.</small>
              <button type="button" className="text-link" onClick={() => show({ type: "detail", item: duplicate })}>
                Ver produto
              </button>
            </div>
          ) : loading ? (
            <small>Consultando catálogos…</small>
          ) : product ? (
            <>
              <small className="gtin-success">
                <CircleCheck aria-hidden="true" /> {product.name} · Confira os campos antes de salvar.
              </small>
              <CatalogCredit source={product.source} gtin={gtin!} />
            </>
          ) : (
            <small>{notice || "Pressione Enter ou use Buscar para preencher os dados disponíveis."}</small>
          )}
        </div>
      </section>
      <input type="hidden" name="catalogSource" value={source || ""} />
      {(["name", "brand", "category"] as const).map((field) => (
        <label key={field} className={field === "name" ? "span" : ""}>
          {{ name: "Nome do produto", brand: "Marca", category: "Categoria" }[field]}
          <input
            name={field}
            required={field === "name"}
            maxLength={field === "name" ? 120 : 260}
            value={edited[field] ?? product?.[field] ?? ""}
            onChange={(e) => setEdited({ ...edited, [field]: e.target.value })}
          />
        </label>
      ))}
    </>
  );
}
