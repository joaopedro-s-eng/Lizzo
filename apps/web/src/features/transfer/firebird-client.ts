import {
  catalog,
  conversionGrant,
  maxInstructionBytes,
  type FdbAction,
  type Mapping,
} from "@lizzo/contracts/transfer/firebird";
import {
  format,
  type Packet,
  type Section,
} from "@lizzo/contracts/transfer/packet";
import { parse } from "../../shared/http/client";

type Job =
  | { action: "inspect"; file: File }
  | { action: "import"; file: File; mapping: Mapping }
  | { action: "export"; packet: Packet; selected: Section[] }
  | { action: "template" };

function encode(job: Job) {
  const action = job.action === "template" ? "export" : job.action;
  const mapping = job.action === "import" ? job.mapping : undefined;
  const line = JSON.stringify({ action, mapping }) + "\n";
  if (new Blob([line]).size > maxInstructionBytes)
    throw Error("O mapeamento excede o limite. Selecione menos colunas.");
  const sections =
    job.action === "export" ? job.selected : Object.keys(mapping ?? {});
  const packet =
    job.action === "export"
      ? Object.fromEntries(
          job.selected.map((section) => [section, job.packet[section]]),
        )
      : {};
  // A moldura inteira é autenticada, incluindo o filtro de empresa escolhido.
  const bytes =
    "file" in job ? job.file : JSON.stringify({ formato: format, ...packet });
  return {
    body: new Blob([line, bytes], { type: "application/octet-stream" }),
    sections,
  };
}

async function authorize(
  action: FdbAction,
  id: string,
  body: Blob,
  sections: string[],
  signal: AbortSignal,
) {
  if (!crypto.subtle)
    throw Error("Abra o Lizzo por HTTPS para usar o Firebird.");
  const hash = await crypto.subtle.digest("SHA-256", await body.arrayBuffer());
  const sha256 = Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const result = await fetch("/api/firebird", {
    method: "POST",
    headers: { "x-nexo": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ action, id, sections, sha256, size: body.size }),
    signal,
    redirect: "error",
    credentials: "same-origin",
  });
  return conversionGrant.parse(await parse(result));
}

export async function convertFirebird(
  id: string,
  service: string,
  job: Job,
  signal: AbortSignal,
) {
  const { body, sections } = encode(job);
  const { endpoint, ticket } = await authorize(
    job.action,
    id,
    body,
    sections,
    signal,
  );
  if (endpoint !== service + "/v1/" + job.action)
    throw Error(
      "O serviço de conversão mudou. Atualize a página antes de continuar.",
    );
  // As credenciais da sessão nunca saem do Lizzo. Não seguir redirecionamentos com o arquivo.
  const result = await fetch(endpoint, {
    method: "POST",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    redirect: "error",
    headers: { Authorization: "Bearer " + ticket },
    body,
    signal,
  });
  if (!result.ok) {
    const detail = (await result.json().catch(() => null)) as {
      error?: unknown;
    } | null;
    throw Error(
      typeof detail?.error === "string"
        ? detail.error
        : "Conversor indisponível. Tente novamente.",
    );
  }
  if (job.action === "inspect")
    return {
      action: job.action,
      data: catalog.parse(await result.json()),
    } as const;
  if (job.action === "import")
    return {
      action: job.action,
      data: (await result.json()) as unknown,
    } as const;
  if (result.headers.get("content-type") !== "application/octet-stream")
    throw Error("Resposta inválida do conversor.");
  return { action: job.action, data: await result.blob() } as const;
}

export function downloadFile(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
