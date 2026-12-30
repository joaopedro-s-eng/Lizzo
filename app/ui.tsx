"use client";
import { Vault, MessagesSquare } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import {
  LayoutDashboard,
  ShoppingBag,
  Wallet,
  Package,
  Truck,
  CalendarDays,
  ChefHat,
  Users,
  UserRound,
  ContactRound,
  Building2,
  ChartNoAxesCombined,
  Sparkles,
  Layers3,
  SlidersHorizontal,
  ShieldCheck,
  ClipboardList,
  ClipboardCheck,
  HandCoins,
  CalendarClock,
  Box,
  Calendar,
  ChevronDown,
  X,
  LoaderCircle,
  ImagePlus,
  Check,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import {
  type Entry,
  type Session,
  type Range,
  uid,
  period,
  dateLabel,
  today,
  photoPath,
  lengthOf,
} from "@/lib/business";

export const icons: Record<string, typeof Box> = {
  home: LayoutDashboard,
  sales: ShoppingBag,
  finance: Wallet,
  till: Vault,
  chat: MessagesSquare,
  profiles: UserRound,
  stock: Package,
  delivery: Truck,
  calendar: CalendarDays,
  kitchen: ChefHat,
  clients: Users,
  suppliers: Building2,
  staff: ContactRound,
  reports: ChartNoAxesCombined,
  ai: Sparkles,
  admin: Layers3,
  review: ClipboardCheck,
  settings: SlidersHorizontal,
  access: ShieldCheck,
  moves: ClipboardList,
  commission: HandCoins,
  expiry: CalendarClock,
};
export type DialogState = {
  type: string;
  kind?: string;
  item?: Entry;
  key?: string;
};
export type Body = Record<string, unknown>;
export type Result = Session & { invite?: string };
type UI = {
  s: Session;
  go: (k: string) => void;
  show: (m: DialogState | null) => void;
  save: (
    op: string,
    body: Body,
    notice?: string,
    close?: boolean,
  ) => Promise<Result>;
  busy: boolean;
  message: (s: string) => void;
  page: string;
  openOrg: (id: string) => void;
  range: Range;
  setRange: (r: Range) => void;
};
export const UIContext = createContext<UI>(null!);
export const useUI = () => useContext(UIContext);
export function SymbolIcon({ k }: { k: string }) {
  const Icon = icons[k] || Box;
  return <Icon />;
}
export function Mark() {
  return (
    <span className="mark" aria-hidden="true"><svg viewBox="0 0 32 32" width="32" height="32"><path fill="var(--lizzo-green,#004625)" d="M1 20V8a7 7 0 0114 0v12h11a5 5 0 015 5v1a5 5 0 01-5 5H15V20Z"/><path fill="#00b958" d="M1 20h14v11H8a7 7 0 01-7-7z"/><path fill="#26de74" d="M20 6a5 5 0 015-5h4a2 2 0 012 2v4a5 5 0 01-5 5h-4a2 2 0 01-2-2z"/></svg></span>
  );
}
export function OrgLogo({ image, id }: { image: string; id: string }) {
  return image ? (
    <img className="org-image" src={photoPath(id, image)} alt="" />
  ) : (
    <Mark />
  );
}
export function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
}
export async function parse<T>(response: Response) {
  // O proxy pode responder com texto ou HTML durante uma indisponibilidade.
  const data = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (data === null)
    throw Error(
      "Não foi possível confirmar a resposta do servidor. Atualize a tela e confira os dados antes de tentar novamente.",
    );
  if (!response.ok) throw Error(data.error || "Tente novamente.");
  return data;
}
export async function post<T>(body: Body) {
  return parse<T>(
    await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-nexo": "1" },
      body: JSON.stringify({ request: uid(), ...body }),
    }),
  );
}
export function Dialog({
  title,
  children,
  wide = false,
  onClose,
}: {
  title: string;
  children: ReactNode;
  wide?: boolean;
  onClose?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { show, busy } = useUI();
  const dismiss = onClose ?? (() => show(null));
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? "wide" : ""}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) dismiss();
      }}
    >
      <div className="dialog">
        <div className="flex between dialog-head">
          <h2>{title}</h2>
          <button
            type="button"
            disabled={busy}
            className="icon"
            aria-label="Fechar"
            onClick={dismiss}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Footer({
  action = "Salvar",
  disabled = false,
}: {
  action?: string;
  disabled?: boolean;
}) {
  const { busy, show } = useUI();
  return (
    <footer className="actions">
      <button
        type="button"
        className="outline"
        onClick={() => show(null)}
        disabled={busy}
      >
        Cancelar
      </button>
      <button className="primary" disabled={busy || disabled}>
        {busy && <LoaderCircle className="spin" />}
        {action}
      </button>
    </footer>
  );
}
export function Field({
  label,
  name,
  initial,
  type = "text",
  required = false,
  full = false,
  placeholder = "",
  min,
  max,
  step,
}: {
  label: string;
  name: string;
  initial?: string | number;
  type?: string;
  required?: boolean;
  full?: boolean;
  placeholder?: string;
  min?: number | string;
  max?: number | string;
  step?: number | string;
}) {
  return (
    <label className={full ? "span" : ""}>
      {label}
      <input
        name={name}
        defaultValue={initial}
        type={type}
        required={required}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        maxLength={260}
      />
    </label>
  );
}
export function Select({
  name,
  label,
  options,
  initial,
  blank,
  full,
}: {
  name: string;
  label: string;
  options: (string | [string, string])[];
  initial?: string;
  blank?: string;
  full?: boolean;
}) {
  return (
    <label className={full ? "span" : ""}>
      {label}
      <select name={name} defaultValue={initial}>
        {blank && <option value="">{blank}</option>}
        {options.map((o) => {
          const [value, text] = typeof o === "string" ? [o, o] : o;
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
      </select>
    </label>
  );
}
export function Upload({
  image,
  setImage,
  description,
}: {
  image: string;
  setImage: (v: string) => void;
  description: string;
}) {
  const { s } = useUI(),
    [loading, set] = useState(false),
    [error, err] = useState("");
  return (
    <div className="flex wrap span">
      {image && (
        <img
          src={photoPath(s.org.id, image)}
          className="upload-image"
          alt={description}
        />
      )}
      <label className="outline upload">
        {loading ? <LoaderCircle className="spin" /> : <ImagePlus />}
        {description}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={loading}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            err("");
            set(true);
            try {
              if (file.size > 4000000)
                throw Error("Selecione uma imagem de até 4 MB.");
              const data = await parse<{ image: string }>(
                await fetch("/api?id=" + s.org.id, {
                  method: "POST",
                  headers: { "x-nexo": "1", "Content-Type": file.type },
                  body: file,
                }),
              );
              setImage(data.image);
            } catch (e) {
              err((e as Error).message);
            } finally {
              set(false);
            }
          }}
        />
      </label>
      {image && (
        <button type="button" className="quiet" onClick={() => setImage("")}>
          Remover
        </button>
      )}
      {error && <small className="error">{error}</small>}
    </div>
  );
}
export function Badge({ status }: { status: string }) {
  const tone = [
    "Recebido",
    "Pago",
    "Entregue",
    "Concluído",
    "Ativo",
    "Em dia",
    "Pronto",
    "Retirado",
    "Disponível",
    "Confirmado",
  ].includes(status)
    ? "good"
    : ["Cancelado", "Arquivado", "Vencido", "Em atraso", "Esgotado"].includes(
          status,
        )
      ? "bad"
      : ["Em trânsito", "Em preparo", "Agendado"].includes(status)
        ? "blue"
        : "warn";
  return <span className={"badge " + tone}>{status}</span>;
}
export function stateOf(e: Entry) {
  if (e.status === "Arquivado") return e.status;
  if (e.kind === "stock")
    return e.quantity === 0
      ? "Esgotado"
      : e.quantity! <= e.min!
        ? "Estoque baixo"
        : "Disponível";
  if (
    e.kind === "finance" &&
    e.status === "Pendente" &&
    e.due &&
    e.due < today()
  )
    return "Em atraso";
  if (e.kind === "finance" && e.status === "Pago" && e.direction === "Entrada")
    return "Recebido";
  return e.status;
}
export function EntryIcon({ e }: { e: Entry }) {
  const { s } = useUI();
  if (e.photo)
    return (
      <img className="item-photo" alt="" src={photoPath(s.org.id, e.photo)} />
    );
  if (e.direction)
    return (
      <span
        className={"record-icon " + (e.direction === "Saída" ? "out" : "in")}
      >
        {e.direction === "Entrada" ? <ArrowDownLeft /> : <ArrowUpRight />}
      </span>
    );
  return (
    <span className="record-icon">
      {["clients", "staff"].includes(e.kind) ? (
        initials(e.name)
      ) : (
        <SymbolIcon k={e.kind} />
      )}
    </span>
  );
}
export function PeriodPicker() {
  const { range, setRange } = useUI();
  const [menu, open] = useState(false),
    [custom, setCustom] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function away(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) open(false);
    }
    document.addEventListener("click", away);
    return () => document.removeEventListener("click", away);
  }, []);
  const opts = [
    "Hoje",
    "Últimos 7 dias",
    "Últimos 30 dias",
    "Este mês",
    "Últimos 90 dias",
  ];
  const values = [1, 7, 30, 0, 90];
  const current = values.findIndex(
    (n) => period(n).from === range.from && period(n).to === range.to,
  );
  return (
    <div className="relative" ref={ref}>
      <button
        className="outline period"
        aria-expanded={menu}
        onClick={() => {
          open(!menu);
          setCustom(false);
        }}
      >
        <Calendar />
        {opts[current] ||
          dateLabel(range.from, true) + " – " + dateLabel(range.to, true)}
        <ChevronDown />
      </button>
      {menu && (
        <div className="pop period-pop">
          {!custom ? (
            <>
              {opts.map((opt, i) => (
                <button
                  key={opt}
                  onClick={() => {
                    setRange(period(values[i]));
                    open(false);
                  }}
                >
                  {opt}
                  {current === i && <Check />}
                </button>
              ))}
              <button onClick={() => setCustom(true)}>Personalizado</button>
            </>
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const r = {
                  from: String(f.get("from")),
                  to: String(f.get("to")),
                };
                if (lengthOf(r) < 1 || lengthOf(r) > 366) {
                  e.currentTarget
                    .querySelector("input")
                    ?.setCustomValidity("Escolha de 1 a 366 dias.");
                  e.currentTarget.reportValidity();
                  return;
                }
                setRange(r);
                open(false);
              }}
              onChange={(e) =>
                e.currentTarget.querySelector("input")?.setCustomValidity("")
              }
            >
              <Field
                type="date"
                name="from"
                initial={range.from}
                required
                label="De"
              />
              <Field
                name="to"
                type="date"
                initial={range.to}
                required
                label="Até"
              />
              <button className="primary">Aplicar</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
export function NoData({
  title = "Nenhum registro encontrado",
  text,
}: {
  title?: string;
  text?: string;
}) {
  return (
    <div className="no-data">
      <Box />
      <b>{title}</b>
      {text && <p>{text}</p>}
    </div>
  );
}
export function Toggle({
  checked,
  change,
  description,
}: {
  checked: boolean;
  change: (next: boolean) => void;
  description: string;
}) {
  return (
    <button
      type="button"
      aria-label={description}
      role="switch"
      aria-checked={checked}
      className={"toggle " + (checked ? "on" : "")}
      onClick={() => change(!checked)}
    >
      <i />
    </button>
  );
}
