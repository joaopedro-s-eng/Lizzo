"use client";

import { useState, useEffect } from "react";
import { Trash2, UserRoundPlus } from "lucide-react";
import { useUI } from "../../shared/context/workspace";
import { SupportAccess } from "./support-access";

export function Access() {
  const { s, show } = useUI();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(tick);
  }, []);
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Acessos</h1>
          <p>
            Defina quais módulos cada pessoa pode consultar e operar em{" "}
            {s.org.config.name}.
          </p>
        </div>
        <button className="primary" onClick={() => show({ type: "invite" })}>
          <UserRoundPlus />
          Convidar pessoa
        </button>
      </div>
      <SupportAccess now={now} />
      <section className="card config-card stack">
        <h2>Pessoas com acesso</h2>
        <div className="member flex between">
          <b>{s.user}</b>
          <span className="badge good">
            {s.org.manager ? "Dono da empresa" : "Gestor do modelo"}
          </span>
        </div>
        {s.members.map((m) => (
          <div className="member flex between wrap" key={m.id}>
            <span>
              <b>{m.label}</b>
              <small>
                {m.active
                  ? "Ativo"
                  : m.expires <= now
                    ? "Convite expirado"
                    : "Convite pendente"}{" "}
                ·{" "}
                {
                  m.allowed.filter((k) => s.org.config.enabled.includes(k))
                    .length
                }{" "}
                módulos
              </small>
            </span>
            <div className="flex">
              <button
                className="outline"
                onClick={() => show({ type: "permissions", key: m.id })}
              >
                Permissões
              </button>
              <button
                className="icon"
                aria-label="Remover acesso"
                onClick={() => show({ type: "revoke", key: m.id })}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
