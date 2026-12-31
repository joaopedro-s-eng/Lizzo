"use client";

import { RegisterPick, registersOf } from "./register-picker";
import { useState } from "react";
import { currentTill } from "@lizzo/domain/finance/current-till";
import { formatMoney } from "@lizzo/domain/format/money";
import { useUI } from "../../shared/context/workspace";
import { Dialog, Footer } from "../../shared/ui/dialog";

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
