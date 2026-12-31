"use client";
import { passwordMaxLength } from "@lizzo/contracts/auth/password-policy";
import { useEffect, useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { parse } from "../../shared/http/client";

export const googleMessages: Record<string, string> = {
  vincular:
    "Esta conta precisa ser vinculada. Entre com sua senha e escolha Meu perfil → Vincular Google.",
  vinculado: "Google vinculado. No próximo acesso, use Continuar com Google.",
  indisponivel:
    "Google indisponível neste ambiente. Entre com sua senha do Lizzo.",
  expirado: "A tentativa de acesso expirou ou já foi usada. Comece novamente.",
  cancelado: "A entrada com Google foi cancelada.",
  sessao: "Sua sessão mudou. Entre novamente e confira a conta.",
  diferente:
    "Escolha a conta Google com o mesmo e-mail do seu perfil no Lizzo.",
  identidade:
    "Não foi possível confirmar o e-mail e a identidade do Google. Tente outra conta.",
  falha:
    "O Google não concluiu o acesso. Tente novamente ou entre com a senha do Lizzo.",
};
const localReasons = {
  key: "Falta a chave publicável do Supabase",
  settings: "Configure o Google no ambiente local",
  database: "Confira o banco de homologação local",
  origin: "Abra o endereço local configurado",
};
type LocalIssue = keyof typeof localReasons;

export function GoogleSetup({ issue }: { issue: LocalIssue }) {
  return (
    <details className="google-setup" id="google-setup">
      <summary>{localReasons[issue]}</summary>
      {issue === "database" ? (
        <p>
          Reinicie com <code>npm run homologar</code> para conferir as migrações
          do banco local.
        </p>
      ) : issue === "origin" ? (
        <p>
          Use o endereço indicado no terminal, inclusive o mesmo nome de host e
          a mesma porta.
        </p>
      ) : (
        <>
          {issue === "key" ? (
            <p>
              Em Supabase → Settings → API Keys, copie a chave publicável para{" "}
              <code>SUPABASE_PUBLISHABLE_KEY</code> em{" "}
              <code>.env.email.local</code>.
            </p>
          ) : (
            <p>
              Confira as variáveis de <code>.env.email.local</code> com{" "}
              <code>npm run google:check -- --worker</code>.
            </p>
          )}
          <p>
            Autorize o retorno no Supabase em Authentication → URL Configuration
            → Redirect URLs.
          </p>
          <code>http://127.0.0.1:5194/api/auth/google/callback</code>
          <p>
            Salve e reinicie com <code>npm run homologar</code>.
          </p>
        </>
      )}
    </details>
  );
}

export function useGoogleAccess() {
  const [state, set] = useState<{
    available: boolean;
    linked?: boolean;
    localIssue?: LocalIssue;
  }>({
    available: false,
  });
  useEffect(() => {
    let active = true;
    fetch("/api/auth/google", { cache: "no-store" })
      .then((r) => parse<typeof state>(r))
      .then((result) => {
        if (active) set(result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return { ...state, clearLink: () => set({ available: true, linked: false }) };
}
export async function googleAccess(payload: object) {
  const result = await parse<{ url?: string; linked?: boolean }>(
    await fetch("/api/auth/google", {
      method: "POST",
      headers: { "x-nexo": "1", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    }),
  );
  if (result.url) location.assign(result.url);
  else if (result.linked !== false) throw Error("Tente novamente.");
}
export function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.09-1.92 3.27-4.75 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.25 1.05-3.72 1.05-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1A6.61 6.61 0 0 1 5.49 12c0-.73.12-1.43.35-2.1V7.06H2.16a11 11 0 0 0 0 9.88Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.84 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"
      />
    </svg>
  );
}
export function GoogleProfile() {
  const { available, linked, clearLink, localIssue } = useGoogleAccess();
  const [confirm, setConfirm] = useState(false),
    [busy, work] = useState(false),
    [error, fail] = useState("");
  if (!available)
    return localIssue ? (
      <section className="recovery-section">
        <h3>Conta Google</h3>
        <GoogleSetup issue={localIssue} />
      </section>
    ) : null;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = String(new FormData(form).get("password"));
    work(true);
    fail("");
    try {
      await googleAccess({ action: linked ? "unlink" : "link", password });
      if (linked) {
        clearLink();
        setConfirm(false);
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      form.reset();
      work(false);
    }
  }
  return (
    <section className="recovery-section">
      <h3>Conta Google</h3>
      <p>
        {linked
          ? "Google vinculado ao seu e-mail de login."
          : "Use a conta Google com o mesmo e-mail do Lizzo."}
      </p>
      {!confirm ? (
        <button
          type="button"
          className="outline google-button"
          onClick={() => setConfirm(true)}
        >
          <GoogleMark />
          {linked ? "Desvincular Google" : "Vincular Google"}
        </button>
      ) : (
        <form className="stack" method="post" onSubmit={submit}>
          <label>
            Confirme sua senha do Lizzo
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={passwordMaxLength}
            />
          </label>
          {linked && (
            <small>
              Ao desvincular, as outras sessões do Lizzo serão encerradas. Se
              você só usa o Google, defina uma senha pelo link de recuperação
              antes de continuar.
            </small>
          )}
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <div className="flex wrap">
            <button className="primary" disabled={busy}>
              {busy && <LoaderCircle className="spin" />}
              {linked ? "Confirmar desvinculação" : "Escolher conta Google"}
            </button>
            <button
              className="text-link"
              type="button"
              disabled={busy}
              onClick={() => {
                setConfirm(false);
                fail("");
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
