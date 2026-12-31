"use client";
import {
  passwordMinLength,
  passwordMaxLength,
  passwordHint,
  validNewPassword,
} from "@lizzo/contracts/auth/password-policy";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, KeyRound, Mail, LoaderCircle } from "lucide-react";
import { Mark } from "../../shared/ui/icons";
import { parse } from "../../shared/http/client";
import { ThemePicker } from "../../shared/theme/theme";

async function auth(body: object) {
  return parse(
    await fetch("/api/auth", {
      method: "POST",
      headers: { "x-nexo": "1", "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    }),
  );
}
export const requestLink = (email?: string) =>
  auth(
    email === undefined
      ? { action: "recover-me" }
      : { action: "recover", email },
  );

export function Recovery({ reset = false }: { reset?: boolean }) {
  const token = useRef("");
  const [stage, show] = useState<
    "request" | "checking" | "invalid" | "reset" | "sent" | "done"
  >(reset ? "checking" : "request");
  const [busy, work] = useState(false);
  const [error, fail] = useState("");
  useEffect(() => {
    if (!reset) return;
    if (!token.current) {
      token.current =
        new URLSearchParams(location.hash.slice(1)).get("token") || "";
      history.replaceState(history.state, "", location.pathname);
    }
    let active = true;
    const check = async () => {
      if (!/^[0-9a-f]{64}$/.test(token.current))
        throw Error("Abra o link recebido no seu e-mail ou solicite um novo.");
      await auth({ action: "check-reset", token: token.current });
    };
    check()
      .then(() => {
        if (active) show("reset");
      })
      .catch((e) => {
        if (active) {
          fail(e.message);
          show("invalid");
        }
      });
    return () => {
      active = false;
    };
  }, [reset]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fields = new FormData(e.currentTarget);
    fail("");
    work(true);
    try {
      if (stage === "request") {
        await requestLink(String(fields.get("email")));
        show("sent");
      } else if (stage === "reset") {
        if (!validNewPassword(String(fields.get("password"))))
          throw Error(passwordHint);
        if (fields.get("password") !== fields.get("confirmation"))
          throw Error("A confirmação está diferente da nova senha.");
        await auth({
          action: "reset",
          token: token.current,
          password: fields.get("password"),
          confirmation: fields.get("confirmation"),
        });
        token.current = "";
        show("done");
        try {
          localStorage.setItem("nexo-account-changed", String(Date.now()));
        } catch {
          /* Sessões já foram encerradas pelo servidor. */
        }
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  const titles = {
    request: "Esqueceu a senha?",
    checking: "Verificando seu link",
    invalid: "Link indisponível",
    reset: "Crie uma nova senha",
    sent: "Confira seu e-mail",
    done: "Senha redefinida",
  };
  const Icon = stage === "done" ? CheckCircle2 : reset ? KeyRound : Mail;
  return (
    <div className="recovery-page">
      <header className="flex between">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- A navegação nativa também funciona no Worker Vinext. */}
        <a className="wordmark" href="/">
          <Mark />
          Lizzo
        </a>
        <ThemePicker />
      </header>
      <main className="card recovery-card">
        <div className="recovery-symbol">
          <Icon />
        </div>
        <h1>{titles[stage]}</h1>
        {stage === "checking" && (
          <LoaderCircle className="spin" aria-label="Verificando" />
        )}
        {stage === "request" && (
          <p>Informe o e-mail de login para receber um link de redefinição.</p>
        )}
        {stage === "sent" && (
          <p role="status">
            Se houver uma conta com esse e-mail, você receberá um link válido
            por 15 minutos. Confira também a pasta de spam.
          </p>
        )}
        {stage === "done" && (
          <p role="status">
            Todas as sessões dessa conta foram encerradas. Entre novamente com a
            nova senha.
          </p>
        )}
        {stage === "reset" && (
          <p>
            {passwordHint} A nova senha encerra as sessões abertas em todos os
            dispositivos.
          </p>
        )}
        {(stage === "request" || stage === "reset") && (
          <form method="post" className="stack" onSubmit={submit}>
            {stage === "request" ? (
              <label>
                E-mail de login
                <input
                  name="email"
                  type="email"
                  maxLength={254}
                  autoComplete="email"
                  required
                  placeholder="voce@empresa.com"
                />
              </label>
            ) : (
              <>
                <label>
                  Nova senha
                  <input
                    name="password"
                    type="password"
                    minLength={passwordMinLength}
                    maxLength={passwordMaxLength}
                    autoComplete="new-password"
                    required
                  />
                </label>
                <label>
                  Confirme a nova senha
                  <input
                    name="confirmation"
                    type="password"
                    minLength={passwordMinLength}
                    maxLength={passwordMaxLength}
                    autoComplete="new-password"
                    required
                  />
                </label>
              </>
            )}
            <button className="primary" disabled={busy}>
              {busy && <LoaderCircle className="spin" />}
              {stage === "request"
                ? "Enviar link de redefinição"
                : "Redefinir senha"}
            </button>
          </form>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {(stage === "invalid" || (stage === "reset" && error)) && (
          <a className="outline" href="/recuperar-senha">
            Solicitar novo link
          </a>
        )}
        {stage === "sent" && (
          <button className="text-link" onClick={() => show("request")}>
            Usar outro e-mail
          </button>
        )}
        <a
          className={stage === "done" ? "primary" : "text-link"}
          href="/entrar"
        >
          {stage === "done" ? "Entrar no Lizzo" : "Voltar ao login"}
        </a>
      </main>
    </div>
  );
}
