"use client";
import { ScanLine } from "lucide-react";
import type { Entry } from "@lizzo/contracts/records/entry";
import { canCheckout } from "@lizzo/domain/sales/cart";
import { useUI } from "../../shared/context/workspace";

export function CheckoutButton({
  registerId,
  item,
  primary = false,
}: {
  registerId?: string;
  item?: Entry;
  primary?: boolean;
}) {
  const { s, show } = useUI();
  if (!canCheckout(s)) return null;
  return (
    <button
      type="button"
      className={primary ? "primary" : "outline"}
      onClick={() => show({ type: "checkout", key: registerId, item })}
    >
      <ScanLine />
      {item?.kind === "stock"
        ? "Vender no caixa"
        : item?.kind === "clients"
          ? "Venda para este cliente"
          : "Frente de caixa"}
    </button>
  );
}
