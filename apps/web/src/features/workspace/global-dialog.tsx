"use client";

import { StaffDialog } from "../team/staff-dialog";
import { ChevronRight, X, Check } from "lucide-react";
import { canManageCatalog } from "@lizzo/domain/companies/permissions";
import {
  hasFeature,
  label,
  operational,
} from "@lizzo/domain/companies/modules";
import { actions } from "@lizzo/contracts/records/options";
import { useUI, type DialogState } from "../../shared/context/workspace";
import { SymbolIcon } from "../../shared/ui/icons";
import { Dialog } from "../../shared/ui/dialog";
import { EntryIcon } from "../../shared/ui/entry";
import { NoData } from "../../shared/ui/fields";
import { lazy, Suspense } from "react";
import { canCheckout } from "@lizzo/domain/sales/cart";
import { CreditDesk } from "../sales/credit-desk";
import { FormDialog } from "../records/record-form";
import { Details } from "../records/record-details";
import { TransferDialog } from "../transfer/transfer";
import { UnitsDialog } from "../inventory/unit-settings";
import { PromotionsDialog } from "../sales/promotion-settings";
import { ReceiveDialog } from "../inventory/receive";
import { TillDialog } from "../cash-register/till-dialog";
import { Variants } from "../inventory/variants";
import { LogoDialog } from "../settings/logo-dialog";
import { AdminDialog } from "../settings/admin-dialog";
import { createPortal } from "react-dom";
import { SearchBox } from "./search-box";
import { useNotifications } from "./use-notifications";

const Checkout = lazy(() => import("../checkout/checkout"));

const Labels = lazy(() => import("../labels/labels"));

export function GlobalDialog({
  m,
  notifications,
}: {
  m: DialogState;
  notifications: ReturnType<typeof useNotifications>;
}) {
  const { s, show } = useUI();
  const c = s.org.config;
  if (m.type === "transfer" && s.org.manager)
    return <TransferDialog key={s.org.id} />;
  if (m.type === "search") return <SearchBox />;
  if (m.type === "new") {
    const mods = operational(c);
    return (
      <Dialog title="Novo registro">
        <div className="choices">
          {mods.map((k) => (
            <button key={k} onClick={() => show({ type: "form", kind: k })}>
              <SymbolIcon k={k} />
              {actions[k] || "Adicionar em " + label(c, k)}
              <ChevronRight />
            </button>
          ))}
          {!mods.length && <NoData title="Nenhum módulo de cadastro ativo" />}
        </div>
      </Dialog>
    );
  }
  if (m.type === "alerts") {
    const { alerts, mark, unread } = notifications;
    return (
      <Dialog title="Notificações">
        {!!alerts.length && (
          <div className="flex between wrap">
            <small role="status">
              {unread
                ? unread === 1
                  ? "1 não lida"
                  : unread + " não lidas"
                : "Todas as notificações foram lidas"}
            </small>
            {unread > 0 && (
              <button className="text-link" onClick={() => mark()}>
                <Check /> Marcar todas como lidas
              </button>
            )}
          </div>
        )}
        <div className="choices">
          {alerts.map(({ e, info, id, unread: pending }) => (
            <button
              key={id}
              onClick={() => {
                if (pending) mark(id);
                show({ type: "detail", item: e });
              }}
            >
              <EntryIcon e={e} />
              <span>
                {e.name}
                <small>{info}</small>
              </span>
              {pending && (
                <i className="unread-alert" role="img" aria-label="Não lida" />
              )}
              <ChevronRight />
            </button>
          ))}
          {!alerts.length && <NoData title="Tudo em dia" />}
        </div>
      </Dialog>
    );
  }
  if (
    m.type === "credit" &&
    ["sales", "finance", "clients"].every((k) => c.enabled.includes(k))
  )
    return <CreditDesk />;
  if (
    m.type === "receive" &&
    c.enabled.includes("stock") &&
    hasFeature(c, "receive")
  )
    return <ReceiveDialog item={m.item} />;
  if (
    m.type === "labels" &&
    c.enabled.includes("stock") &&
    hasFeature(c, "labels")
  )
    return (
      <Suspense
        fallback={<Dialog title="Etiquetas">Carregando editor…</Dialog>}
      >
        <Labels item={m.item} />
      </Suspense>
    );
  if (m.type === "checkout" && canCheckout(s))
    return (
      <Suspense fallback={<Dialog title="Frente de caixa">Carregando…</Dialog>}>
        <Checkout initialRegister={m.key} item={m.item} />
      </Suspense>
    );
  if (m.type === "variants") return <Variants item={m.item!} />;
  if (
    m.type === "units" &&
    c.enabled.includes("stock") &&
    canManageCatalog(s.org, "stock")
  )
    return <UnitsDialog />;
  if (
    m.type === "promotions" &&
    canManageCatalog(s.org, "sales") &&
    c.enabled.includes("sales") &&
    hasFeature(c, "discount")
  )
    return <PromotionsDialog />;
  if (m.type === "logo") return <LogoDialog />;
  if (["protect", "seat", "register"].includes(m.type))
    return (
      <StaffDialog
        type={m.type}
        id={m.key}
        employee={m.item?.id}
        preset={m.kind}
      />
    );
  if (m.type === "till") return <TillDialog action={m.kind!} initial={m.key} />;
  if (m.type === "form") return <FormDialog kind={m.kind!} item={m.item} />;
  if (m.type === "detail") return <Details key={m.item!.id} item={m.item!} />;
  return <AdminDialog m={m} />;
}

export function DialogError({
  text,
  close,
}: {
  text: string;
  close: () => void;
}) {
  const target = document.querySelector("dialog .dialog-head");
  if (!target) return null;
  return createPortal(
    <div className="dialog-error" role="alert">
      {text}
      <button type="button" onClick={close}>
        <X />
      </button>
    </div>,
    target,
  );
}
