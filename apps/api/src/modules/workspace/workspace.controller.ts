import { BusinessError, requireThat } from "@lizzo/domain/errors";
import { requireLogin } from "../auth/session.service";
import { throttle } from "../auth/credentials";
import { permitSeat } from "../team/team.service";
import { configSchema, title } from "@lizzo/contracts/companies/config";
import type { AccessSnapshot } from "@lizzo/contracts/workspace/session";
import { standard } from "@lizzo/domain/companies/modules";
import { companyConfig } from "@lizzo/domain/companies/plans";
import {
  company,
  orgs,
  getOrg,
  sampleId,
} from "../companies/companies.repository";
import { uuid, response, fail } from "./responses";
import { platform } from "../platform/directory.query";
import { newCompany } from "../companies/provision.service";
import { claimInvitation } from "../companies/claim.service";
import { session } from "./session.query";
import type { WriteContext } from "./write-context";
import { authorizeAction } from "./authorization";
import { readImage, uploadImage } from "./images.service";
import { checkRevision } from "./revision.query";
import { dispatch } from "./dispatch.service";

export async function GET(request: Request) {
  try {
    const user = await requireLogin(request, true);
    const params = new URL(request.url).searchParams,
      id = params.get("id");
    if (params.has("access")) {
      const row = await getOrg(user, uuid.parse(id));
      const org = company(row, user);
      return response({
        founder: org.founder,
        manager: org.manager,
        supportUntil: org.supportUntil,
        enabled: org.config.enabled,
        account: user.key,
        operator: user.operator?.id,
      } satisfies AccessSnapshot);
    }

    if (params.has("image")) return await readImage(user, id, params);
    if (!id && user.isOwner) return response(await platform(user));
    return response(
      await session(user, id || undefined, params.get("preferred")),
    );
  } catch (e) {
    return fail(e);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireLogin(request, true);
    requireThat(
      request.headers.get("x-nexo") === "1" &&
        ["same-origin", "none", null].includes(
          request.headers.get("sec-fetch-site"),
        ),
      "Origem inválida.",
      403,
    );
    const type = request.headers.get("Content-Type") || "";
    if (["image/jpeg", "image/webp", "image/png"].includes(type)) {
      return await uploadImage(user, request, type);
    }
    const data = (await request.json()) as Record<string, unknown>;
    const op = title.parse(data.op),
      requestId = uuid.parse(data.request);
    requireThat(
      data.operatorId === user.operator?.id,
      "O perfil mudou. Atualize a tela.",
      409,
    );
    if (user.operator && op !== "layout")
      permitSeat(user.operator, op, data.entry);
    if (op === "demo") {
      requireThat(user.isOwner, "Acesso restrito.", 403);
      const demo = (await orgs(user)).find(
        (r) => r.id === sampleId && r.owner === "demo",
      );
      if (!demo) await newCompany(user, sampleId, standard(), true);
      return response(await session(user, sampleId));
    }
    if (op === "create" && data.id === undefined) {
      requireThat(user.isOwner, "Acesso restrito.", 403);
      const next = configSchema.parse(data.config);
      next.logo = "";
      return response(
        await session(user, await newCompany(user, requestId, next)),
      );
    }
    if (op === "claim") {
      const token = uuid.parse(data.token);

      const companyId = await claimInvitation(user, token);
      return response(await session(user, companyId));
    }
    const id = uuid.parse(data.id);
    const row = await getOrg(user, id),
      org = company(row, user),
      config = companyConfig(row.config, !!row.subscriber);
    if (data.pixAction) {
      requireThat(op === "sell" || op === "settle", "Ação Pix inválida.");
      await throttle("pix:" + user.key, 48, 60000);
    }
    if (op === "ask")
      throw new BusinessError(
        "Consultas externas estão desativadas na homologação.",
        403,
      );
    await authorizeAction({ op, org, data, user, id });
    if (op === "create") {
      const next = configSchema.parse(data.config);
      next.logo = "";
      const created = await newCompany(user, requestId, next);
      return response(await session(user, created));
    }

    const context: WriteContext = {
      id,
      user,
      row,
      org,
      config,
      data,
      op,
      requestId,
      statements: [],
    };

    const { repeat, hasPixOrder } = await checkRevision(context);
    if (repeat) return response(await session(user, id));
    return await dispatch(context, request, hasPixOrder);
  } catch (e) {
    return fail(e);
  }
}
