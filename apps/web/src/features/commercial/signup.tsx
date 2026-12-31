"use client";
import Link from "next/link";
import { ThemePicker } from "../../shared/theme/theme";
import { useState, useEffect, type FormEvent } from "react";
import {
  CheckCircle2,
  Inbox,
  LoaderCircle,
  Check,
  FlaskConical,
} from "lucide-react";
import { parse } from "../../shared/http/client";
import { Mark } from "../../shared/ui/icons";
import { modules } from "@lizzo/contracts/companies/modules";
import { initialModules, businessSectors } from "@lizzo/domain/companies/plans";
import { leadStates, type Lead } from "@lizzo/contracts/commercial/leads";

export const submitCommercial = async <T,>(body: Record<string, unknown>) =>
  parse<T>(
    await fetch("/api/comercial", {
      method: "POST",
      headers: { "x-nexo": "1", "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

export function LeadInbox() {
  const [items, update] = useState<Lead[]>([]);
  const [error, fail] = useState(""),
    [pending, setPending] = useState(true);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    fetch("/api/comercial?view=leads", { cache: "no-store" })
      .then((r) => parse<{ leads: Lead[] }>(r))
      .then((data) => {
        if (active) update(data.leads);
      })
      .catch((e) => {
        if (active) fail(e.message);
      })
      .finally(() => {
        if (active) setPending(false);
      });
    return () => {
      active = false;
    };
  }, [revision]);
  async function move(id: string, state: Lead["state"]) {
    setPending(true);
    fail("");
    try {
      await submitCommercial({ action: "lead-state", id, state });
      update(items.map((item) => (item.id === id ? { ...item, state } : item)));
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  const count = items.filter((x) => x.state === "Nova").length;
  return (
    <details open className="card inbox-panel">
      <summary>
        <Inbox />
        Consultas sobre o Personalizado{" "}
        <span>
          {count} {count === 1 ? "nova" : "novas"}
        </span>
      </summary>
      <button
        className="text-link"
        disabled={pending}
        onClick={() => {
          setPending(true);
          fail("");
          refresh((n) => n + 1);
        }}
      >
        Atualizar lista
      </button>
      {error && <p role="alert">{error}</p>}
      {!pending && !items.length && (
        <p>Os pedidos enviados pela página inicial aparecerão aqui.</p>
      )}
      {items.map((x) => (
        <div className="inbox-lead" key={x.id}>
          <div>
            <h3>
              {x.business} · {x.sector}
            </h3>
            <small>
              {new Date(x.created).toLocaleString("pt-BR")} · {x.name} ·{" "}
              {x.email}
              {x.phone && " · " + x.phone}
            </small>
            <p>{x.details}</p>
          </div>
          <select
            disabled={pending}
            aria-label={"Situação de " + x.business}
            value={x.state}
            onChange={(e) => move(x.id, e.target.value as Lead["state"])}
          >
            {leadStates.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
      ))}
    </details>
  );
}
export function Checkout() {
  const [sector, setSector] = useState("");
  const [email, setEmail] = useState(""),
    [company, complete] = useState(""),
    [error, fail] = useState(""),
    [pending, setPending] = useState(false);
  useEffect(() => {
    fetch("/api/comercial", { cache: "no-store" })
      .then((r) =>
        parse<{
          admin: boolean;
          subscription?: { company: string };
          email: string;
        }>(r),
      )
      .then((data) => {
        if (data.admin) {
          location.replace("/administracao");
          return;
        }
        setEmail(data.email);
        if (data.subscription) complete(data.subscription.company);
      })
      .catch((e) => fail(e.message));
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const form = new FormData(e.currentTarget);
    setPending(true);
    fail("");
    try {
      const data = await submitCommercial<{ company: string }>({
        action: "simulate",
        confirmSimulation: form.get("sim") === "on",
        business: form.get("business"),
        sector: form.get("sector"),
      });
      complete(data.company);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="checkout">
      <div className="checkout-head">
        <Link className="wordmark" href="/">
          <Mark />
          Lizzo
        </Link>
        <ThemePicker />
        <span>
          <FlaskConical />
          Homologação
        </span>
      </div>
      <div className="checkout-card card">
        {company ? (
          <div className="stack">
            <CheckCircle2 className="checkout-done" />
            <h1>Seu sistema está pronto</h1>
            <p>Plano Essencial em simulação. Nenhum pagamento foi realizado.</p>
            <a
              className="primary"
              href="/entrar"
              onClick={() => localStorage.setItem("nexo-active", company)}
            >
              Acessar minha empresa
            </a>
          </div>
        ) : (
          <>
            <div className="checkout-summary">
              <small>RESUMO DA ASSINATURA</small>
              <h1>Plano Essencial</h1>
              <strong>
                R$ 140 <small>/ mês</small>
              </strong>
              <p>
                Todos os módulos de gestão para uma empresa. Como dono, você
                pode escolher os módulos, criar campos e ajustar a marca.
              </p>
              <p className="flex">
                <Check />
                Cobrança de hoje <b>R$ 0,00</b>
              </p>
            </div>
            <form onSubmit={submit} className="stack">
              <h2>Configure sua empresa</h2>
              <p>{email}</p>
              <label>
                Nome da empresa
                <input
                  maxLength={120}
                  required
                  name="business"
                  placeholder="Ex. Padaria do Bairro"
                />
              </label>
              <label>
                Ramo de atividade
                <select
                  name="sector"
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  required
                >
                  <option value="">Escolha o ramo da empresa</option>
                  {businessSectors.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {sector && (
                <div className="stack" role="status">
                  <b>Módulos iniciais</b>
                  <p>
                    {initialModules(sector)
                      .map((k) => modules[k as keyof typeof modules][0])
                      .join(" · ")}
                  </p>
                  <small>
                    Você pode mudar os módulos em Configurações. Cada acesso da
                    equipe terá permissões próprias.
                  </small>
                </div>
              )}
              <label className="sim-check">
                <input type="checkbox" required name="sim" />
                Entendo que esta é uma simulação sem cobrança real ou renovação
                automática.
              </label>
              {error && <p role="alert">{error}</p>}
              <button className="primary" disabled={pending || !email}>
                {pending && <LoaderCircle className="spin" />}Simular assinatura
                mensal
              </button>
            </form>
          </>
        )}
      </div>
      <Link className="text-link" href="/">
        Voltar ao início
      </Link>
    </div>
  );
}
