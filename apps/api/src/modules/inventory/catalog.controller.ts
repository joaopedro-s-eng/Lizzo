import { z } from "zod";
import { integrationSettings } from "@lizzo/api/runtime";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { requireLogin } from "../auth/session.service";
import { throttle } from "../auth/credentials";
import { company, getEntries, getOrg } from "../companies/companies.repository";
import { findProductByGtin, normalizeGtin } from "@lizzo/domain/inventory/gtin";
import { BusinessError, requireThat } from "@lizzo/domain/errors";
import {
  CatalogRateLimitError,
  lookupCatalog,
} from "../../infrastructure/catalog/product-catalog";

const input = z.object({ id: z.string().uuid(), gtin: z.string().max(32) });
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

export async function POST(request: Request) {
  try {
    requireThat(
      request.headers.get("x-nexo") === "1" &&
        ["same-origin", "none", null].includes(
          request.headers.get("sec-fetch-site"),
        ),
      "Solicitação não permitida.",
      403,
    );
    requireThat(
      request.headers.get("content-type")?.startsWith("application/json") &&
        Number(request.headers.get("content-length") || 0) < 1024,
      "Solicitação inválida.",
    );
    // Drain the small JSON payload even for an expired session. The local
    // Worker proxy reuses the connection for subsequent requests.
    const payload = await request.json().catch(() => null);
    const user = await requireLogin(request, true);
    const body = input.safeParse(payload);
    requireThat(body.success, "Confira a empresa e o código de barras.");
    const { id } = body.data;
    const gtin = normalizeGtin(body.data.gtin);
    requireThat(gtin, "Código de barras inválido. Confira os números.");
    const org = company(await getOrg(user, id), user);
    requireThat(
      hasFeature(org.config, "barcode"),
      "Catálogo desativado nesta empresa.",
      403,
    );
    requireThat(
      ["stock", "sales"].every((module) => org.config.enabled.includes(module)),
      "A consulta requer acesso a Estoque e Vendas.",
      403,
    );
    requireThat(
      !findProductByGtin(await getEntries(id, ["stock"]), gtin),
      "Código de barras já cadastrado nesta empresa. Atualize o estoque.",
      409,
    );
    const product = await lookupCatalog(
      gtin,
      async (url, init) => {
        // O limite é por IP de saída, compartilhado pelas empresas.
        await throttle("catalog:external", 15, 60_000);
        return fetch(url, init);
      },
      integrationSettings().LIZZO_COSMOS_TOKEN?.trim(),
    );
    return reply({ product });
  } catch (error) {
    if (error instanceof BusinessError)
      return reply({ error: error.message }, error.status);
    if (error instanceof CatalogRateLimitError)
      return reply(
        {
          error:
            "Limite do catálogo atingido. Preencha os campos ou tente mais tarde.",
        },
        429,
      );
    console.error(
      "Falha na consulta",
      error instanceof Error ? error.name : "falha",
    );
    return reply(
      {
        error:
          "Catálogo indisponível. Preencha os dados manualmente ou tente novamente.",
      },
      502,
    );
  }
}
