import "@fontsource-variable/inter";
import "./globals.css";
import "./controls.css";
import "./homologacao.css";
export const metadata = {
  title: "Lizzo · Homologação",
  description:
    "Controle operações, finanças e equipe em um painel configurável por empresa.",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
