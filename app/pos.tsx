"use client";
import { registersOf } from "./operators";
import { useState } from "react";
import { MessagesSquare, Plus, Trash2, Vault } from "lucide-react";
import {
  type Entry,
  currentTill,
  hasFeature,
  formatMoney,
  numeric,
  photoPath,
  canConfigure,
} from "@/lib/business";
import { findProductByGtin, normalizeGtin } from "@/lib/gtin";
import { useUI, Upload, Dialog, Footer } from "./ui";
import "./pos.css";

export function LogoDialog() {
  const { s, save } = useUI();
  const [logo, setLogo] = useState(s.org.config.logo);
  return (
    <Dialog title="Foto da empresa">
      <form
        className="pos-stack"
        onSubmit={(e) => {
          e.preventDefault();
          save(
            "configure",
            { config: { ...s.org.config, logo } },
            "Foto atualizada.",
          ).catch(() => {});
        }}
      >
        <Upload
          image={logo}
          setImage={setLogo}
          description="Escolher foto ou logo"
        />
        <small>
          JPG, PNG ou WebP de até 4 MB. A imagem também aparece no menu.
        </small>
        <Footer disabled={logo === s.org.config.logo} />
      </form>
    </Dialog>
  );
}

export function StoreHome() {
  const { s, go, show } = useUI();
  const c = s.org.config;
  const can = (k: string) => c.enabled.includes(k);
  const opened = registersOf(s)
    .map((r) => currentTill(s.entries, r.id))
    .filter((t) => t.open);
  const balance = opened.reduce((v, t) => v + t.balance, 0);
  return (
    <section className="card pos-home">
      <div className="pos-brand">
        {c.logo ? (
          <img src={photoPath(s.org.id, c.logo)} alt={c.name} />
        ) : (
          <strong aria-hidden>{c.name.slice(0, 1)}</strong>
        )}
        <div>
          <small>{c.sector}</small>
          <h2>{c.name}</h2>
          {canConfigure(s.org) && (
            <button
              className="text-link"
              onClick={() => show({ type: "logo" })}
            >
              {c.logo ? "Alterar foto" : "Adicionar foto ou logo"}
            </button>
          )}
        </div>
      </div>
      {can("finance") && hasFeature(c, "till") && (
        <button className="pos-balance" onClick={() => go("till")}>
          <Vault />
          <span>
            {opened.length
              ? opened.length === 1
                ? "1 caixa aberto"
                : opened.length + " caixas abertos"
              : "Caixas fechados"}
            <b>{opened.length ? formatMoney(balance) : "Acessar caixa"}</b>
          </span>
        </button>
      )}
      <div className="flex wrap pos-links">
        {(s.org.manager || s.platformAdmin) && (
          <button className="outline" onClick={() => go("chat")}>
            <MessagesSquare />
            Iniciar atendimento
          </button>
        )}
        {can("sales") &&
          (!s.operator || s.operator.rights.includes("sell")) && (
            <button
              className="primary"
              onClick={() => show({ type: "form", kind: "sales" })}
            >
              <Plus />
              Nova venda
            </button>
          )}
        {can("stock") && hasFeature(c, "receive") && (
          <button className="outline" onClick={() => show({ type: "receive" })}>
            Dar entrada
          </button>
        )}
        {can("stock") && (
          <button className="outline" onClick={() => go("stock")}>
            Produtos e grades
          </button>
        )}
        {can("reports") && (
          <button className="outline" onClick={() => go("reports")}>
            Relatórios
          </button>
        )}
      </div>
    </section>
  );
}

export { Till, TillDialog } from "./cashbook";
export function Variants({ item }: { item: Entry }) {
  const { s, save, show } = useUI();
  const [colors, setColors] = useState(""),
    [sizes, setSizes] = useState("");
  const list = [
    item,
    ...s.entries.filter(
      (e) => e.parentId === item.id && e.status !== "Arquivado",
    ),
  ];
  const split = (v: string) =>
    Array.from(
      new Set(
        v
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      ),
    );
  const a = split(colors),
    b = split(sizes);
  const combinations = (a.length ? a : [""])
    .flatMap((x) =>
      (b.length ? b : [""]).map((y) => [x, y].filter(Boolean).join(" / ")),
    )
    .filter(Boolean);
  const variants = combinations.filter(
    (v) =>
      !s.entries.some(
        (e) =>
          e.parentId === item.id &&
          e.variant?.toLowerCase() === v.toLowerCase(),
      ),
  );
  return (
    <Dialog title={"Grade · " + item.name} wide>
      <div className="flex between">
        <b>Estoque total</b>
        <strong>
          {numeric(list.reduce((v, e) => v + (e.quantity || 0), 0))} {item.unit}
        </strong>
      </div>
      <div className="pos-scroll">
        {list.map((e) => (
          <div className="pos-row" key={e.id}>
            <span>{e.variant || "Geral · sem variação"}</span>
            <b>
              {numeric(e.quantity || 0)} {e.unit}
            </b>
            {hasFeature(s.org.config, "receive") && (
              <button
                className="text-link"
                onClick={() => show({ type: "receive", item: e })}
              >
                Dar entrada
              </button>
            )}
          </div>
        ))}
      </div>
      <form
        className="pos-stack"
        onSubmit={(e) => {
          e.preventDefault();
          save(
            "variants",
            { entry: { kind: "stock", id: item.id, variants } },
            "Grade criada.",
          ).catch(() => {});
        }}
      >
        <h3>Novas combinações</h3>
        <p>
          Separe os valores por vírgula. Cada variação começa com saldo zero e
          copia o preço e custo atuais. Edite o SKU e o código de barras no
          estoque.
        </p>
        <div className="pos-pair">
          <label>
            Cor ou modelo
            <input
              maxLength={150}
              placeholder="Azul, Preto"
              value={colors}
              onChange={(e) => setColors(e.target.value)}
            />
          </label>
          <label>
            Tamanho ou opção
            <input
              maxLength={150}
              placeholder="P, M, G"
              value={sizes}
              onChange={(e) => setSizes(e.target.value)}
            />
          </label>
        </div>
        <small>
          {variants.length > 60
            ? "Crie até 60 combinações por vez."
            : variants.join(" · ") || "Informe pelo menos um valor novo."}
        </small>
        <Footer
          action={"Criar combinações (" + variants.length + ")"}
          disabled={!variants.length || variants.length > 60}
        />
      </form>
    </Dialog>
  );
}

const blank = (product = "") => ({
  product,
  quantity: "",
  cost: "",
  description: "",
});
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
  const lines = Array.from(info[0].getElementsByTagNameNS("*", "det")).map(
    (node) => {
      const prod = node.getElementsByTagNameNS("*", "prod")[0];
      if (!prod) throw Error("Item sem dados de produto.");
      const gtin = normalizeGtin(read(prod, "cEAN"));
      const sku = read(prod, "cProd");
      const match = gtin
        ? findProductByGtin(products, gtin)
        : products.find((e) => sku && e.sku === sku);
      const unit = read(prod, "uCom");
      const quantity = read(prod, "qCom");
      const cost = read(prod, "vUnCom");
      return {
        product: match?.id || "",
        description:
          sku + " · " + read(prod, "xProd") + " · " + quantity + " " + unit,
        quantity:
          match && match.unit?.toLowerCase() !== unit.toLowerCase()
            ? ""
            : quantity,
        cost: cost ? Number(cost).toFixed(2) : "",
      };
    },
  );
  if (!lines.length || lines.length > 100)
    throw Error("A entrada aceita de 1 a 100 itens.");
  return { ref, lines };
}

export function ReceiveDialog({ item }: { item?: Entry }) {
  const { s, save, show } = useUI();
  const products = s.entries.filter(
    (e) => e.kind === "stock" && e.status !== "Arquivado",
  );
  const [lines, setLines] = useState([blank(item?.id)]);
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
  const total = receipt.reduce(
    (n, l) =>
      n +
      Math.round(
        l.quantity *
          (l.cost ?? products.find((e) => e.id === l.product)?.cost ?? 0),
      ),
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
          className="pos-stack"
          onSubmit={(e) => {
            e.preventDefault();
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
            Preencha os itens ou importe um XML de NF-e. Confira produtos,
            unidades e custos antes de confirmar.
          </p>
          <label>
            Importar NF-e (XML, até 3 MB)
            <input
              type="file"
              accept=".xml"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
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
          <div className="pos-scroll">
            {lines.map((l, i) => {
              const product = products.find((e) => e.id === l.product);
              return (
                <div className="pos-line" key={i}>
                  {l.description && <small>{l.description}</small>}
                  <label>
                    Produto {i + 1}
                    <select
                      required
                      value={l.product}
                      onChange={(e) => change(i, { product: e.target.value })}
                    >
                      <option value="">
                        Selecione o produto ou a combinação
                      </option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {products.some((v) => v.parentId === p.id)
                            ? " · Geral"
                            : ""}{" "}
                          {p.sku ? " · " + p.sku : ""} ({p.quantity} {p.unit})
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="pos-pair">
                    <label>
                      Quantidade {product?.unit}
                      <input
                        required
                        type="number"
                        min={product?.unit === "un" ? 1 : 0.001}
                        step={product?.unit === "un" ? 1 : 0.001}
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
                        placeholder={((product?.cost || 0) / 100).toFixed(2)}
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
          <Footer action="Confirmar entrada" disabled={!!error} />
        </form>
      )}
    </Dialog>
  );
}
