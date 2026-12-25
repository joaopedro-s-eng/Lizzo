import { z } from "zod";
import { database, bucket } from "@/lib/runtime";
import { requireLogin } from "@/lib/auth";
import { getOrg, company } from "@/lib/companies";
import { registersFor, readTeam } from "@/lib/team";
import { supportCan, uid, hasFeature } from "@/lib/business";
import { BusinessError, requireThat } from "@/lib/operations";

async function handle(req: Request) {
  try {
    const user = await requireLogin(req, true),
      p = new URL(req.url).searchParams;
    const id = z.string().uuid().parse(p.get("id")),
      org = company(await getOrg(user, id), user);
    requireThat(
      org.config.enabled.includes("finance") &&
        hasFeature(org.config, "till") &&
        supportCan(org, "till") &&
        (!user.operator || user.operator.rights.includes("till")),
      "Caixa indisponível.",
      403,
    );
    const boxes = registersFor(
      await readTeam(id),
      user.operator,
      org.manager || org.founder || !!org.supportUntil,
    );
    const db = database();
    if (req.method === "GET") {
      const key = z.string().uuid().parse(p.get("file"));
      const row = await db
        .prepare(
          "SELECT data FROM entries WHERE company=? AND id=? AND kind='cash-proof'",
        )
        .bind(id, key)
        .first<{ data: string }>();
      requireThat(
        row && boxes.some((b) => b.id === JSON.parse(row.data).register),
        "Comprovante indisponível.",
        403,
      );
      const file = await bucket().get(id + "/" + key);
      requireThat(file, "Não encontrado.", 404);
      return new Response(file.body, {
        headers: {
          "Cache-Control": "private,no-store",
          "Content-Type": file.httpMetadata?.contentType || "image/jpeg",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    const register = p.get("register");
    requireThat(
      req.headers.get("x-nexo") === "1" &&
        ["same-origin", "none", null].includes(
          req.headers.get("sec-fetch-site"),
        ) &&
        supportCan(org, "uploads") &&
        supportCan(org, "till") &&
        boxes.some((b) => b.id === register) &&
        (!user.operator ||
          user.operator.rights.some((k) =>
            ["cashIn", "cashOut", "withdraw", "deposit"].includes(k),
          )),
      "Sem autorização.",
      403,
    );
    requireThat(
      Number(req.headers.get("content-length") || 0) <= 4000000,
      "Tamanho máximo de 4 MB.",
    );
    const data = await req.arrayBuffer(),
      bytes = new Uint8Array(data);
    const type =
      bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
        ? "image/jpeg"
        : bytes[0] === 137 &&
            String.fromCharCode(...bytes.slice(1, 4)) === "PNG"
          ? "image/png"
          : String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 12)) ===
              "RIFFWEBP"
            ? "image/webp"
            : "";
    requireThat(
      type && data.byteLength <= 4000000,
      "Use uma imagem JPG, PNG ou WebP de até 4 MB.",
    );
    const key = uid();
    await db
      .prepare(
        "INSERT INTO entries(company,id,kind,data) VALUES(?,?,'cash-proof',?)",
      )
      .bind(
        id,
        key,
        JSON.stringify({ register, by: user.operator?.id ?? user.key }),
      )
      .run();
    await bucket().put(id + "/" + key, data, {
      httpMetadata: { contentType: type },
    });
    return Response.json({ key });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof BusinessError
            ? e.message
            : "Não foi possível acessar o comprovante.",
      },
      { status: e instanceof BusinessError ? e.status : 400 },
    );
  }
}
export const POST = handle;
export const GET = handle;
