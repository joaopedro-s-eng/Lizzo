import {
  modules,
  functions,
  presets,
} from "@lizzo/contracts/companies/modules";
import type { Config } from "@lizzo/contracts/companies/config";

export const hasFeature = (c: Config, key: keyof typeof functions) =>
  !c.disabled?.includes(key);

export function standard(
  sector = "Supermercado",
  name = "Mercado Aurora",
): Config {
  return {
    name,
    sector,
    brand: "Lizzo",
    accent: "#008561",
    logo: "",
    enabled: [...(presets[sector] || [])],
    names: {},
    custom: [],
    compact: false,
  };
}

export const operational = (config: Config) =>
  config.enabled.filter(
    (k) => !["commission", "expiry", "reports", "ai"].includes(k),
  );

export function label(c: Config, key: string) {
  return (
    c.names[key] ||
    c.custom.find((m) => m.key === key)?.label ||
    modules[key as keyof typeof modules]?.[0] ||
    (
      {
        home: "Visão geral",
        review: "Homologação",
        settings: "Configurações",
        admin: "Modelos internos",
        access: "Acessos",
        moves: "Movimentações de estoque",
        till: "Caixa",
        chat: "Atendimento",
        profiles: "Perfis de acesso",
      } as Record<string, string>
    )[key] ||
    key
  );
}
