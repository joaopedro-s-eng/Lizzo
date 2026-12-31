import "@fontsource-variable/inter";
import "@lizzo/web/styles/globals.css";
import "@lizzo/web/styles/controls.css";
import "@lizzo/web/features/acceptance/acceptance.css";
import "@lizzo/web/styles/appearance.css";
import "@lizzo/web/features/records/record-list.css";
import { Appearance } from "@lizzo/web/shared/theme/theme";
export const metadata = {
  title: "Lizzo · Homologação",
  description:
    "Controle operações, finanças e equipe em um painel configurável por empresa.",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body>
        <Appearance>{children}</Appearance>
      </body>
    </html>
  );
}
