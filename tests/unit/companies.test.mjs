import test from "node:test";
import assert from "node:assert/strict";
import { appearanceFor } from "@lizzo/domain/companies/appearance";
import { appearanceSchema } from "@lizzo/contracts/companies/config";
import { initialModules } from "@lizzo/domain/companies/plans";

test("perfis comerciais começam com módulos adequados", () => {
  assert(initialModules("Restaurante").includes("kitchen"));
  assert(!initialModules("Comércio").includes("kitchen"));
  assert(initialModules("Barbearia").includes("commission"));
  assert(!initialModules("Serviços").includes("stock"));
  assert(!initialModules("Personalizado").includes("ai"));
});
test("layout altera posição, cor e formato", () => {
  const variants = ["original", "violet", "graphite", "ocean"].map((k) =>
    appearanceSchema.parse(appearanceFor(k)),
  );
  for (const k of ["menu", "actions", "shape", "accent"])
    assert(new Set(variants.map((v) => v[k])).size >= 3);
  assert(
    !appearanceSchema.safeParse({ ...variants[0], accent: "red" }).success,
  );
});
