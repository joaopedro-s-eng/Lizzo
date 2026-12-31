"use client";

import {
  ShoppingBag,
  ShoppingCart,
  Store,
  Scissors,
  Pizza,
  Coffee,
  BriefcaseBusiness,
  Package,
  ChartNoAxesCombined,
  SlidersHorizontal,
  Users,
  Wallet,
  CalendarDays,
  Truck,
  ChefHat,
  ClipboardList,
} from "lucide-react";

export const sectors = [
  {
    title: "Cafeterias",
    icon: Coffee,
    heading: "Do primeiro café ao fechamento.",
    text: "Registre cada pedido, acompanhe o caixa do dia e confira quais produtos precisam de reposição.",
    view: "Vendas de hoje",
    rows: [
      ["Cappuccino e pão de queijo", "R$ 21,00"],
      ["Café coado", "R$ 8,00"],
      ["Croissant e suco", "R$ 26,00"],
    ],
    cardIcon: ShoppingBag,
  },
  {
    title: "Barbearias",
    icon: Scissors,
    heading: "Mais tempo para cada cliente.",
    text: "Organize horários por profissional, evite reservas sobrepostas e acompanhe comissões por atendimento.",
    view: "Próximos horários",
    rows: [
      ["Corte clássico", "14h00"],
      ["Corte e barba", "14h45"],
      ["Barba", "15h30"],
    ],
    cardIcon: CalendarDays,
  },
  {
    title: "Mercados",
    icon: ShoppingCart,
    heading: "O estoque acompanha as vendas.",
    text: "Dê baixa nos produtos a cada venda e receba alertas antes de acabar a mercadoria ou vencer um lote.",
    view: "Estoque da loja",
    rows: [
      ["Café torrado", "32 un."],
      ["Leite integral", "16 un."],
      ["Pão artesanal", "6 un."],
    ],
    cardIcon: Package,
  },
  {
    title: "Pizzarias",
    icon: Pizza,
    heading: "Cada pedido no lugar certo.",
    text: "Encaminhe pedidos para a cozinha e acompanhe a preparação, a retirada e a saída para entrega.",
    view: "Fila de pedidos",
    rows: [
      ["Pedido 042 · Marguerita", "Em preparo"],
      ["Pedido 041 · Calabresa", "Pronto"],
      ["Pedido 040 · Muçarela", "Em trânsito"],
    ],
    cardIcon: ChefHat,
  },
  {
    title: "Lojas",
    icon: Store,
    heading: "Veja o que entra e o que sai.",
    text: "Consulte o histórico de clientes e acompanhe vendas, quantidades disponíveis e entregas em andamento.",
    view: "Entregas de hoje",
    rows: [
      ["Pedido 128", "A separar"],
      ["Pedido 126", "Em trânsito"],
      ["Pedido 121", "Entregue"],
    ],
    cardIcon: Truck,
  },
  {
    title: "Serviços",
    icon: BriefcaseBusiness,
    heading: "Organize os serviços em aberto.",
    text: "Crie cadastros personalizados para orçamentos e ordens de serviço, com os campos que sua equipe precisa.",
    view: "Ordens de serviço",
    rows: [
      ["Manutenção preventiva", "12/05"],
      ["Instalação", "13/05"],
      ["Revisão de equipamento", "15/05"],
    ],
    cardIcon: ClipboardList,
  },
];

export const features = [
  [
    Wallet,
    "Financeiro",
    "Veja entradas, despesas e contas que ainda precisam ser pagas ou recebidas.",
  ],
  [
    ShoppingBag,
    "Vendas",
    "Registre produtos e serviços, pagamentos pendentes e estornos.",
  ],
  [
    Package,
    "Estoque",
    "Acompanhe as quantidades disponíveis e os itens que precisam de reposição.",
  ],
  [
    Users,
    "Clientes",
    "Consulte contatos e o histórico de compras de cada cliente.",
  ],
  [
    ChartNoAxesCombined,
    "Relatórios",
    "Compare períodos e exporte suas movimentações em CSV.",
  ],
  [
    SlidersHorizontal,
    "Personalização",
    "Escolha os módulos, crie campos e personalize as cores e a marca da sua empresa em qualquer plano.",
  ],
] as const;

export const faq = [
  [
    "O que está incluído nos R$ 140 por mês?",
    "O Essencial inclui todos os módulos de gestão, a criação de cadastros e a identidade visual da sua empresa. Você escolhe quais módulos usar. Nesta versão de homologação, a assinatura é simulada e você não será cobrado.",
  ],
  [
    "Como funciona a personalização?",
    "O dono configura a própria loja em Configurações. Se precisar de ajuda, pode autorizar o fundador por até 24 horas em Acessos. O plano Personalizado prevê mais tokens de IA e rotinas mais eficientes. As consultas de IA ainda estão desativadas.",
  ],
  [
    "Cada empresa tem seu próprio acesso?",
    "Sim. O acesso ao painel exige login. Os registros ficam separados por empresa, e as pessoas convidadas têm acesso apenas aos módulos liberados para elas.",
  ],
  [
    "Posso emitir notas e cobrar por Pix?",
    "Nesta versão você pode registrar o meio de pagamento e acompanhar o caixa. A confirmação bancária automática e a emissão de notas fiscais ainda não estão disponíveis.",
  ],
  [
    "Como entro se já tenho uma conta?",
    "Use Entrar no topo da página. Se você recebeu um convite, abra o link enviado pela pessoa responsável e use o mesmo e-mail indicado no convite.",
  ],
];

export const links = [
  ["Recursos", "recursos"],
  ["Segmentos", "segmentos"],
  ["Planos", "planos"],
  ["Dúvidas", "duvidas"],
];
