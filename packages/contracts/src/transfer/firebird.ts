import { z } from "zod";
import { maxBytes, sections, type Section } from "./packet";

export const maxDatabaseBytes = 128 * 1024 * 1024;
export const maxInstructionBytes = 16 * 1024;
export const fdbAction = z.enum(["inspect", "import", "export", "template"]);
export type FdbAction = z.infer<typeof fdbAction>;
export const conversion = z
  .object({
    id: z.string().uuid(),
    action: fdbAction,
    size: z.number().int().positive(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    sections: z.array(z.enum(sections)).max(sections.length),
  })
  .strict()
  .refine((v) => {
    const fromDatabase = v.action === "inspect" || v.action === "import";
    const select = v.action === "import" || v.action === "export";
    return (
      v.size <=
        (fromDatabase ? maxDatabaseBytes : maxBytes) + maxInstructionBytes &&
      new Set(v.sections).size === v.sections.length &&
      select === v.sections.length > 0
    );
  });
export type Conversion = z.infer<typeof conversion>;

export const conversionGrant = z
  .object({
    endpoint: z.string().url(),
    ticket: z.string().min(64).max(2048),
  })
  .strict();

const identifier = z.string().min(1).max(63);
export const catalog = z.object({
  tables: z.record(identifier, z.array(identifier).min(1)),
  model: z.object({
    produtos: z.record(z.string()),
    clientes: z.record(z.string()),
    fornecedores: z.record(z.string()),
  }),
  required: z.array(z.string()),
});
export type Catalog = z.infer<typeof catalog>;
export type SourceTable = {
  table: string;
  fields: Record<string, string>;
  company?: { column: string; value: string };
};
export type Mapping = Partial<Record<Section, SourceTable>>;
