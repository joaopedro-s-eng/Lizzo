"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import type { Entry } from "@lizzo/contracts/records/entry";
import { today } from "@lizzo/domain/format/dates";
import { photoPath } from "../media/photo-path";
import { useUI } from "../context/workspace";
import { SymbolIcon, initials } from "./icons";

export function Badge({ status }: { status: string }) {
  const tone = [
    "Recebido",
    "Pago",
    "Entregue",
    "Concluído",
    "Ativo",
    "Em dia",
    "Pronto",
    "Retirado",
    "Disponível",
    "Confirmado",
  ].includes(status)
    ? "good"
    : ["Cancelado", "Arquivado", "Vencido", "Em atraso", "Esgotado"].includes(
          status,
        )
      ? "bad"
      : ["Em trânsito", "Em preparo", "Agendado"].includes(status)
        ? "blue"
        : "warn";
  return <span className={"badge " + tone}>{status}</span>;
}

export function stateOf(e: Entry) {
  if (e.status === "Arquivado") return e.status;
  if (e.kind === "stock")
    return e.quantity === 0
      ? "Esgotado"
      : e.quantity! <= e.min!
        ? "Estoque baixo"
        : "Disponível";
  if (
    e.kind === "finance" &&
    e.status === "Pendente" &&
    e.due &&
    e.due < today()
  )
    return "Em atraso";
  if (e.kind === "finance" && e.status === "Pago" && e.direction === "Entrada")
    return "Recebido";
  return e.status;
}

export function EntryIcon({ e }: { e: Entry }) {
  const { s } = useUI();
  if (e.photo)
    return (
      <img className="item-photo" alt="" src={photoPath(s.org.id, e.photo)} />
    );
  if (e.direction)
    return (
      <span
        className={"record-icon " + (e.direction === "Saída" ? "out" : "in")}
      >
        {e.direction === "Entrada" ? <ArrowDownLeft /> : <ArrowUpRight />}
      </span>
    );
  return (
    <span className="record-icon">
      {["clients", "staff"].includes(e.kind) ? (
        initials(e.name)
      ) : (
        <SymbolIcon k={e.kind} />
      )}
    </span>
  );
}
