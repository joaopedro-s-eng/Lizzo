import { conversion } from "@lizzo/contracts/transfer/firebird";
import { modulesFor } from "@lizzo/contracts/transfer/packet";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { requireThat } from "@lizzo/domain/errors";
import { integrationSettings, serverSettings } from "@lizzo/api/runtime";
import { firebirdSettings, grant } from "../../infrastructure/firebird/tickets";
import { requireLogin } from "../auth/session.service";
import { throttle } from "../auth/credentials";
import { company, getOrg } from "../companies/companies.repository";
import { response, fail } from "../workspace/responses";

export async function POST(request: Request) {
  try {
    const headers = request.headers;
    requireThat(
      headers.get("x-nexo") === "1" &&
        [null, "same-origin"].includes(headers.get("sec-fetch-site")),
      "Origem inválida.",
      403,
    );
    requireThat(
      headers.get("content-type")?.split(";")[0] === "application/json" &&
        Number(headers.get("content-length") || 0) <= 1024,
      "Requisição inválida.",
    );
    const input = conversion.parse(await request.json().catch(() => null));
    const user = await requireLogin(request);
    const org = company(await getOrg(user, input.id), user);
    requireThat(
      org.manager,
      "A conversão é exclusiva do titular da empresa.",
      403,
    );
    const enabled = org.config.enabled;
    requireThat(
      input.sections.every((section) => enabled.includes(modulesFor[section])),
      "Ative os módulos selecionados antes de converter.",
      403,
    );
    if (input.action === "export") {
      requireThat(
        enabled.includes("reports") && hasFeature(org.config, "exports"),
        "Ative Relatórios e a função de exportação.",
        403,
      );
    }
    const settings = firebirdSettings(
      integrationSettings(),
      serverSettings().local,
    );
    requireThat(
      settings,
      "A conversão Firebird ainda não está disponível neste ambiente.",
      503,
    );
    requireThat(
      headers.get("origin") === settings.app,
      "Origem inválida.",
      403,
    );
    await throttle("firebird:" + user.key, 12, 60_000);
    return response(grant(settings, input));
  } catch (error) {
    return fail(error);
  }
}
