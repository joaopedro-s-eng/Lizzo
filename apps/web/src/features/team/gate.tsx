"use client";

import { passwordMaxLength } from "@lizzo/contracts/auth/password-policy";
import { useState } from "react";
import { KeyRound, LogOut } from "lucide-react";
import { parse } from "../../shared/http/client";
import { Mark } from "../../shared/ui/icons";

export async function seatAction(body: Record<string, unknown>) {
  await parse(
    await fetch("/api/operador", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-nexo": "1" },
      body: JSON.stringify(body),
    }),
  );
  localStorage.setItem("nexo-account-changed", String(Date.now()));
  location.reload();
}

export function Gate({ logout }: { logout: () => void }) {
  const [busy, setBusy] = useState(false),
    [error, fail] = useState("");
  return (
    <div className="gate">
      <form
        className="card staff-panel stack seat-login"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await seatAction({
              action: "login",
              ...Object.fromEntries(new FormData(e.currentTarget)),
            });
          } catch (err) {
            fail((err as Error).message);
            setBusy(false);
          }
        }}
      >
        <div className="wordmark">
          <Mark />
          Lizzo
        </div>
        <h1>Identifique-se</h1>
        <p>
          Use seu perfil de acesso. Para gerenciar a empresa, entre com o código{" "}
          <b>titular</b>.
        </p>
        <label>
          Nome ou código de usuário
          <input name="login" autoComplete="username" required maxLength={64} />
        </label>
        <label>
          Senha do perfil
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            maxLength={passwordMaxLength}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          <KeyRound />
          Entrar no perfil
        </button>
        <button type="button" className="text-link" onClick={logout}>
          <LogOut />
          Sair da empresa
        </button>
      </form>
    </div>
  );
}
