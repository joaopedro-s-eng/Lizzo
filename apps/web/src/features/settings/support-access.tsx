"use client";

import { ShieldCheck } from "lucide-react";
import { label } from "@lizzo/domain/companies/modules";
import { useUI } from "../../shared/context/workspace";

const supportActions: Record<string, string> = {
  till: "Movimentação de caixa",
  receive: "Entrada de mercadorias",
  variants: "Criação de grade",
  "support-grant": "Suporte autorizado pelo dono",
  "support-revoke": "Suporte encerrado pelo dono",
  configure: "Configurações alterada",
  sell: "Venda registrada",
  settle: "Recebimento registrado",
  void: "Venda estornada",
  save: "Cadastro salvo",
  archive: "Registro arquivado",
  status: "Situação alterada",
  move: "Estoque movimentado",
};

export function SupportAccess({ now }: { now: number }) {
  const { s, show, busy } = useUI();
  if (!s.org.manager || !s.support) return null;
  const { expires, events, founders, activeSlot } = s.support;
  const activeFounder = founders.find((f) => f.slot === activeSlot);
  const active = !!expires && expires > now;
  return (
    <section className="card config-card stack support-card">
      <div className="flex between wrap">
        <h2 className="flex">
          <ShieldCheck />
          Suporte do fundador
        </h2>
        <span className={active ? "badge good" : "badge"}>
          {active ? "Autorizado" : "Sem autorização"}
        </span>
      </div>
      <p>
        {active
          ? (activeFounder
              ? activeFounder.name + " (fundador " + activeFounder.slot + ")"
              : "O fundador autorizado") +
            " pode operar e personalizar esta empresa até " +
            new Date(expires).toLocaleString("pt-BR") +
            "."
          : "Só você pode autorizar um fundador do Lizzo a operar e personalizar sua empresa por 24 horas."}{" "}
        Você pode encerrar o suporte a qualquer momento.
      </p>
      <div>
        <button
          className={active ? "outline" : "primary"}
          disabled={busy}
          onClick={() =>
            show({ type: active ? "support-revoke" : "support-grant" })
          }
        >
          {active ? "Encerrar suporte" : "Autorizar suporte"}
        </button>
      </div>
      {!!events.length && (
        <details>
          <summary>Atividade do fundador e autorizações</summary>
          <small>Últimas 10 alterações registradas nesta empresa.</small>
          {events.map((event) => (
            <div className="member flex between wrap" key={event.revision}>
              <span>
                {supportActions[event.action] ?? "Alteração"}
                {event.slot ? " · Fundador " + event.slot : ""}
                {event.module ? " · " + label(s.org.config, event.module) : ""}
              </span>
              <small>{new Date(event.created).toLocaleString("pt-BR")}</small>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
