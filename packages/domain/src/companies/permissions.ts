import { hasFeature } from "./modules";
import type { Company } from "@lizzo/contracts/workspace/session";
import type { Seat } from "@lizzo/contracts/team/operators";

export const supportCan = (org: Company, key: string) =>
  !org.supportUntil || !org.config.supportBlocked?.includes(key);

export const canConfigure = (org: Company) =>
  org.founder ||
  org.manager ||
  (!!org.supportUntil && supportCan(org, "configure"));

export function canManageCatalog(org: Company, area: "stock" | "sales") {
  return (
    canConfigure(org) &&
    supportCan(org, area) &&
    (area === "stock" || supportCan(org, "discount"))
  );
}

export function canDiscount(org: Company, operator?: Seat) {
  if (
    !org.config.enabled.includes("sales") ||
    !hasFeature(org.config, "discount")
  )
    return false;
  if (operator)
    return (
      operator.rights.includes("sell") && operator.rights.includes("discount")
    );
  if (org.manager || org.founder) return true;
  return (
    !!org.supportUntil &&
    supportCan(org, "sales") &&
    supportCan(org, "discount")
  );
}
