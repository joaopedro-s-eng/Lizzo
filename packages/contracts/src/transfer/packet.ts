import { z } from "zod";
import { title } from "../companies/config";

export const format = "lizzo.cadastros.v1";

export const batchSize = 400;

export const maxRecords = 10000;

export const maxBytes = 10 * 1024 * 1024;

export const sections = ["fornecedores", "clientes", "produtos"] as const;

export type Section = (typeof sections)[number];

export const modulesFor = {
  fornecedores: "suppliers",
  clientes: "clients",
  produtos: "stock",
} as const;

const text = z.string().trim().max(260).default("");

const common = {
  nome: title,
  categoria: text,
  observacoes: z.string().trim().max(2000).default(""),
};

const contact = z
  .object({
    ...common,
    telefone: text,
    email: z
      .union([z.string().trim().max(260).email(), z.literal("")])
      .default(""),
    endereco: text,
  })
  .strict();

const amount = z.number().min(0).max(999999999.99).multipleOf(0.01);

const product = z
  .object({
    ...common,
    sku: text,
    gtin: text,
    marca: text,
    unidade: z.string().trim().min(1).max(32).default("un"),
    preco: amount,
    custo: amount.default(0),
    saldo: z.number().nonnegative().default(0),
    minimo: z.number().nonnegative().default(0),
    fornecedor: text,
    lote: text,
    validade: text,
  })
  .strict();

export const packet = z
  .object({
    formato: z.literal(format),
    fornecedores: z.array(contact).default([]),
    clientes: z.array(contact).default([]),
    produtos: z.array(product).default([]),
  })
  .strict();

export type Packet = z.infer<typeof packet>;
