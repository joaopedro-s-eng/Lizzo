"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { X, Mail, Check } from "lucide-react";
import { parse } from "../../shared/http/client";
import { GoogleProfile } from "./google-access";
import { requestLink } from "./password-recovery";

type Personal = {
  name: string;
  representation: string;
  email: string;
  admin: boolean;
};

export function ProfileDialog({
  close,
  updated,
}: {
  close: () => void;
  updated: (p: Personal) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [person, setPerson] = useState<Personal>();
  const [error, fail] = useState("");
  const [busy, work] = useState(false);
  const [message, say] = useState("");
  const [requested, sent] = useState(false);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    let active = true;
    fetch("/api/perfil", { cache: "no-store" })
      .then((r) => parse<Personal>(r))
      .then((p) => {
        if (active) setPerson(p);
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
      dialog.close();
    };
  }, []);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !person) return;
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name")).trim();
    const representation = String(data.get("representation")).trim();
    work(true);
    fail("");
    say("");
    try {
      await parse(
        await fetch("/api/perfil", {
          method: "POST",
          headers: { "x-nexo": "1", "Content-Type": "application/json" },
          body: JSON.stringify({ action: "save", name, representation }),
        }),
      );
      const next = { ...person, name, representation };
      setPerson(next);
      updated(next);
      say("Perfil atualizado.");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  async function recover() {
    if (busy || requested) return;
    work(true);
    fail("");
    say("");
    try {
      await requestLink();
      sent(true);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="profile-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="dialog">
        <div className="dialog-head flex between">
          <h2 id="profile-title">Meu perfil</h2>
          <button
            className="icon"
            disabled={busy}
            aria-label="Fechar perfil"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {!person && !error && <p>Carregando perfil…</p>}
        {person && (
          <>
            <div className="profile-summary">
              <b>{person.email}</b>
              <small>
                {person.admin
                  ? "Administrador da plataforma"
                  : "Conta de usuário"}{" "}
                · E-mail de login somente para leitura
              </small>
            </div>
            <form className="stack" onSubmit={save}>
              <label>
                Nome de exibição
                <input
                  name="name"
                  required
                  maxLength={120}
                  defaultValue={person.name}
                  autoComplete="name"
                />
              </label>
              <label>
                Cargo ou representação
                <input
                  name="representation"
                  maxLength={80}
                  defaultValue={person.representation}
                  placeholder="Ex. Diretora comercial"
                />
              </label>
              <small>O cargo é descritivo e não altera suas permissões.</small>
              <button className="primary" disabled={busy}>
                <Check />
                Salvar alterações
              </button>
            </form>
            {message && <p role="status">{message}</p>}
            <GoogleProfile />
            <div className="recovery-section">
              <h3>Segurança da conta</h3>
              {requested ? (
                <p role="status">
                  Solicitação recebida. Confira o e-mail cadastrado e a pasta de
                  spam. O link vale por 15 minutos.
                </p>
              ) : (
                <>
                  <p>
                    Para redefinir a senha, abra o link enviado ao seu e-mail de
                    login.
                  </p>
                  <button
                    className="outline"
                    type="button"
                    disabled={busy}
                    onClick={recover}
                  >
                    <Mail />
                    Enviar link de redefinição
                  </button>
                </>
              )}
            </div>
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </dialog>
  );
}
