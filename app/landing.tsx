"use client";
import { ThemePicker } from "./theme";
import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  Menu,
  X,
  Check,
  CheckCircle2,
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
  ChevronDown,
  LoaderCircle,
  CalendarDays,
  Truck,
  ChefHat,
  ClipboardList,
  TrendingUp,
  Layers3,
} from "lucide-react";
import { Mark } from "./ui";
import { submitCommercial } from "./commercial";
import "./landing.css";

const sectors = [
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
const features = [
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
const faq = [
  [
    "O que está incluído nos R$ 140 por mês?",
    "O Essencial inclui todos os módulos de gestão, a criação de cadastros e a identidade visual da sua empresa. Você escolhe quais módulos usar. Nesta versão de homologação, a assinatura é simulada e você não será cobrado.",
  ],
  [
    "Como funciona a personalização?",
    "O dono configura a própria loja em Personalização. Se precisar de ajuda, pode autorizar o fundador por até 24 horas em Acessos. O plano Personalizado prevê mais tokens de IA e rotinas mais eficientes. As consultas de IA ainda estão desativadas.",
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
const links = [
  ["Recursos", "recursos"],
  ["Segmentos", "segmentos"],
  ["Planos", "planos"],
  ["Dúvidas", "duvidas"],
];
function Brand() {
  return (
    <a className="wordmark" href="#inicio" aria-label="Lizzo, início">
      <Mark />
      Lizzo
    </a>
  );
}
function LeadForm({ close, initial }: { close: () => void; initial: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState(false),
    [busy, work] = useState(false),
    [error, fail] = useState("");
  const [id] = useState(() => crypto.randomUUID());
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    work(true);
    fail("");
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await submitCommercial({ action: "lead", id, ...fields });
      setDone(true);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  return (
    <dialog
      ref={ref}
      className="landing-dialog"
      aria-labelledby="lead-heading"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="dialog">
        <div className="flex between dialog-head">
          <h2 id="lead-heading">
            {done ? "Pedido registrado" : "Consultar plano Personalizado"}
          </h2>
          <button
            disabled={busy}
            className="icon"
            aria-label="Fechar formulário"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {done ? (
          <div className="stack">
            <CheckCircle2 className="checkout-done" />
            <p>
              Sua solicitação de teste já está no painel dos fundadores. Nenhum
              serviço foi contratado.
            </p>
            <button className="primary" onClick={close}>
              Concluir
            </button>
          </div>
        ) : (
          <form className="stack" onSubmit={send}>
            <p>
              Todos os módulos já fazem parte do Essencial. Conte quais rotinas
              você quer agilizar. Use dados fictícios nesta homologação.
            </p>
            <div className="field-grid">
              <label>
                Seu nome
                <input
                  required
                  maxLength={120}
                  name="name"
                  placeholder="Nome completo"
                />
              </label>
              <label>
                E-mail
                <input
                  required
                  type="email"
                  maxLength={254}
                  name="email"
                  placeholder="voce@empresa.com"
                />
              </label>
              <label>
                Empresa
                <input
                  required
                  maxLength={120}
                  name="business"
                  placeholder="Nome da empresa"
                />
              </label>
              <label>
                Segmento
                <input
                  name="sector"
                  required
                  defaultValue={initial}
                  maxLength={120}
                  placeholder="Ex. Barbearia"
                />
              </label>
            </div>
            <label>
              Telefone (opcional)
              <input
                name="phone"
                type="tel"
                maxLength={32}
                placeholder="(00) 00000-0000"
              />
            </label>
            <label>
              Quais tarefas você quer agilizar?
              <textarea
                rows={3}
                name="details"
                required
                minLength={8}
                maxLength={1500}
                placeholder="Ex. Quero resumir o fechamento da loja e revisar pedidos de reposição."
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              {busy && <LoaderCircle className="spin" />}Enviar solicitação
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}
export default function Landing() {
  const [chosen, choose] = useState(0),
    [form, open] = useState<string | null>(null),
    [menu, toggle] = useState(false);
  const sector = sectors[chosen];
  useEffect(() => {
    if (location.hash.startsWith("#convite="))
      location.replace("/entrar" + location.hash);
  }, []);
  return (
    <div className="nexo-landing" id="inicio">
      <header className="site-bar">
        <div className="site-wrap site-row">
          <Brand />
          <nav
            aria-label="Página inicial"
            className={menu ? "site-links nav-open" : "site-links"}
          >
            {links.map(([name, key]) => (
              <a key={key} href={"#" + key} onClick={() => toggle(false)}>
                {name}
              </a>
            ))}
          </nav>
          <div className="site-actions">
            <ThemePicker />
            <a href="/entrar" className="site-enter">
              Entrar
            </a>
            <a href="/assinar" className="site-cta top-cta">
              Começar agora
            </a>
            <button
              className="menu-site"
              aria-label={menu ? "Fechar menu" : "Abrir menu"}
              aria-expanded={menu}
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <div className="site-hero">
        <div className="site-wrap hero-two">
          <div className="hero-copy">
            <div className="site-eyebrow">
              <Layers3 />
              Gestão para pequenos negócios
            </div>
            <h1>
              Seu negócio
              <br />
              <em>em um só lugar.</em>
            </h1>
            <p>
              Organize vendas, estoque e finanças com um sistema que se adapta à
              rotina da sua empresa.
            </p>
            <div className="hero-actions">
              <a href="/assinar" className="site-cta">
                Assinar por R$ 140/mês
              </a>
              <button
                className="site-cta site-secondary"
                onClick={() => open("")}
              >
                <SlidersHorizontal />
                Consultar Personalizado
              </button>
            </div>
            <div className="hero-detail">
              <Check />
              Acesso individual <i /> <Check />
              Simulação sem cobrança
            </div>
          </div>
          <div className="shop-photo">
            <img
              src="/nexo-padaria.webp"
              fetchPriority="high"
              width={1254}
              height={1254}
              alt="Empreendedora conferindo as vendas no tablet em sua padaria"
            />
            <div
              className="sale-float"
              aria-label="Exemplo de registro de venda"
            >
              <span>
                <Check />
              </span>
              <div>
                <b>Venda registrada</b>
                <small>R$ 86,50</small>
              </div>
            </div>
            <div
              className="chart-float"
              aria-label="Exemplo ilustrativo de vendas"
            >
              <div>
                <span>Vendas de hoje</span>
                <span>
                  <TrendingUp />
                  12,8%
                </span>
              </div>
              <b>R$ 2.480,00</b>
              <svg viewBox="0 0 210 52" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="sale-fill" x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor="#0ba879" stopOpacity=".22" />
                    <stop offset="1" stopColor="#0ba879" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M2 44 L17 36 28 40 48 27 61 32 75 25 90 28 106 14 122 23 137 19 147 22 163 10 177 14 191 9 208 3 V52 H2Z"
                  fill="url(#sale-fill)"
                />
                <path
                  d="M2 44 L17 36 28 40 48 27 61 32 75 25 90 28 106 14 122 23 137 19 147 22 163 10 177 14 191 9 208 3"
                  stroke="#06966e"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        </div>
      </div>
      <section id="segmentos" className="sector-band">
        <div className="site-wrap">
          <p className="band-label">Escolha seu segmento</p>
          <div className="sector-switch">
            {sectors.map((item, i) => (
              <button
                key={item.title}
                aria-pressed={chosen === i}
                onClick={() => {
                  choose(i);
                  document
                    .getElementById("exemplo")
                    ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
                }}
              >
                <item.icon />
                {item.title}
              </button>
            ))}
          </div>
          <div className="example-business" id="exemplo" key={sector.title}>
            <div>
              <span className="site-kicker">{sector.title}</span>
              <h2>{sector.heading}</h2>
              <p>{sector.text}</p>
              <button
                onClick={() => open(sector.title)}
                className="site-cta site-secondary"
              >
                Consultar Personalizado
              </button>
            </div>
            <div className="business-preview">
              <div>
                <sector.cardIcon />
                <b>{sector.view}</b>
                <small>Exemplo</small>
              </div>
              {sector.rows.map(([k, v]) => (
                <div key={k}>
                  <span>{k}</span>
                  <strong>{v}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section id="recursos" className="section-space site-wrap">
        <span className="site-kicker">Recursos</span>
        <h2>O que você pode fazer no Lizzo</h2>
        <div className="site-features">
          {features.map(([Icon, title, desc]) => (
            <article key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
      </section>
      <section id="planos" className="section-space site-price">
        <div className="site-wrap">
          <span className="site-kicker">Planos</span>
          <h2>Todos os módulos em ambos os planos</h2>
          <div className="price-grid">
            {[false, true].map((custom) => (
              <article key={String(custom)}>
                <h3>{custom ? "Personalizado" : "Essencial"}</h3>
                <div>
                  {custom ? (
                    "Sob consulta"
                  ) : (
                    <>
                      R$ 140 <small>/ mês</small>
                    </>
                  )}
                </div>
                <p>
                  {custom
                    ? "Para quem quer agilizar tarefas frequentes."
                    : "Para organizar o dia a dia de uma empresa."}
                </p>
                <ul>
                  {(custom
                    ? [
                        "Tudo o que o Essencial inclui",
                        "Maior franquia de IA em planejamento",
                        "Rotinas mais eficientes em estudo",
                      ]
                    : [
                        "Todos os módulos de gestão",
                        "Criação de módulos e campos",
                        "Marca, cores e acessos da equipe",
                      ]
                  ).map((t) => (
                    <li key={t}>
                      <Check />
                      {t}
                    </li>
                  ))}
                </ul>
                {custom ? (
                  <button
                    onClick={() => open("")}
                    className="site-cta site-secondary"
                  >
                    Solicitar proposta
                  </button>
                ) : (
                  <a className="site-cta" href="/assinar">
                    Assinar o Essencial
                  </a>
                )}
              </article>
            ))}
          </div>
          <p className="pricing-note">
            Ambiente de homologação. A assinatura é simulada, sem cobrança real.
          </p>
        </div>
      </section>
      <section id="duvidas" className="section-space site-wrap site-faq">
        <h2>Dúvidas frequentes</h2>
        <div>
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <ChevronDown />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <footer>
        <div className="site-wrap">
          <Brand />
          <span>Gestão empresarial</span>
          <a href="/entrar">Entrar no sistema</a>
        </div>
      </footer>
      {form !== null && <LeadForm initial={form} close={() => open(null)} />}
    </div>
  );
}
