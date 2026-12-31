import { parse } from "../../shared/http/client";

export const post = async (data: object) =>
  parse(
    await fetch("/api/whatsapp", {
      method: "POST",
      headers: { "x-nexo": "1", "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
