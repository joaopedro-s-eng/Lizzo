"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Upload, Printer, Trash2, Plus, Save } from "lucide-react";
import { canConfigure } from "@lizzo/domain/companies/permissions";
import { formatMoney } from "@lizzo/domain/format/money";
import { photoPath } from "../../shared/media/photo-path";
import type { Entry } from "@lizzo/contracts/records/entry";
import { presets, labelCode, sheet } from "@lizzo/domain/inventory/labels";
import {
  captions,
  labelSchema,
  type LabelModel,
  type LabelField,
} from "@lizzo/contracts/inventory/labels";
import {
  draw,
  readLabel,
  decodeImage,
  jpeg,
  printBatch,
  type Order,
} from "./label-art";
import { Dialog } from "../../shared/ui/dialog";
import { useUI } from "../../shared/context/workspace";
import { parse } from "../../shared/http/client";
import "./labels.css";

function line(product: Entry): Order {
  const unit = product.unit?.toLowerCase();
  return {
    product,
    copies: 1,
    content: unit === "kg" || unit === "l" ? 1 : 0,
    unit: unit === "kg" ? "kg" : unit === "l" ? "L" : "ml",
  };
}
function Preview({
  model,
  order,
  store,
  stock,
  image,
}: {
  model: LabelModel;
  order: Order;
  store: string;
  stock: Entry[];
  image?: HTMLImageElement;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    draw(ref.current!, model, order, store, stock, image);
  }, [model, order, store, stock, image]);
  return (
    <canvas
      ref={ref}
      aria-label={
        "Prévia de " +
        order.product.name +
        " · " +
        formatMoney(order.product.amount)
      }
    />
  );
}
export default function Labels({ item }: { item?: Entry }) {
  const { s, save, busy, message } = useUI(),
    config = s.org.config;
  const stock = s.entries
    .filter((e) => e.kind === "stock" && e.status !== "Arquivado")
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const saved = config.labelTemplates ?? [],
    models = [...presets, ...saved];
  const [selected, select] = useState(0),
    [model, set] = useState(presets[0]),
    [image, art] = useState<HTMLImageElement>(),
    [orders, list] = useState<Order[]>(() =>
      item || stock.length ? [line(item ?? stock[0])] : [],
    ),
    [current, view] = useState(0),
    [editing, edit] = useState(false),
    [field, focus] = useState<LabelField["key"]>("price"),
    [a4, paper] = useState(true),
    [query, search] = useState(""),
    [error, fail] = useState(""),
    [loading, lock] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const products = new Map(stock.map((p) => [p.id, p]));
  const outdated = orders.some(({ product }) => {
    const p = products.get(product.id);
    return (
      !p ||
      p.amount !== product.amount ||
      p.name !== product.name ||
      p.sku !== product.sku ||
      p.gtin !== product.gtin
    );
  });
  const order = orders[current],
    layout = sheet(model, a4),
    count = orders.reduce((n, r) => n + r.copies, 0);
  const f = model.fields.find((x) => x.key === field)!;
  const change = (values: Partial<LabelModel>) => set({ ...model, ...values });
  const adjust = (values: Partial<LabelField>) =>
    change({
      fields: model.fields.map((x) =>
        x.key === field ? { ...x, ...values } : x,
      ),
    });
  const update = (values: Partial<Order>) =>
    list(orders.map((r, i) => (i === current ? { ...r, ...values } : r)));
  const matches = stock
    .filter((x) =>
      [x.name, x.sku, x.gtin]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .slice(0, 25);
  const valid = labelSchema.safeParse(model).success;
  const printable =
    !outdated &&
    valid &&
    count > 0 &&
    count <= 200 &&
    orders.every(
      (x) =>
        Number.isInteger(x.copies) &&
        x.copies >= 1 &&
        x.product.amount > 0 &&
        x.content >= 0,
    );
  async function task(action: () => Promise<void>) {
    if (loading || busy) return;
    fail("");
    lock(true);
    try {
      await action();
    } catch (e) {
      fail(
        e instanceof Error && !(e instanceof SyntaxError)
          ? e.message
          : "Não foi possível ler o modelo.",
      );
    } finally {
      lock(false);
    }
  }
  async function choose(i: number) {
    const next = models[i];
    const img = next.background
      ? await decodeImage(photoPath(s.org.id, next.background))
      : undefined;
    set(next);
    select(i);
    art(img);
  }
  async function persist(remove = false) {
    const old = selected - presets.length;
    const replace = old >= 0 && saved[old].name === model.name.trim();
    if (
      remove &&
      !window.confirm("Excluir o modelo " + saved[old].name + " da empresa?")
    )
      return;
    if (
      !remove &&
      !replace &&
      models.some(
        (m) => m.name.toLowerCase() === model.name.trim().toLowerCase(),
      )
    )
      throw Error("Escolha outro nome para salvar uma cópia.");
    if (!remove && !replace && saved.length >= 20)
      throw Error("A empresa já possui 20 modelos.");
    let background = model.background;
    if (image && !background && !remove) {
      const body = await (await fetch(jpeg(image))).blob();
      background = (
        await parse<{ image: string }>(
          await fetch("/api?id=" + s.org.id, {
            method: "POST",
            headers: { "x-nexo": "1", "Content-Type": "image/jpeg" },
            body,
          }),
        )
      ).image;
    }
    const next = [...saved];
    if (remove) next.splice(old, 1);
    else
      next[replace ? old : next.length] = labelSchema.parse({
        ...model,
        background,
      });
    await save(
      "configure",
      { config: { ...config, labelTemplates: next } },
      remove ? "Modelo excluído." : "Modelo salvo.",
      false,
    );
    if (remove) await choose(0);
    else {
      select(presets.length + (replace ? old : next.length - 1));
      set(next[replace ? old : next.length - 1]);
    }
  }
  function download() {
    const json = JSON.stringify({
      version: 1,
      model: { ...model, background: undefined },
      image: image ? jpeg(image) : undefined,
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([json], { type: "application/json" }),
    );
    a.download = "etiqueta-lizzo.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  if (!stock.length)
    return (
      <Dialog title="Etiquetas">
        <p>Cadastre um produto ativo no estoque para criar etiquetas.</p>
      </Dialog>
    );
  return (
    <Dialog title="Etiquetas de preço" wide>
      <fieldset className="label-studio" disabled={busy || loading}>
        <div className="label-left">
          <div className="label-bar">
            <label>
              Modelo
              <select
                value={selected}
                onChange={(e) => task(() => choose(Number(e.target.value)))}
              >
                {selected === -1 && <option value="-1">Importado</option>}
                {models.map((m, i) => (
                  <option key={i} value={i}>
                    {m.name}
                    {i >= presets.length ? " · da loja" : ""}
                  </option>
                ))}
              </select>
            </label>
            <button className="outline" onClick={() => file.current?.click()}>
              <Upload />
              Importar
            </button>
            <input
              hidden
              ref={file}
              type="file"
              aria-label="Arquivo de etiqueta"
              accept=".json,.pdf,image/png,image/webp,image/jpeg"
              onChange={(e) => {
                const input = e.currentTarget,
                  file = input.files?.[0];
                input.value = "";
                if (file)
                  task(async () => {
                    const result = await readLabel(file, model);
                    set({
                      ...result.model,
                      name: /\.json$/i.test(file.name)
                        ? result.model.name
                        : "Minha etiqueta",
                    });
                    art(result.image);
                    select(-1);
                    edit(true);
                    message("Modelo importado. Revise a prévia.");
                  });
              }}
            />
          </div>
          <div className="label-preview">
            <Preview
              model={model}
              order={order}
              image={image}
              stock={stock}
              store={config.name}
            />
          </div>
          <div className="flex between wrap">
            <small>
              {model.width} × {model.height} mm
            </small>
            <button className="quiet" disabled={!valid} onClick={download}>
              <Download />
              Exportar modelo
            </button>
          </div>
          {image && (
            <p>
              A arte é fixa. Cubra preços e códigos antigos antes de imprimir.{" "}
              <button
                className="quiet"
                onClick={() => {
                  art(undefined);
                  change({ background: undefined });
                }}
              >
                Remover fundo
              </button>
            </p>
          )}
          <div className="label-switch">
            {["Produtos", "Editar modelo"].map((title, i) => (
              <button
                key={title}
                aria-pressed={editing === !!i}
                onClick={() => edit(!!i)}
              >
                {title}
              </button>
            ))}
          </div>
          {!editing && (
            <>
              <label>
                Buscar no estoque
                <input
                  type="search"
                  placeholder="Nome, SKU ou código de barras"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <div className="label-results">
                {matches.map((p) => (
                  <div key={p.id}>
                    <button
                      title="Usar neste item"
                      onClick={() => {
                        if (orders.some((o) => o.product.id === p.id))
                          view(orders.findIndex((o) => o.product.id === p.id));
                        else
                          list(
                            orders.map((r, i) => (i === current ? line(p) : r)),
                          );
                      }}
                    >
                      <span>
                        {p.name}
                        <small>{p.sku}</small>
                      </span>
                      {formatMoney(p.amount)}
                    </button>
                    <button
                      className="icon outline"
                      aria-label={"Adicionar " + p.name + " ao lote"}
                      disabled={
                        orders.some((r) => r.product.id === p.id) ||
                        orders.length >= 200
                      }
                      onClick={() => {
                        list([...orders, line(p)]);
                        view(orders.length);
                      }}
                    >
                      <Plus />
                    </button>
                  </div>
                ))}
                {!matches.length && <p>Nenhum produto encontrado.</p>}
              </div>
              <small>
                Escolha um produto para trocar o item atual. Use + para
                acrescentar outro ao lote.
              </small>
            </>
          )}
        </div>
        <div className="label-right">
          {editing ? (
            <>
              <label>
                Nome do modelo
                <input
                  maxLength={60}
                  value={model.name}
                  onChange={(e) => change({ name: e.target.value })}
                />
              </label>
              <div className="label-pair">
                {(["width", "height"] as const).map((key) => (
                  <label key={key}>
                    {key === "width" ? "Largura" : "Altura"} (mm)
                    <input
                      type="number"
                      min={key === "width" ? 30 : 20}
                      max={key === "width" ? 190 : 140}
                      value={model[key] || ""}
                      onChange={(e) =>
                        change({
                          [key]: Math.min(
                            key === "width" ? 190 : 140,
                            Math.max(0, Number(e.target.value)),
                          ),
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="label-pair">
                <label>
                  Fundo
                  <input
                    type="color"
                    value={model.paper}
                    onChange={(e) => change({ paper: e.target.value })}
                  />
                </label>
                <label>
                  Texto
                  <input
                    type="color"
                    value={model.ink}
                    onChange={(e) => change({ ink: e.target.value })}
                  />
                </label>
                <label>
                  Fonte
                  <select
                    value={model.font}
                    onChange={(e) =>
                      change({ font: e.target.value as LabelModel["font"] })
                    }
                  >
                    {["Arial", "Georgia", "monospace"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Campo
                <select
                  value={field}
                  onChange={(e) => focus(e.target.value as LabelField["key"])}
                >
                  {model.fields.map((x) => (
                    <option key={x.key} value={x.key}>
                      {captions[x.key]}
                    </option>
                  ))}
                </select>
              </label>
              {field === "note" && (
                <label>
                  Texto livre
                  <input
                    maxLength={80}
                    value={model.note}
                    onChange={(e) => change({ note: e.target.value })}
                  />
                </label>
              )}
              <div className="flex wrap">
                {field !== "price" && (
                  <label>
                    <input
                      type="checkbox"
                      checked={f.visible}
                      onChange={(e) => adjust({ visible: e.target.checked })}
                    />{" "}
                    Exibir
                  </label>
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={f.mask}
                    onChange={(e) => adjust({ mask: e.target.checked })}
                  />{" "}
                  Cobrir fundo do campo
                </label>
              </div>
              <div className="label-pair label-sliders">
                {(["x", "y", "w", "h"] as const).map((k, i) => (
                  <label key={k}>
                    {["Esquerda", "Topo", "Largura", "Altura"][i]} · {f[k]}%
                    <input
                      type="range"
                      min={i < 2 ? 0 : 2}
                      max={100 - [f.w, f.h, f.x, f.y][i]}
                      value={f[k]}
                      onChange={(e) => adjust({ [k]: Number(e.target.value) })}
                    />
                  </label>
                ))}
              </div>
              {canConfigure(s.org) && (
                <div className="flex wrap">
                  <button
                    className="outline"
                    disabled={!valid}
                    onClick={() => task(() => persist())}
                  >
                    <Save />
                    {selected >= presets.length &&
                    model.name.trim() === models[selected].name
                      ? "Atualizar modelo"
                      : "Salvar como novo"}
                  </button>
                  {selected >= presets.length && (
                    <button
                      className="icon"
                      aria-label="Excluir modelo"
                      onClick={() => task(() => persist(true))}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              )}
              <small>
                Para criar uma cópia, dê outro nome ao modelo. Importe JSON do
                Lizzo para editar os campos ou PNG, JPEG, WebP ou PDF de uma
                página como fundo.
              </small>
            </>
          ) : (
            <>
              <strong>Lote de impressão</strong>
              <div className="label-results">
                {orders.map((o, i) => (
                  <div key={o.product.id}>
                    <button
                      aria-pressed={i === current}
                      onClick={() => view(i)}
                    >
                      <span>{o.product.name}</span>× {o.copies}
                    </button>
                    <button
                      disabled={orders.length === 1}
                      aria-label={"Retirar " + o.product.name}
                      className="icon"
                      onClick={() => {
                        list(orders.filter((_, j) => j !== i));
                        view(0);
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
              </div>
              <label>
                Cópias de {order.product.name}
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={order.copies || ""}
                  onChange={(e) => update({ copies: Number(e.target.value) })}
                />
              </label>
              <div className="label-pair">
                <label>
                  Conteúdo (opcional)
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Ex. 500"
                    value={order.content || ""}
                    onChange={(e) =>
                      update({ content: Number(e.target.value) })
                    }
                  />
                </label>
                <label>
                  Medida
                  <select
                    value={order.unit}
                    onChange={(e) => update({ unit: e.target.value })}
                  >
                    {["ml", "L", "g", "kg"].map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                </label>
              </div>
              <small>
                O conteúdo calcula o preço por litro ou quilo. Deixe em branco
                para omitir.
              </small>
            </>
          )}
          <label>
            Papel
            <select
              value={a4 ? "a4" : "single"}
              onChange={(e) => paper(e.target.value === "a4")}
            >
              <option value="a4">A4 · {layout.capacity} por folha</option>
              <option value="single">Bobina · uma por página</option>
            </select>
          </label>
          {error && <p role="alert">{error}</p>}
          {outdated ? (
            <p role="alert">
              O cadastro mudou. Feche o editor e confira os produtos novamente.
            </p>
          ) : !valid ? (
            <p role="alert">
              Informe nome, largura de 30 a 190 mm, altura de 20 a 140 mm e
              cores diferentes.
            </p>
          ) : !printable ? (
            <p role="alert">
              Use preços positivos, conteúdo válido e 1 a 200 cópias inteiras no
              lote.
            </p>
          ) : null}
          {model.fields.some((x) => x.key === "barcode" && x.visible) &&
            orders.some((o) => !labelCode(o.product, stock)) && (
              <small>Itens sem código válido e único sairão sem barras.</small>
            )}
          <button
            className="primary"
            disabled={!printable}
            onClick={() =>
              task(async () => {
                const popup = window.open("", "_blank");
                if (!popup)
                  throw Error("Permita a janela de impressão neste site.");
                await printBatch(
                  popup,
                  model,
                  orders,
                  config.name,
                  stock,
                  a4,
                  image,
                );
              })
            }
          >
            <Printer />
            {loading ? "Preparando…" : "Imprimir · " + count}
          </button>
          <small>
            Use escala de 100%, sem margens nem cabeçalhos. Confira uma unidade
            antes de imprimir o lote.
          </small>
        </div>
      </fieldset>
    </Dialog>
  );
}
