import test from "node:test";
import assert from "node:assert/strict";
import { labelSchema, savedLabel } from "@lizzo/contracts/inventory/labels";
import {
  sheet,
  presets as labelPresets,
  measurePrice,
  labelCode,
} from "@lizzo/domain/inventory/labels";
import { person } from "./fixtures.mjs";

test("modelos de etiqueta validam medidas, campos, códigos, importação e paginação", () => {
  for (const m of labelPresets) {
    assert(labelSchema.safeParse(m).success);
    assert.equal(sheet(m, false).capacity, 1);
    assert(sheet(m, true).capacity > 0);
    assert(savedLabel.safeParse({ version: 1, model: m }).success);
  }
  const model = labelPresets[0];
  assert.equal(sheet(model, true).capacity, 14);
  for (const bad of [
    { width: 191 },
    { paper: "red" },
    { fields: model.fields.map((f) => ({ ...f, x: 99 })) },
    { fields: model.fields.map((f) => ({ ...f, key: "price" })) },
  ]) {
    assert(!labelSchema.safeParse({ ...model, ...bad }).success);
  }
  assert(
    !savedLabel.safeParse({
      version: 1,
      model,
      image: "https://example.invalid/a.png",
    }).success,
  );
  assert(
    !savedLabel.safeParse({
      version: 1,
      model: { ...model, background: person.id },
    }).success,
  );
  assert.equal(measurePrice(1125, 500, "ml"), "R$ 22,50 / L");
  assert.equal(measurePrice(1125, 0, "g"), "");
  assert.equal(labelCode({ id: "a", sku: "A-1" }, []).format, "CODE128");
  assert.equal(
    labelCode({ id: "a", gtin: "3017620422003" }, []).format,
    "EAN13",
  );
  assert.equal(
    labelCode({ id: "a", sku: "A-1" }, [{ id: "b", sku: "a-1" }]),
    undefined,
  );
});
