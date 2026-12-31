import { options, presets } from "@lizzo/contracts/companies/modules";
import type { Config } from "@lizzo/contracts/companies/config";

// IA tem uma chave própria, mas ainda não há provedor de consultas ativo.
export const essentialModules = options.filter((key) => key !== "ai");

export const businessSectors = Object.keys(presets);

export const initialModules = (sector: string) =>
  Object.hasOwn(presets, sector) && sector !== "Personalizado"
    ? [...presets[sector]]
    : ["sales", "finance", "clients", "staff", "reports"];

const legacyModules = ["sales", "stock", "finance", "clients", "reports"];

// Só a antiga assinatura fixa precisa de atualização. Uma seleção salva, mesmo
// igual à antiga ou vazia, é sempre uma escolha explícita do proprietário.
export function companyConfig(raw: string, subscribed: boolean): Config {
  const { catalogVersion, ...config } = JSON.parse(raw) as Config & {
    catalogVersion?: number;
  };
  if (
    subscribed &&
    !catalogVersion &&
    config.enabled.length === legacyModules.length &&
    legacyModules.every((key) => config.enabled.includes(key))
  )
    config.enabled = [...essentialModules];
  return config;
}

export function storeConfig(config: Config) {
  return JSON.stringify({ ...config, catalogVersion: 2 });
}
