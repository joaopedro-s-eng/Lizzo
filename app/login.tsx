"use client";
import {
  GoogleMark,
  GoogleSetup,
  googleAccess,
  googleMessages,
  useGoogleAccess,
} from "./google-access";
import { ThemePicker } from "./theme";
import { useState, useEffect, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  User,
  LoaderCircle,
  FlaskConical,
  ShieldCheck,
} from "lucide-react";
import { Mark, parse } from "./ui";
import Workspace from "./workspace";
import { Checkout } from "./commercial";
type Mode = "signup" | "setup" | "register" | "login";
function Artwork() {
  return (
    <section className="nexo-art" aria-hidden="true">
      <div className="wordmark">
        <Mark />
        Lizzo
      </div>
      <svg viewBox="0 0 680 730" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="leaf" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#9cffe0" />
            <stop offset=".54" stopColor="#20c69e" />
            <stop offset="1" stopColor="#065c51" />
          </linearGradient>
          <linearGradient id="fade" x1="0" x2=".42" y1=".1" y2="1">
            <stop stopColor="#57e6b1" />
            <stop offset="1" stopColor="#006050" />
          </linearGradient>
          <pattern
            id="pin"
            width="26"
            height="26"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1" cy="1" r=".85" fill="#e6fff5" opacity=".22" />
          </pattern>
        </defs>
        <rect width="680" height="730" fill="url(#pin)" />
        {Array.from({ length: 46 }, (_, i) => (
          <path
            key={i}
            d={`M -100 ${640 - i * 3.6} C 170 ${670 - i * 5}, 400 ${-35 + i * 8}, 760 ${265 + i * 4}`}
            fill="none"
            stroke="#bafce4"
            opacity=".13"
            strokeWidth=".85"
          />
        ))}
        <g transform="translate(167 212)">
          {[0, 1, 2].map((k) => (
            <g
              key={k}
              transform={`translate(${k * 117} ${k === 1 ? 4 : 0}) skewY(${k === 1 ? 29 : -29}) translate(0 ${k === 1 ? 0 : 63})`}
            >
              <rect
                x="0"
                y="0"
                width="108"
                height="257"
                rx="15"
                fill={k === 1 ? "url(#fade)" : "url(#leaf)"}
                stroke="#abffe8"
                strokeOpacity=".58"
                strokeWidth="1.4"
              />
              {Array.from({ length: 23 }, (_, j) => (
                <path
                  key={j}
                  d={`M ${6 + j * 4.3} 16 V 241`}
                  stroke="#09554c"
                  strokeOpacity=".15"
                  strokeWidth="1.2"
                />
              ))}
            </g>
          ))}
        </g>
      </svg>
      <div className="art-foot">Gestão empresarial</div>
    </section>
  );
}
export default function Access({
  destination,
}: {
  destination: "admin" | "login" | "subscribe";
}) {
  const subscribe = destination === "subscribe";
  const [maySetup, allowSetup] = useState(false);
  const [mode, setMode] = useState<Mode>("login");
  const [phase, change] = useState<
    "check" | "login" | "in" | "outside" | "error"
  >("check");
  const [error, fail] = useState(""),
    [busy, setBusy] = useState(false),
    [shown, toggle] = useState(false);
  const [invite, store] = useState("");
  const { available: googleEnabled, localIssue } = useGoogleAccess();
  const [notice, notify] = useState("");
  async function enterGoogle() {
    if (busy || !googleEnabled) return;
    setBusy(true);
    fail("");
    try {
      await googleAccess({
        action: "login",
        destination: invite ? "login" : destination,
      });
    } catch (e) {
      fail((e as Error).message);
      setBusy(false);
    }
  }
  useEffect(() => {
    let current = true;
    const code = new URLSearchParams(location.search).get("google");
    const token = location.hash.startsWith("#convite=")
      ? location.hash.slice(9)
      : sessionStorage.getItem("nexo-invite") || "";
    if (token) {
      sessionStorage.setItem("nexo-invite", token);
      history.replaceState(null, "", "/entrar");
    }
    fetch("/api/auth", { cache: "no-store" })
      .then(async (r) => {
        if (!current) return;
        if (r.status === 401) {
          change("outside");
          return;
        }
        const state = await parse<{ setup: boolean; signedIn: boolean }>(r);
        if (!current) return;
        if (code) {
          history.replaceState(history.state, "", location.pathname);
          if (code === "ok" && state.signedIn) {
            localStorage.removeItem("nexo-active");
            localStorage.setItem("nexo-account-changed", String(Date.now()));
          } else if (code === "ok")
            fail(
              "O navegador não confirmou a sessão. Habilite os cookies e tente novamente.",
            );
          else if (Object.hasOwn(googleMessages, code)) {
            if (state.signedIn) notify(googleMessages[code]);
            else if (code !== "vinculado") fail(googleMessages[code]);
          }
        }
        store(token);
        allowSetup(state.setup);
        setMode(
          code === "vincular"
            ? "login"
            : destination === "admin" && state.setup
              ? "setup"
              : token
                ? "register"
                : subscribe
                  ? "signup"
                  : "login",
        );
        change(state.signedIn ? "in" : "login");
      })
      .catch((reason: unknown) => {
        if (!current) return;
        if (
          reason instanceof Error &&
          /Referência LZ[0-9]{2}\.$/.test(reason.message)
        )
          fail(reason.message);
        change("error");
      });
    function sync(event: StorageEvent) {
      if (event.key === "nexo-account-changed") location.reload();
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", restore);
    return () => {
      current = false;
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", restore);
    };
  }, [destination, subscribe]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    if (mode !== "login" && password !== form.get("confirm")) {
      fail("As senhas não coincidem.");
      return;
    }
    setBusy(true);
    fail("");
    try {
      const r = await fetch("/api/auth", {
        method: "POST",
        headers: { "content-type": "application/json", "x-nexo": "1" },
        body: JSON.stringify({
          action: mode,
          email: form.get("email"),
          password,
          name: form.get("name") || undefined,
          token: mode === "register" ? invite : undefined,
        }),
      });
      await parse(r);
      const session = await parse<{ signedIn: boolean }>(
        await fetch("/api/auth", { cache: "no-store" }),
      );
      if (!session.signedIn)
        throw Error(
          "Sessão não confirmada. Verifique se os cookies do site estão habilitados e entre novamente.",
        );
      localStorage.removeItem("nexo-active");
      localStorage.setItem("nexo-account-changed", String(Date.now()));
      change("in");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (phase === "in")
    return (
      <>
        {subscribe && !invite ? <Checkout /> : <Workspace />}
        {notice && (
          <div className="toast" role="status">
            {notice}
            <button
              type="button"
              onClick={() => notify("")}
              aria-label="Fechar aviso"
            >
              ×
            </button>
          </div>
        )}
      </>
    );
  const creating = mode !== "login";
  return (
    <div className="login-shell">
      <Artwork />
      <div className="login-main">
        <div className="login-top">
          <div className="wordmark">
            <Mark />
            Lizzo
          </div>
          <ThemePicker />
          <span>
            <FlaskConical />
            Homologação
          </span>
        </div>
        <div className="login-box">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- A navegação nativa também funciona no Worker Vinext. */}
          <a className="back-home" href="/">
            Voltar ao início
          </a>
          {phase === "check" ? (
            <LoaderCircle className="spin" />
          ) : phase === "outside" ? (
            <>
              <h1>Acesso privado</h1>
              <p>Entre na hospedagem para abrir o login do Lizzo.</p>
              <a
                className="primary"
                href="/signin-with-chatgpt?return_to=%2F"
                target="_top"
              >
                Acessar hospedagem
              </a>
            </>
          ) : phase === "error" ? (
            <>
              <h1>Conexão indisponível</h1>
              <p role="alert">
                {error || "Não foi possível verificar a sua sessão."}
              </p>
              <button className="outline" onClick={() => location.reload()}>
                Tentar novamente
              </button>
            </>
          ) : (
            <>
              <h1>
                {mode === "setup"
                  ? "Criar conta de administrador"
                  : mode === "register"
                    ? "Ativar meu convite"
                    : mode === "signup"
                      ? "Crie sua conta"
                      : "Entrar no Lizzo"}
              </h1>
              <p>
                {mode === "setup"
                  ? "Crie o primeiro administrador com uma senha. Depois, você poderá vincular o Google em Meu perfil."
                  : mode === "register"
                    ? "Use o e-mail que recebeu o convite e defina sua senha."
                    : subscribe
                      ? "Plano Essencial · R$ 140 por mês. Simulação sem cobrança."
                      : googleEnabled
                        ? "Escolha como quer entrar."
                        : "Entre com seu e-mail e senha."}
              </p>
              {(googleEnabled || localIssue) && mode !== "setup" && (
                <>
                  <button
                    type="button"
                    className="outline google-button"
                    onClick={enterGoogle}
                    disabled={busy || !googleEnabled}
                    aria-describedby={localIssue ? "google-setup" : undefined}
                  >
                    <GoogleMark />
                    Continuar com Google
                  </button>
                  {localIssue && <GoogleSetup issue={localIssue} />}
                  <div className="login-divider">
                    <span>ou use seu e-mail</span>
                  </div>
                </>
              )}
              <form method="post" onSubmit={submit} key={mode}>
                {creating && (
                  <label>
                    Nome
                    <div className="credential">
                      <User />
                      <input
                        name="name"
                        autoComplete="name"
                        placeholder="Seu nome"
                        maxLength={100}
                        required
                      />
                    </div>
                  </label>
                )}
                <label>
                  E-mail
                  <div className="credential">
                    <Mail />
                    <input
                      name="email"
                      type="email"
                      autoCapitalize="none"
                      autoComplete="username"
                      placeholder="voce@empresa.com"
                      required
                      maxLength={254}
                    />
                  </div>
                </label>
                <label>
                  Senha
                  <div className="credential">
                    <LockKeyhole />
                    <input
                      type={shown ? "text" : "password"}
                      name="password"
                      autoComplete={
                        creating ? "new-password" : "current-password"
                      }
                      placeholder={
                        creating ? "Mínimo de 12 caracteres" : "Sua senha"
                      }
                      minLength={creating ? 12 : 1}
                      maxLength={128}
                      required
                    />
                    <button
                      className="icon"
                      type="button"
                      aria-label={shown ? "Ocultar senha" : "Mostrar senha"}
                      onClick={() => toggle(!shown)}
                    >
                      {shown ? <EyeOff /> : <Eye />}
                    </button>
                  </div>
                </label>
                {!creating && (
                  <a className="text-link forgot-link" href="/recuperar-senha">
                    Esqueci minha senha
                  </a>
                )}
                {creating && (
                  <label>
                    Confirmar senha
                    <div className="credential">
                      <LockKeyhole />
                      <input
                        name="confirm"
                        type={shown ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Repita a senha"
                        required
                        minLength={12}
                        maxLength={128}
                      />
                    </div>
                  </label>
                )}
                {error && (
                  <div className="error" role="alert">
                    {error}
                  </div>
                )}
                <button className="primary" disabled={busy}>
                  {busy && <LoaderCircle className="spin" />}
                  {mode === "setup"
                    ? "Criar conta e entrar"
                    : mode === "signup"
                      ? "Continuar para assinatura"
                      : mode === "register"
                        ? "Criar minha conta"
                        : "Entrar"}
                </button>
                {subscribe && !invite && (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setMode(creating ? "login" : "signup");
                      fail("");
                    }}
                  >
                    {creating ? "Já tenho conta. Entrar" : "Criar uma conta"}
                  </button>
                )}
                {!subscribe && !invite && maySetup && mode === "login" && (
                  <a className="text-link" href="/administracao">
                    Configurar primeiro administrador
                  </a>
                )}
                {invite && mode !== "setup" && (
                  <button
                    className="text-link"
                    type="button"
                    onClick={() => {
                      setMode(creating ? "login" : "register");
                      fail("");
                    }}
                  >
                    {creating ? "Já tenho conta" : "Ativar meu convite"}
                  </button>
                )}
              </form>
              <div className="login-info">
                <ShieldCheck />
                {mode === "setup"
                  ? "Use uma senha exclusiva para os testes."
                  : mode === "signup"
                    ? "O cadastro não gera uma cobrança."
                    : "Acesso reservado a pessoas autorizadas."}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
