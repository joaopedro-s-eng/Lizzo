"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  LockKeyhole,
  Search,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import { formatMoney } from "@lizzo/domain/format/money";
import type {
  DirectoryCompany,
  Platform,
} from "@lizzo/contracts/workspace/session";

const lookup = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
const size = 8;
function status(item: DirectoryCompany) {
  if (item.kind === "internal") return "Interno";
  if (item.kind === "review") return "Revisar titular";
  return item.state === "simulada" ? "Simulada" : item.state || "Sem situação";
}
function details(
  item: DirectoryCompany,
  invited: boolean,
  supportUntil?: number | null,
) {
  const client = item.kind === "client";
  return [
    ["Segmento", item.sector],
    [
      "Proprietário cadastrado",
      item.contact ||
        (item.kind === "internal" ? "Sem vínculo pessoal" : "A confirmar"),
    ],
    ...(item.representation ? [["Cargo informado", item.representation]] : []),
    [
      "Plano",
      client
        ? "Essencial"
        : item.kind === "internal"
          ? "Sem assinatura"
          : "A confirmar",
    ],
    ["Situação", status(item)],
    ...(client && item.amount !== null
      ? [
          [
            "Mensalidade",
            formatMoney(item.amount) +
              (item.state === "simulada" ? " · sem cobrança" : ""),
          ],
        ]
      : []),
    ...(item.created
      ? [["Cadastro", new Date(item.created).toLocaleDateString("pt-BR")]]
      : []),
    [
      "Acesso operacional",
      item.kind === "internal"
        ? "Ambiente interno"
        : supportUntil
          ? "Suporte até " + new Date(supportUntil).toLocaleString("pt-BR")
          : invited
            ? "Por convite"
            : "Restrito",
    ],
  ];
}
function CompanyInfo({
  item,
  invited,
  supportUntil,
  chat,
  open,
  close,
}: {
  item: DirectoryCompany;
  invited: boolean;
  supportUntil?: number | null;
  chat: () => void;
  open: () => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const internal = item.kind === "internal";
  return (
    <dialog
      ref={ref}
      aria-labelledby="company-heading"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dialog">
        <div className="flex between dialog-head">
          <h2 id="company-heading">{item.name}</h2>
          <button className="icon" aria-label="Fechar detalhes" onClick={close}>
            <X />
          </button>
        </div>
        <dl className="company-details">
          {details(item, invited, supportUntil).map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p>
          {internal
            ? "Este ambiente contém produtos e movimentações fictícias para testar o sistema."
            : supportUntil
              ? "O dono autorizou a personalização e a operação desta empresa. As alterações ficam registradas."
              : invited
                ? "O proprietário controla quais módulos sua conta pode acessar."
                : "Para personalizar a loja, peça ao dono que autorize o suporte em Acessos."}
        </p>
        {item.kind === "client" && (
          <button className="primary" onClick={chat}>
            Iniciar atendimento
          </button>
        )}
        {(internal || invited) && (
          <button className="primary" onClick={open}>
            {internal
              ? "Abrir ambiente interno"
              : supportUntil
                ? "Abrir com suporte autorizado"
                : "Abrir com convite"}
            <ArrowUpRight />
          </button>
        )}
      </div>
    </dialog>
  );
}
export function Directory({
  data,
  chat,
  enter,
  busy,
}: {
  data: Platform;
  chat: (id: string) => void;
  enter: (c: DirectoryCompany) => void;
  busy: boolean;
}) {
  const [query, search] = useState("");
  const [scope, filter] = useState("all");
  const [page, go] = useState(0);
  const [selected, select] = useState<string>();
  const granted = new Map(
    data.spaces.filter((s) => !s.internal).map((s) => [s.id, s.supportUntil]),
  );
  const matches = data.directory.filter((c) => {
    if (
      scope === "granted"
        ? !granted.has(c.id)
        : scope !== "all" && c.kind !== scope
    )
      return false;
    return lookup([c.name, c.contact, c.sector].join(" ")).includes(
      lookup(query.trim()),
    );
  });
  const current = Math.min(
    page,
    Math.max(0, Math.ceil(matches.length / size) - 1),
  );
  const first = current * size;
  const active = data.directory.find((c) => c.id === selected);
  return (
    <section className="card directory" aria-label="Lista de empresas">
      <div className="directory-tools flex between">
        <label className="directory-search">
          <Search />
          <input
            type="search"
            aria-label="Buscar empresa, proprietário ou segmento"
            placeholder="Buscar empresa, proprietário ou segmento"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              go(0);
            }}
          />
        </label>
        <select
          aria-label="Filtrar empresas"
          value={scope}
          onChange={(e) => {
            filter(e.target.value);
            go(0);
          }}
        >
          <option value="all">Todas as empresas</option>
          <option value="client">Empresas clientes</option>
          <option value="granted">Com acesso autorizado</option>
          <option value="review">Revisar titular</option>
          <option value="internal">Ambiente interno</option>
        </select>
      </div>
      <div className="directory-grid directory-legend" aria-hidden="true">
        <span>Empresa</span>
        <span>Proprietário cadastrado</span>
        <span>Plano</span>
        <span>Acesso</span>
        <span />
      </div>
      {matches.slice(first, first + size).map((c) => {
        const allowed = granted.has(c.id);
        const internal = c.kind === "internal";
        return (
          <button
            type="button"
            className="directory-grid directory-row"
            key={c.id}
            disabled={busy}
            onClick={() => select(c.id)}
            aria-label={"Ver detalhes de " + c.name}
          >
            <span className="company-title">
              <span className="company-badge">
                <Store />
              </span>
              <span>
                <b>{c.name}</b>
                <small>{c.sector}</small>
              </span>
            </span>
            <span className="company-contact">
              <small className="cell-label">Proprietário</small>
              {c.contact || (internal ? "Sem vínculo pessoal" : "A confirmar")}
              {c.representation && <small>{c.representation}</small>}
            </span>
            <span className="company-plan">
              {c.kind === "client" ? (
                <>
                  <b>Essencial</b>
                  <small>{status(c)}</small>
                </>
              ) : (
                status(c)
              )}
            </span>
            <span
              className={
                "directory-access" + (allowed || internal ? " available" : "")
              }
            >
              {allowed || internal ? <ShieldCheck /> : <LockKeyhole />}
              {internal
                ? "Interno"
                : granted.get(c.id)
                  ? "Suporte"
                  : allowed
                    ? "Por convite"
                    : "Restrito"}
            </span>
            <ChevronRight className="company-more" />
          </button>
        );
      })}
      {!matches.length && (
        <div className="directory-empty">
          <p>Nenhuma empresa corresponde a esses filtros.</p>
          <button
            className="text-link"
            onClick={() => {
              search("");
              filter("all");
              go(0);
            }}
          >
            Limpar filtros
          </button>
        </div>
      )}
      <div className="directory-footer flex between wrap">
        <small role="status">
          {matches.length ? first + 1 : 0}–
          {Math.min(first + size, matches.length)} de {matches.length}{" "}
          {matches.length === 1 ? "empresa" : "empresas"}
        </small>
        {matches.length > size && (
          <div className="flex">
            <button disabled={current === 0} onClick={() => go(current - 1)}>
              Anterior
            </button>
            <button
              disabled={first + size >= matches.length}
              onClick={() => go(current + 1)}
            >
              Próxima
            </button>
          </div>
        )}
        {!data.subscriptions && scope === "all" && !query && (
          <small>Os clientes aparecem aqui após a contratação do plano.</small>
        )}
      </div>
      {active && (
        <CompanyInfo
          item={active}
          chat={() => chat(active.id)}
          invited={granted.has(active.id)}
          supportUntil={granted.get(active.id)}
          close={() => select(undefined)}
          open={() => {
            select(undefined);
            enter(active);
          }}
        />
      )}
    </section>
  );
}
