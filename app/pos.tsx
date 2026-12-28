"use client";
import { printThermal, shiftTicket } from "@/lib/thermal";
import { CheckoutButton } from "./checkout-button";
import { RegisterPick, registersOf } from "./operators";
import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  LockKeyhole,
  MessagesSquare,
  Plus,
  Vault,
} from "lucide-react";
import {
  type Entry,
  currentTill,
  hasFeature,
  formatMoney,
  numeric,
  timestamp,
  photoPath,
  canConfigure,
} from "@/lib/business";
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
        <CheckoutButton />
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

export function Till() {
  const { s, show, go, message } = useUI();
  const boxes = registersOf(s);
  const [selected, pick] = useState("");
  const box = boxes.find((r) => r.id === selected) ?? boxes[0];
  const { open, events, balance, items } = currentTill(s.entries, box?.id);
  const [all, setAll] = useState(false);
  const list = (all || !open ? events : items).sort(
    (a, b) => b.created - a.created,
  );
  const action = (kind: string) => show({ type: "till", kind, key: box?.id });
  if (!box)
    return (
      <div className="card staff-panel">
        <h1>Caixa</h1>
        <p>Solicite ao titular um caixa vinculado ao seu perfil de acesso.</p>
      </div>
    );
  const sum = (direction: string) =>
    items
      .filter((e) => e.direction === direction && e.category !== "Abertura")
      .reduce((n, e) => n + e.amount, 0);
  return (
    <>
      <div className="page-title">
        <div>
          <h1>{box.name}</h1>
          <p>
            {open
              ? "Aberto em " + timestamp(open.created)
              : "Fechado · Abra um turno para controlar o dinheiro em espécie."}
          </p>
        </div>
        <div className="toolbar flex wrap">
          <CheckoutButton registerId={box.id} primary />
          {s.org.manager && (
            <button
              className="outline"
              onClick={() => show({ type: "register" })}
            >
              <Plus />
              Novo caixa
            </button>
          )}
          {open ? (
            <>
              {hasFeature(s.org.config, "deposit") && (
                <button
                  className="outline"
                  onClick={() => action("Suprimento")}
                >
                  <ArrowDownLeft />
                  Suprimento
                </button>
              )}
              {hasFeature(s.org.config, "withdraw") && (
                <button className="outline" onClick={() => action("Sangria")}>
                  <ArrowUpRight />
                  Sangria
                </button>
              )}
              {(!s.operator || s.operator.rights.includes("close")) && (
                <button
                  className="primary"
                  onClick={() => action("Fechamento")}
                >
                  <LockKeyhole />
                  Fechar caixa
                </button>
              )}
            </>
          ) : (
            (!s.operator || s.operator.rights.includes("open")) && (
              <button className="primary" onClick={() => action("Abertura")}>
                <Vault />
                Abrir caixa
              </button>
            )
          )}
        </div>
      </div>
      <div className="card staff-panel flex between wrap">
        <RegisterPick value={box.id} onChange={pick} />
        {s.org.manager && (
          <button
            className="outline"
            disabled={!!open}
            title={
              open
                ? "Feche o turno antes de trocar o responsável"
                : "Editar caixa"
            }
            onClick={() => show({ type: "register", key: box.id })}
          >
            Editar caixa e responsável
          </button>
        )}
      </div>
      <div className="metrics">
        {(
          [
            ["Fundo inicial", open?.amount || 0],
            ["Entradas", sum("Entrada")],
            ["Saídas", sum("Saída")],
            ["Saldo em dinheiro", balance],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="card quick-total">
            <small>{label}</small>
            <strong>{formatMoney(value)}</strong>
          </div>
        ))}
      </div>
      <section className="card pos-stack pos-panel">
        <div className="flex between wrap">
          <h2>Movimentações</h2>
          {open && (
            <button className="text-link" onClick={() => setAll(!all)}>
              {all ? "Turno atual" : "Todos os turnos"}
            </button>
          )}
          {hasFeature(s.org.config, "exports") &&
            s.org.config.enabled.includes("reports") && (
              <button className="text-link" onClick={() => go("reports")}>
                Exportar em Relatórios
              </button>
            )}
        </div>
        <p>
          Após a primeira abertura, vendas em dinheiro, baixas e estornos em
          espécie exigem caixa aberto. Pix e cartões ficam fora do saldo físico.
        </p>
        {!list.length ? (
          <small>Nenhuma movimentação registrada.</small>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Data e hora</th>
                  <th>Operação</th>
                  <th>Operador</th>
                  <th>Responsável</th>
                  <th>Motivo ou venda</th>
                  <th>Valor</th>
                  <th>Diferença</th>
                </tr>
              </thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id}>
                    <td>{timestamp(e.created)}</td>
                    <td>
                      {e.category}
                      {e.category === "Fechamento" && (
                        <div>
                          <button
                            className="text-link"
                            onClick={() => {
                              if (
                                !printThermal(
                                  shiftTicket(s.org.config, e, events),
                                )
                              )
                                message(
                                  "Confira o turno e permita a impressão no navegador.",
                                );
                            }}
                          >
                            Imprimir fechamento
                          </button>
                        </div>
                      )}
                    </td>
                    <td>{e.operator}</td>
                    <td>{e.cashier || "—"}</td>
                    <td>{e.notes || (e.name !== e.category ? e.name : "—")}</td>
                    <td className={e.direction === "Saída" ? "negative" : ""}>
                      {e.direction === "Saída" ? "− " : ""}
                      {formatMoney(e.amount)}
                    </td>
                    <td>
                      {e.expected === undefined
                        ? "—"
                        : formatMoney(e.amount - e.expected)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export function TillDialog({
  action,
  initial,
}: {
  action: string;
  initial?: string;
}) {
  const { s, save } = useUI();
  const [registerId, pick] = useState(
    initial ?? registersOf(s)[0]?.id ?? "main",
  );
  const { balance, open } = currentTill(s.entries, registerId);
  const [value, setValue] = useState("");
  const amount = Math.round(Number(value) * 100);
  const close = action === "Fechamento",
    opening = action === "Abertura",
    out = action === "Sangria";
  return (
    <Dialog title={action + " de caixa"}>
      <form
        className="pos-stack"
        onSubmit={(e) => {
          e.preventDefault();
          const notes = new FormData(e.currentTarget).get("notes");
          save(
            "till",
            {
              registerId,
              entry: { kind: "finance", category: action, amount, notes },
            },
            action + " registrada.",
          ).catch(() => {});
        }}
      >
        <RegisterPick
          label={
            out
              ? "Caixa de origem"
              : action === "Suprimento"
                ? "Caixa de destino"
                : "Caixa"
          }
          value={registerId}
          onChange={(id) => {
            pick(id);
            setValue("");
          }}
          info
        />
        {(opening ? !!open : !open) && (
          <p className="error">
            {opening
              ? "Este caixa já está aberto."
              : "Selecione um caixa aberto."}
          </p>
        )}
        <label>
          {opening ? "Fundo inicial" : close ? "Dinheiro contado" : "Valor"}{" "}
          (R$)
          <input
            required
            type="number"
            min={opening || close ? 0 : 0.01}
            max={out ? balance / 100 : undefined}
            step="0.01"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        {close && value && <b>Diferença · {formatMoney(amount - balance)}</b>}
        <label>
          {opening || close ? "Observações" : "Motivo"}
          <input
            key={registerId}
            name="notes"
            required={!opening && !close}
            maxLength={500}
          />
        </label>
        {value && !close && (
          <p>
            Saldo após a operação ·{" "}
            <b>{formatMoney(balance + (out ? -amount : amount))}</b>
          </p>
        )}
        <Footer
          action={"Confirmar " + action.toLowerCase()}
          disabled={opening ? !!open : !open}
        />
      </form>
    </Dialog>
  );
}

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
