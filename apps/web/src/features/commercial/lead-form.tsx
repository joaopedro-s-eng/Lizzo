"use client";

import { useState, useEffect, useRef, type FormEvent } from "react";
import { X, CheckCircle2, LoaderCircle } from "lucide-react";
import { submitCommercial } from "./signup";

export function LeadForm({
  close,
  initial,
}: {
  close: () => void;
  initial: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState(false),
    [busy, work] = useState(false),
    [error, fail] = useState("");
  const [id] = useState(() => crypto.randomUUID());
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    work(true);
    fail("");
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await submitCommercial({ action: "lead", id, ...fields });
      setDone(true);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  return (
    <dialog
      ref={ref}
      className="landing-dialog"
      aria-labelledby="lead-heading"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="dialog">
        <div className="flex between dialog-head">
          <h2 id="lead-heading">
            {done ? "Pedido registrado" : "Consultar plano Personalizado"}
          </h2>
          <button
            disabled={busy}
            className="icon"
            aria-label="Fechar formulário"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {done ? (
          <div className="stack">
            <CheckCircle2 className="checkout-done" />
            <p>
              Sua solicitação de teste já está no painel dos fundadores. Nenhum
              serviço foi contratado.
            </p>
            <button className="primary" onClick={close}>
              Concluir
            </button>
          </div>
        ) : (
          <form className="stack" onSubmit={send}>
            <p>
              Todos os módulos já fazem parte do Essencial. Conte quais rotinas
              você quer agilizar. Use dados fictícios nesta homologação.
            </p>
            <div className="field-grid">
              <label>
                Seu nome
                <input
                  required
                  maxLength={120}
                  name="name"
                  placeholder="Nome completo"
                />
              </label>
              <label>
                E-mail
                <input
                  required
                  type="email"
                  maxLength={254}
                  name="email"
                  placeholder="voce@empresa.com"
                />
              </label>
              <label>
                Empresa
                <input
                  required
                  maxLength={120}
                  name="business"
                  placeholder="Nome da empresa"
                />
              </label>
              <label>
                Segmento
                <input
                  name="sector"
                  required
                  defaultValue={initial}
                  maxLength={120}
                  placeholder="Ex. Barbearia"
                />
              </label>
            </div>
            <label>
              Telefone (opcional)
              <input
                name="phone"
                type="tel"
                maxLength={32}
                placeholder="(00) 00000-0000"
              />
            </label>
            <label>
              Quais tarefas você quer agilizar?
              <textarea
                rows={3}
                name="details"
                required
                minLength={8}
                maxLength={1500}
                placeholder="Ex. Quero resumir o fechamento da loja e revisar pedidos de reposição."
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              {busy && <LoaderCircle className="spin" />}Enviar solicitação
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}
