"use client";

import { useState } from "react";
import type { Entry } from "@lizzo/contracts/records/entry";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { numeric } from "@lizzo/domain/format/money";
import { useUI } from "../../shared/context/workspace";
import { Dialog, Footer } from "../../shared/ui/dialog";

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
