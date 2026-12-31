"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  KeyRound,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import {
  passwordMinLength,
  passwordMaxLength,
  passwordRange,
  passwordHint,
  validNewPassword,
} from "@lizzo/contracts/auth/password-policy";
import { parse } from "../../shared/http/client";
import "./platform-accounts.css";

type Account = {
  name: string;
  email: string;
  creator: string | null;
  created: number;
  slot: number | null;
  pending: boolean;
};
type Page = { items: Account[]; hasNext: boolean };

function CreateAccount({
  close,
  created,
}: {
  close: () => void;
  created: (role: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [isFounder, selectFounder] = useState(false);
  const [busy, work] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const initial = String(fields.get("initial"));
    if (!validNewPassword(initial)) return fail(passwordHint);
    if (initial !== fields.get("confirmation"))
      return fail("As senhas iniciais não coincidem.");
    if (initial === fields.get("current"))
      return fail("A senha inicial precisa ser diferente da sua senha.");
    work(true);
    fail("");
    try {
      await parse(
        await fetch("/api/contas", {
          method: "POST",
          cache: "no-store",
          headers: { "x-nexo": "1", "Content-Type": "application/json" },
          body: JSON.stringify({
            name: fields.get("name"),
            email: fields.get("email"),
            role: isFounder ? "founder" : "user",
            initial,
            confirmation: fields.get("confirmation"),
            current: fields.get("current"),
            confirmFounder: isFounder && fields.has("confirmFounder"),
          }),
        }),
      );
      created(isFounder ? "Conta de fundador" : "Conta comum");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  return (
    <dialog
      ref={ref}
      className="wide account-modal"
      aria-labelledby="new-account-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        method="post"
        className="dialog"
        autoComplete="off"
        onSubmit={submit}
      >
        <div className="flex between dialog-head">
          <h2 id="new-account-title">Nova conta</h2>
          <button
            disabled={busy}
            type="button"
            className="icon"
            aria-label="Fechar"
            onClick={close}
          >
            <X />
          </button>
        </div>
        <div className="account-role" role="group" aria-label="Tipo de conta">
          <button
            type="button"
            aria-pressed={!isFounder}
            disabled={busy}
            onClick={() => {
              selectFounder(false);
              fail("");
            }}
          >
            <UserRound />
            Conta comum
          </button>
          <button
            type="button"
            aria-pressed={isFounder}
            disabled={busy}
            onClick={() => {
              selectFounder(true);
              fail("");
            }}
          >
            <ShieldCheck />
            Fundador
          </button>
        </div>
        <p className="account-note">
          {isFounder
            ? "Acesso ao painel, às solicitações de suporte e à criação de outros fundadores. Operar uma loja continua dependendo de autorização do dono."
            : "A pessoa poderá contratar um plano ou aceitar um convite de uma empresa. O cadastro não cria uma loja nem gera cobrança."}
        </p>
        <div className="account-pair">
          <label>
            Nome
            <input
              autoComplete="off"
              name="name"
              required
              minLength={2}
              maxLength={120}
              placeholder="Nome completo"
            />
          </label>
          <label>
            E-mail
            <input
              type="email"
              name="email"
              required
              maxLength={254}
              autoCapitalize="none"
              autoComplete="off"
              placeholder="nome@empresa.com"
            />
          </label>
        </div>
        <div>
          <div className="account-pair">
            <label>
              Senha inicial
              <input
                name="initial"
                type="password"
                required
                autoComplete="new-password"
                minLength={passwordMinLength}
                maxLength={passwordMaxLength}
                placeholder={passwordRange}
              />
            </label>
            <label>
              Repetir senha inicial
              <input
                name="confirmation"
                type="password"
                required
                autoComplete="new-password"
                minLength={passwordMinLength}
                maxLength={passwordMaxLength}
              />
            </label>
          </div>
          <small className="account-help">
            Entregue a senha por um canal privado. A troca será obrigatória no
            primeiro acesso.
          </small>
        </div>
        <label>
          Sua senha de fundador
          <input
            type="password"
            name="current"
            required
            maxLength={passwordMaxLength}
            autoComplete="current-password"
            placeholder="Confirme sua identidade"
          />
        </label>
        {isFounder && (
          <label className="account-consent">
            <input type="checkbox" name="confirmFounder" required />
            Confirmo que esta pessoa pode administrar a plataforma e criar
            outros fundadores.
          </label>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <footer className="actions">
          <button
            type="button"
            disabled={busy}
            className="outline"
            onClick={close}
          >
            Cancelar
          </button>
          <button type="submit" className="primary" disabled={busy}>
            <UserPlus />
            {busy ? "Criando…" : isFounder ? "Criar fundador" : "Criar conta"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

export function PlatformAccounts() {
  const [show, setShow] = useState(false),
    [message, notify] = useState("");
  const [page, go] = useState(1),
    [query, search] = useState(""),
    [version, refresh] = useState(0);
  const [result, set] = useState<Page>(),
    [error, fail] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          const params = new URLSearchParams({
            page: String(page),
            q: query.trim(),
          });
          const response = await fetch("/api/contas?" + params, {
            cache: "no-store",
            signal: abort.signal,
          });
          const next = await parse<Page>(response);
          if (!abort.signal.aborted) {
            set(next);
            fail("");
          }
        } catch (e) {
          if (!abort.signal.aborted) fail((e as Error).message);
        }
      },
      query ? 250 : 0,
    );
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [page, query, version]);
  function reload() {
    refresh((v) => v + 1);
    set(undefined);
    fail("");
  }
  return (
    <section className="card platform-card stack account-panel">
      <div className="flex between wrap">
        <div>
          <h2>Contas de acesso</h2>
          <p>Fundadores e contas criadas pelo painel.</p>
        </div>
        <button
          className="primary"
          disabled={!!error || !result}
          onClick={() => {
            notify("");
            setShow(true);
          }}
        >
          <UserPlus />
          Nova conta
        </button>
      </div>
      {message && (
        <div className="account-success flex" role="status">
          <CircleCheck />
          <span>
            {message} criada. A pessoa deve entrar com a senha inicial e
            escolher a nova senha. Nenhum e-mail foi enviado.
          </span>
          <button
            className="icon"
            aria-label="Dispensar aviso"
            onClick={() => notify("")}
          >
            <X />
          </button>
        </div>
      )}
      <div className="flex between">
        <div className="directory-search">
          <Search />
          <input
            aria-label="Buscar conta"
            type="search"
            placeholder="Buscar por nome"
            maxLength={120}
            value={query}
            onChange={(e) => {
              search(e.target.value);
              go(1);
              set(undefined);
              fail("");
            }}
          />
        </div>
        <button
          type="button"
          className="icon"
          aria-label="Atualizar contas"
          title="Atualizar contas"
          onClick={reload}
        >
          <RefreshCw />
        </button>
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : !result ? (
        <div className="flex" role="status">
          <LoaderCircle className="spin" />
          Carregando contas…
        </div>
      ) : (
        <>
          <div className="accounts-grid">
            <div className="account-line account-head">
              <span>Pessoa</span>
              <span>Perfil</span>
              <span>Situação</span>
              <span>Cadastro</span>
            </div>
            {result.items.map((item, index) => (
              <div key={index} className="account-line">
                <div className="account-person flex">
                  <span className="account-avatar">
                    {item.slot ? <ShieldCheck /> : <UserRound />}
                  </span>
                  <div>
                    <b>{item.name}</b>
                    <small>{item.email}</small>
                  </div>
                </div>
                <span>
                  {item.slot ? "Fundador " + item.slot : "Conta comum"}
                </span>
                <span className={"badge " + (item.pending ? "warn" : "good")}>
                  {item.pending ? (
                    <>
                      <KeyRound />
                      Aguardando troca
                    </>
                  ) : (
                    "Ativa"
                  )}
                </span>
                <div className="account-creator">
                  {new Date(item.created).toLocaleDateString("pt-BR")}
                  <small>
                    {item.creator ? "Por " + item.creator : "Cadastro inicial"}
                  </small>
                </div>
              </div>
            ))}
            {!result.items.length && (
              <p className="platform-empty">Nenhuma conta encontrada.</p>
            )}
          </div>
          {(page > 1 || result.hasNext) && (
            <div className="flex between">
              <small>Página {page}</small>
              <div className="flex">
                <button
                  className="outline"
                  disabled={page === 1}
                  onClick={() => {
                    go(page - 1);
                    set(undefined);
                  }}
                >
                  <ChevronLeft />
                  Anterior
                </button>
                <button
                  className="outline"
                  disabled={!result.hasNext}
                  onClick={() => {
                    go(page + 1);
                    set(undefined);
                  }}
                >
                  Próxima
                  <ChevronRight />
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {show && (
        <CreateAccount
          close={() => setShow(false)}
          created={(role) => {
            setShow(false);
            search("");
            go(1);
            notify(role);
            reload();
          }}
        />
      )}
    </section>
  );
}
