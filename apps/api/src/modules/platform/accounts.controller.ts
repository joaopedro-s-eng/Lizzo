import { emailField } from "@lizzo/contracts/auth/email";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { database, mode } from "@lizzo/api/runtime";
import { derive, throttle } from "../auth/credentials";
import {
  requireLogin,
  sessionDigest,
  verifyOwnPassword,
} from "../auth/session.service";
import { uid } from "@lizzo/domain/records/identity";
import { BusinessError, requireThat } from "@lizzo/domain/errors";
import {
  passwordMaxLength,
  validNewPassword,
} from "@lizzo/contracts/auth/password-policy";

const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const duplicate =
  "Este e-mail já tem uma conta. O cadastro existente foi preservado.";
function failure(error: unknown) {
  if (error instanceof BusinessError)
    return reply({ error: error.message }, error.status);
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return reply(
      { error: "Confira o nome, o e-mail, as senhas e o tipo de conta." },
      400,
    );
  if (error instanceof Error && /UNIQUE constraint/.test(error.message))
    return reply({ error: duplicate }, 409);
  const code = (error as { code?: string })?.code;
  if (code === "42703" || code === "42883")
    return reply(
      {
        error:
          "Aplique a etapa 09_contas_painel.sql no banco do Lizzo para habilitar o cadastro.",
      },
      503,
    );
  return reply(
    {
      error:
        "Não foi possível acessar as contas. Confira a conexão e as atualizações do banco.",
    },
    500,
  );
}
async function founder(request: Request) {
  const user = await requireLogin(request);
  requireThat(user.isOwner, "Área exclusiva dos fundadores.", 403);
  return user;
}

export async function GET(request: Request) {
  try {
    await founder(request);
    const params = new URL(request.url).searchParams;
    const page = z.coerce
      .number()
      .int()
      .min(1)
      .max(1000000)
      .parse(params.get("page") ?? 1);
    const search = z
      .string()
      .trim()
      .max(120)
      .parse(params.get("q") ?? "");
    const pattern = "%" + search.replace(/[!%_]/g, "!$&") + "%";
    const pageSize = 15;
    // Não lista clientes autônomos nem devolve credenciais ou endereços completos.
    const { results } = await database()
      .prepare(
        `SELECT a.name,a.email,a.created,by_user.name AS creator,f.slot,
              CASE WHEN a.hash LIKE 'initial:%' THEN 1 ELSE 0 END AS pending
       FROM accounts a LEFT JOIN stage_admin f ON f."user"=a.id
         LEFT JOIN accounts by_user ON by_user.id=a.provisioned_by
       WHERE (f.slot IS NOT NULL OR a.provisioned_by IS NOT NULL)
         AND lower(a.name) LIKE lower(?) ESCAPE '!'
       ORDER BY a.created DESC,a.id DESC LIMIT ? OFFSET ?`,
      )
      .bind(pattern, pageSize + 1, (page - 1) * pageSize)
      .all<{
        name: string;
        email: string;
        created: number;
        creator: string | null;
        slot: number | null;
        pending: number;
      }>();
    return reply({
      items: results.slice(0, pageSize).map(({ email, pending, ...other }) => ({
        ...other,
        email: email.slice(0, 1) + "•••" + email.slice(email.lastIndexOf("@")),
        pending: !!pending,
      })),
      hasNext: results.length > pageSize,
    });
  } catch (error) {
    return failure(error);
  }
}

const input = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .regex(/^[^\p{Cc}]+$/u),
    email: emailField,
    role: z.enum(["user", "founder"]),
    initial: z.string().refine(validNewPassword),
    confirmation: z.string().refine(validNewPassword),
    current: z.string().min(1).max(passwordMaxLength),
    confirmFounder: z.boolean().optional(),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const user = await founder(request);
    requireThat(
      request.headers.get("x-nexo") === "1" &&
        [null, "same-origin", "none"].includes(
          request.headers.get("sec-fetch-site"),
        ) &&
        request.headers.get("content-type")?.startsWith("application/json") &&
        Number(request.headers.get("content-length") || 0) < 8192,
      "Solicitação inválida.",
      403,
    );
    const data = input.parse(await request.json());
    const privileged = data.role === "founder";
    requireThat(
      !privileged || data.confirmFounder === true,
      "Confirme o acesso administrativo do novo fundador.",
    );
    requireThat(
      data.initial === data.confirmation,
      "As senhas iniciais não coincidem.",
    );
    requireThat(
      data.initial !== data.current,
      "A senha inicial precisa ser diferente da sua senha.",
    );
    await throttle("provision:" + user.key, 20);
    const verified = await verifyOwnPassword(user, data.current);
    const session = sessionDigest(request);
    requireThat(session, "Entre novamente.", 401);
    const id = uid(),
      salt = randomBytes(16).toString("hex");
    const hash = derive(data.initial, salt).toString("hex");
    const db = database();
    if (mode() === "postgres") {
      // A função privada só insere uma conta nova e valida a sessão na mesma transação.
      const result = await db
        .prepare(
          "SELECT lizzo_app.provision_account(?,?,?,?,?,?,?,?,?::boolean) AS slot",
        )
        .bind(
          session,
          user.key,
          verified,
          id,
          data.name,
          data.email,
          salt,
          hash,
          privileged ? "true" : "false",
        )
        .first<{ slot: number }>();
      requireThat(
        result && result.slot !== -1,
        "Sessão alterada. Entre novamente.",
        401,
      );
      requireThat(result.slot !== -2, duplicate, 409);
    } else {
      const now = Date.now();
      const statements = [
        db
          .prepare(
            `INSERT INTO accounts(id,name,email,salt,hash,created,provisioned_by)
         SELECT ?,?,?,?,?,?,a.id FROM accounts a JOIN stage_admin f ON f."user"=a.id
         JOIN sessions s ON s.account=a.id
         WHERE a.id=? AND a.hash=? AND s.digest=? AND s.expires>?`,
          )
          .bind(
            id,
            data.name,
            data.email,
            salt,
            "initial:" + hash,
            now,
            user.key,
            verified,
            session,
            now,
          ),
      ];
      if (privileged)
        statements.push(
          db
            .prepare(
              `INSERT INTO stage_admin(slot,"user",created)
         SELECT (SELECT coalesce(max(slot),0)+1 FROM stage_admin),a.id,?
         FROM accounts a WHERE a.id=? AND a.provisioned_by=?`,
            )
            .bind(now, id, user.key),
        );
      const [created] = await db.batch(statements);
      requireThat(
        created.meta.changes === 1,
        "Sessão alterada. Entre novamente.",
        401,
      );
    }
    return reply({ created: true }, 201);
  } catch (error) {
    return failure(error);
  }
}
