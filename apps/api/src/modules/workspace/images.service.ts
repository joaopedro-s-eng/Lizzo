import type { Context } from "../companies/companies.repository";
import { requireThat } from "@lizzo/domain/errors";
import { database, bucket } from "@lizzo/api/runtime";
import { uid } from "@lizzo/domain/records/identity";
import { supportCan, canConfigure } from "@lizzo/domain/companies/permissions";
import { getOrg, company } from "../companies/companies.repository";
import { uuid, response } from "./responses";

export async function readImage(
  user: Context,
  id: string | null,
  params: URLSearchParams,
) {
  const row = await getOrg(user, uuid.parse(id));
  const image = uuid.parse(params.get("image"));
  const c = company(row, user).config;
  requireThat(
    c.logo === image || c.enabled.includes("stock"),
    "Imagem indisponível.",
    403,
  );
  const privatePhoto = await database()
    .prepare("SELECT id FROM entries WHERE company=? AND id=? AND kind='chat'")
    .bind(row.id, image)
    .first();
  requireThat(!privatePhoto, "Imagem indisponível.", 403);
  const file = await bucket().get(row.id + "/" + image);
  requireThat(file, "Arquivo não encontrado.", 404);
  return new Response(file.body, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": file.httpMetadata?.contentType || "image/webp",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export async function uploadImage(
  user: Context,
  request: Request,
  type: string,
) {
  const id = uuid.parse(new URL(request.url).searchParams.get("id")),
    row = await getOrg(user, id);
  requireThat(
    supportCan(company(row, user), "uploads"),
    "Envio de imagens não autorizado pelo cliente.",
    403,
  );
  requireThat(
    canConfigure(company(row, user)) ||
      company(row, user).config.enabled.includes("stock"),
    "Sem permissão.",
    403,
  );
  requireThat(
    Number(request.headers.get("content-length") || 0) <= 4000000,
    "A imagem deve ter até 4 MB.",
  );
  const file = await request.arrayBuffer(),
    image = uid();
  requireThat(
    file.byteLength > 0 && file.byteLength <= 4000000,
    "A imagem deve ter até 4 MB.",
  );
  await bucket().put(id + "/" + image, file, {
    httpMetadata: { contentType: type },
  });
  return response({ image });
}
