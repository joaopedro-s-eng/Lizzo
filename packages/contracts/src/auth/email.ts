import { z } from "zod";

export const emailField = z
  .string()
  .trim()
  .max(254)
  .email()
  .transform((v) => v.toLowerCase());
