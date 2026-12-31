"use client";

import {
  passwordMinLength,
  passwordMaxLength,
  passwordHint,
  validNewPassword,
} from "@lizzo/contracts/auth/password-policy";
import { useState } from "react";
import { KeyRound } from "lucide-react";
import { useUI } from "../../shared/context/workspace";
import { parse } from "../../shared/http/client";

export function Security({ operator = false }: { operator?: boolean }) {
  const { s } = useUI();
  const target = operator ? "seat" : "owner";
  const [error, fail] = useState(""),
    [busy, work] = useState(false);
  return (
    <section className="card staff-panel stack">
      {!operator && (
        <>
          <h2>Senha da conta</h2>
          <p>
            Solicite um link de uso único no e-mail da conta para redefinir a
            senha.
          </p>
          <a href="/recuperar-senha">Solicitar redefinição por e-mail</a>
        </>
      )}
      {(operator || s.seats) && (
        <>
          <h2>{operator ? "Senha do perfil" : "Senha de gestão"}</h2>
          <form
            className="stack"
            style={{ maxWidth: 470 }}
            key={target}
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              if (!validNewPassword(String(fields.password))) {
                fail(passwordHint);
                return;
              }
              work(true);
              fail("");
              try {
                await parse(
                  await fetch("/api/senha", {
                    method: "POST",
                    headers: {
                      "x-nexo": "1",
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      ...fields,
                      target,
                      operatorId: s.operator?.id,
                    }),
                  }),
                );
                localStorage.setItem(
                  "nexo-account-changed",
                  String(Date.now()),
                );
                location.assign("/entrar");
              } catch (err) {
                fail((err as Error).message);
                work(false);
              }
            }}
          >
            <p>
              {operator
                ? "Altere apenas a senha do seu perfil."
                : "Esta é a senha de gestão usada com o código titular."}{" "}
              Entre novamente após salvar.
            </p>
            <label>
              Senha atual
              <input
                type="password"
                name="current"
                autoComplete="current-password"
                required
                maxLength={passwordMaxLength}
              />
            </label>
            <label>
              Nova senha · mínimo de {passwordMinLength} caracteres
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                minLength={passwordMinLength}
                required
                maxLength={passwordMaxLength}
              />
            </label>
            <label>
              Confirme a nova senha
              <input
                type="password"
                name="confirm"
                autoComplete="new-password"
                minLength={passwordMinLength}
                required
                maxLength={passwordMaxLength}
              />
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button disabled={busy} className="primary">
              <KeyRound />
              Trocar senha e entrar novamente
            </button>
          </form>
        </>
      )}
    </section>
  );
}
