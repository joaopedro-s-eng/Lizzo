"use client";

import { CheckoutButton } from "../checkout/checkout-button";
import { registersOf } from "../cash-register/register-picker";
import { MessagesSquare, Plus, Vault } from "lucide-react";
import { currentTill } from "@lizzo/domain/finance/current-till";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { formatMoney } from "@lizzo/domain/format/money";
import { photoPath } from "../../shared/media/photo-path";
import { canConfigure } from "@lizzo/domain/companies/permissions";
import { useUI } from "../../shared/context/workspace";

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
