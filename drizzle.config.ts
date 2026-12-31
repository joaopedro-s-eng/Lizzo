import { defineConfig } from "drizzle-kit";

export default defineConfig({
  out: "./drizzle",
  schema: "./apps/api/src/infrastructure/database/d1/schema.ts",
  dialect: "sqlite",
});
