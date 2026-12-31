"use client";

import { Vault } from "lucide-react";
import type { Session } from "@lizzo/contracts/workspace/session";
import { currentTill } from "@lizzo/domain/finance/current-till";
import { formatMoney } from "@lizzo/domain/format/money";
import { mainRegister } from "@lizzo/contracts/team/operators";
import { useUI } from "../../shared/context/workspace";

export const registersOf = (s: Session) => s.registers ?? [mainRegister];

export function RegisterPick({
  value,
  onChange,
  info = false,
  label = "Caixa",
}: {
  value: string;
  onChange: (id: string) => void;
  info?: boolean;
  label?: string;
}) {
  const { s } = useUI();
  const boxes = registersOf(s);
  if (!boxes.length)
    return (
      <p className="error">
        Nenhum caixa atribuído ao seu perfil. Solicite acesso ao titular.
      </p>
    );
  const box = boxes.find((r) => r.id === value);
  const shift = currentTill(s.entries, value);
  return (
    <div className="register-pick">
      <label>
        <span>
          <Vault /> {label}
        </span>
        <select
          name="registerId"
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          {boxes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {r.cashier || "Sem operador fixo"}
            </option>
          ))}
        </select>
      </label>
      {info && box && (
        <small>
          {shift.open
            ? "Aberto · Saldo " + formatMoney(shift.balance)
            : "Fechado"}{" "}
          · {box.cashier || "Sem operador fixo"}
        </small>
      )}
    </div>
  );
}
