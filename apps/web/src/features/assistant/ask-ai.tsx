"use client";

import { useState } from "react";
import { Sparkles, LoaderCircle } from "lucide-react";
import { label } from "@lizzo/domain/companies/modules";
import { useUI } from "../../shared/context/workspace";
import { post } from "../../shared/http/client";

export function AskAI() {
  const { s } = useUI();
  const [answer, set] = useState(""),
    [busy, working] = useState(false);
  return (
    <>
      <div className="page-title">
        <h1>{label(s.org.config, "ai")}</h1>
      </div>
      <form
        className="card stack config-card"
        onSubmit={async (e) => {
          e.preventDefault();
          working(true);
          const prompt = new FormData(e.currentTarget).get("query");
          try {
            set(
              (
                await post<{ answer: string }>({
                  op: "ask",
                  id: s.org.id,
                  prompt,
                })
              ).answer,
            );
          } catch (e) {
            set((e as Error).message);
          } finally {
            working(false);
          }
        }}
      >
        <p>
          {s.hasAI
            ? "Consulte os totais dos últimos 30 dias. A pergunta e os indicadores permitidos serão enviados à OpenAI."
            : "Consultas de IA estão desativadas na homologação. Nenhum dado é enviado."}
        </p>
        <textarea
          required
          rows={4}
          name="query"
          placeholder="Como variou meu saldo no período?"
          disabled={!s.hasAI}
        />
        <button disabled={!s.hasAI || busy} className="primary">
          {busy ? <LoaderCircle className="spin" /> : <Sparkles />}Consultar
        </button>
        {answer && <p className="multiline">{answer}</p>}
      </form>
    </>
  );
}
