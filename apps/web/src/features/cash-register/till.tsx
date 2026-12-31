"use client";

import { printThermal } from "../checkout/print-thermal";
import { shiftTicket } from "@lizzo/domain/sales/receipts";
import { CheckoutButton } from "../checkout/checkout-button";
import { RegisterPick, registersOf } from "./register-picker";
import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  LockKeyhole,
  Plus,
  Vault,
} from "lucide-react";
import { currentTill } from "@lizzo/domain/finance/current-till";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { formatMoney } from "@lizzo/domain/format/money";
import { timestamp } from "@lizzo/domain/format/dates";
import { useUI } from "../../shared/context/workspace";
import "./till.css";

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
