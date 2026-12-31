"use client";

import { ThemePicker } from "../../shared/theme/theme";
import { useState, useEffect } from "react";
import {
  Menu,
  X,
  Check,
  SlidersHorizontal,
  ChevronDown,
  TrendingUp,
  Layers3,
} from "lucide-react";
import { Mark } from "../../shared/ui/icons";
import { sectors, features, faq, links } from "./landing-content";
import { LeadForm } from "./lead-form";
import "./landing.css";

function Brand() {
  return (
    <a className="wordmark" href="#inicio" aria-label="Lizzo, início">
      <Mark />
      Lizzo
    </a>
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
