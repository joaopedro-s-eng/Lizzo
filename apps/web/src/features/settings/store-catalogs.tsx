"use client";

import { TicketPercent, Ruler } from "lucide-react";
import { canManageCatalog } from "@lizzo/domain/companies/permissions";
import { hasFeature } from "@lizzo/domain/companies/modules";
import type { Config } from "@lizzo/contracts/companies/config";
import { useUI } from "../../shared/context/workspace";
import "./store-catalogs.css";

export function CatalogActions({
  area,
  disabled = false,
}: {
  area?: "sales" | "stock";
  disabled?: boolean;
}) {
  const { s, show } = useUI();
  const { config } = s.org;
  return (
    <>
      {area !== "sales" &&
        config.enabled.includes("stock") &&
        canManageCatalog(s.org, "stock") && (
          <button
            className="outline"
            disabled={disabled}
            onClick={() => show({ type: "units" })}
          >
            <Ruler />
            Unidades
          </button>
        )}
      {area !== "stock" &&
        config.enabled.includes("sales") &&
        canManageCatalog(s.org, "sales") &&
        hasFeature(config, "discount") && (
          <button
            className="outline"
            disabled={disabled}
            onClick={() => show({ type: "promotions" })}
          >
            <TicketPercent />
            Promoções
          </button>
        )}
    </>
  );
}

export function useCatalog() {
  const { s, save, busy } = useUI();
  const config = s.org.config;
  const update = async (patch: Pick<Config, "promotions" | "units">) => {
    await save("configure", { config: { ...config, ...patch } }, "", false);
  };
  return {
    config,
    update,
    busy,
    stock: s.entries.filter((e) => e.kind === "stock"),
  };
}
