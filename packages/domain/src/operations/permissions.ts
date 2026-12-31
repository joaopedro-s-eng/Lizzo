import { requireThat } from "../errors";

export function permit(enabled: string[], kind: string) {
  requireThat(
    enabled.includes(kind === "moves" ? "stock" : kind),
    "Este recurso está desativado ou seu perfil não tem acesso.",
    403,
  );
}
