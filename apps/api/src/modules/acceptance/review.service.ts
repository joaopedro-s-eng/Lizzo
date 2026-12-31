import type { WriteContext } from "../workspace/write-context";
import { database } from "@lizzo/api/runtime";
import { requireThat } from "@lizzo/domain/errors";
import { z } from "zod";
import { scenarios } from "@lizzo/contracts/acceptance/scenarios";
import { title } from "@lizzo/contracts/companies/config";

export function reviewScenario({ id, data, statements }: WriteContext) {
  const check = z
    .object({
      checkId: title,
      result: z.enum(["pendente", "aprovado", "falhou"]),
      note: z.string().trim().max(320),
    })
    .parse(data.check);
  requireThat(
    scenarios.some((s) => s.id === check.checkId),
    "Cenário inválido.",
  );
  requireThat(
    check.result !== "falhou" || check.note,
    "Descreva o que falhou.",
  );
  statements.push(
    database()
      .prepare(
        "INSERT INTO acceptance(company,check_id,result,note,updated) VALUES(?,?,?,?,?) ON CONFLICT(company,check_id) DO UPDATE SET result=excluded.result,note=excluded.note,updated=excluded.updated",
      )
      .bind(id, check.checkId, check.result, check.note, Date.now()),
  );
}
