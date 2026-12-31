import { incompatibleUnitChange } from "@lizzo/domain/inventory/units";
import { bankAccounts } from "../payments/payment-gate.service";
import { database, integrationSettings } from "@lizzo/api/runtime";
import { readTeam } from "../team/team.service";
import { configSchema } from "@lizzo/contracts/companies/config";
import { canManageCatalog } from "@lizzo/domain/companies/permissions";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { currentTill } from "@lizzo/domain/finance/current-till";
import { requireThat } from "@lizzo/domain/errors";
import { supportAccess } from "./support-access.service";
import { storeConfig } from "@lizzo/domain/companies/plans";
import { getEntries } from "./companies.repository";
import type { WriteContext } from "../workspace/write-context";

export async function configureCompany({
  id,
  row,
  org,
  data,
  config,
  statements,
}: WriteContext) {
  const next = configSchema.parse(data.config);
  const unitsChanged =
    JSON.stringify(next.units ?? []) !== JSON.stringify(config.units ?? []);
  if (unitsChanged)
    requireThat(
      canManageCatalog(org, "stock"),
      "Sem autorização para alterar unidades.",
      403,
    );
  if (
    JSON.stringify(next.promotions ?? []) !==
    JSON.stringify(config.promotions ?? [])
  )
    requireThat(
      canManageCatalog(org, "sales"),
      "Sem autorização para alterar promoções.",
      403,
    );
  const newTargets =
    next.promotions?.filter(
      (p) =>
        p.product &&
        !config.promotions?.some(
          (old) => old.id === p.id && old.product === p.product,
        ),
    ) ?? [];
  if (unitsChanged || newTargets.length) {
    const products = (await getEntries(id, ["stock"])).filter(
      (e) => e.kind === "stock",
    );
    requireThat(
      !incompatibleUnitChange(config.units, next.units, products),
      "Unidade em uso. Preserve a sigla e o fracionamento dos produtos cadastrados.",
      409,
    );
    requireThat(
      newTargets.every((p) =>
        products.some((e) => e.id === p.product && e.status !== "Arquivado"),
      ),
      "Escolha um produto ativo desta empresa.",
      409,
    );
  }
  if (next.pixAccount !== config.pixAccount) {
    requireThat(
      org.manager,
      "Somente o titular pode alterar o banco de recebimento.",
      403,
    );
    requireThat(
      !next.pixAccount ||
        bankAccounts(integrationSettings(), id).has(next.pixAccount),
      "Conta Pix não configurada para esta empresa.",
    );
  }
  if (!org.manager)
    requireThat(
      JSON.stringify(next.supportBlocked ?? []) ===
        JSON.stringify(config.supportBlocked ?? []),
      "Somente o titular pode definir as permissões de suporte.",
      403,
    );
  if (
    ["sales", "finance", "clients"].some(
      (k) => config.enabled.includes(k) && !next.enabled.includes(k),
    )
  ) {
    const ledger = await getEntries(id, ["sales"]);
    requireThat(
      !ledger.some((e) => e.credit && e.status === "Pendente"),
      "Há fiados em aberto. Quite ou estorne as vendas antes de desativar Vendas, Clientes ou Financeiro.",
      409,
    );
  }
  if (
    config.enabled.includes("finance") &&
    hasFeature(config, "till") &&
    (!next.enabled.includes("finance") || !hasFeature(next, "till"))
  ) {
    const ledger = await getEntries(id, ["finance"]);
    requireThat(
      !(await readTeam(id)).registers.some(
        (r) => currentTill(ledger, r.id).open,
      ),
      "Feche o caixa antes de desativá-lo.",
      409,
    );
  }
  requireThat(
    !config.custom.some((m) => !next.custom.some((n) => n.key === m.key)),
    "Desative o módulo para preservar seu histórico.",
  );
  statements.push(
    database()
      .prepare("UPDATE companies SET config=? WHERE id=?")
      .bind(storeConfig(next), id),
  );
  // Remover um módulo de uma loja também retira a permissão de colaboradores
  // e convites pendentes. Reativar não deve restaurar um acesso sem revisão.
  if (row.subscriber && config.enabled.some((k) => !next.enabled.includes(k))) {
    const { results } = await database()
      .prepare(
        'SELECT id,allowed FROM access WHERE company=? AND ("user" IS NULL OR "user"<>?) AND allowed<>?',
      )
      .bind(id, row.subscriber, supportAccess)
      .all<{ id: string; allowed: string }>();
    for (const member of results) {
      const previous: string[] = JSON.parse(member.allowed);
      const remaining = previous.filter((key) => next.enabled.includes(key));
      if (remaining.length !== previous.length)
        statements.push(
          database()
            .prepare("UPDATE access SET allowed=? WHERE company=? AND id=?")
            .bind(JSON.stringify(remaining), id, member.id),
        );
    }
  }
}
