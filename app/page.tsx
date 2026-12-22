import Landing from "./landing";
export const metadata = {
  title: "Lizzo | Sistema de gestão para pequenos negócios",
  description:
    "Controle vendas, estoque e finanças. Conheça o plano Essencial por R$ 140 por mês ou solicite um sistema personalizado.",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <Landing />;
}
