"use client";

import { Mark } from "../../shared/ui/icons";

export function HomeLink() {
  return (
    // eslint-disable-next-line @next/next/no-html-link-for-pages -- Mesma navegação nativa no Next e no Vinext.
    <a className="wordmark" href="/" aria-label="Lizzo · Página inicial">
      <Mark />
      Lizzo
    </a>
  );
}

export function Artwork() {
  return (
    <section className="nexo-art">
      <HomeLink />
      <svg
        aria-hidden="true"
        viewBox="0 0 680 730"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="leaf" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#9cffe0" />
            <stop offset=".54" stopColor="#20c69e" />
            <stop offset="1" stopColor="#065c51" />
          </linearGradient>
          <linearGradient id="fade" x1="0" x2=".42" y1=".1" y2="1">
            <stop stopColor="#57e6b1" />
            <stop offset="1" stopColor="#006050" />
          </linearGradient>
          <pattern
            id="pin"
            width="26"
            height="26"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1" cy="1" r=".85" fill="#e6fff5" opacity=".22" />
          </pattern>
        </defs>
        <rect width="680" height="730" fill="url(#pin)" />
        {Array.from({ length: 46 }, (_, i) => (
          <path
            key={i}
            d={`M -100 ${640 - i * 3.6} C 170 ${670 - i * 5}, 400 ${-35 + i * 8}, 760 ${265 + i * 4}`}
            fill="none"
            stroke="#bafce4"
            opacity=".13"
            strokeWidth=".85"
          />
        ))}
        <g transform="translate(167 212)">
          {[0, 1, 2].map((k) => (
            <g
              key={k}
              transform={`translate(${k * 117} ${k === 1 ? 4 : 0}) skewY(${k === 1 ? 29 : -29}) translate(0 ${k === 1 ? 0 : 63})`}
            >
              <rect
                x="0"
                y="0"
                width="108"
                height="257"
                rx="15"
                fill={k === 1 ? "url(#fade)" : "url(#leaf)"}
                stroke="#abffe8"
                strokeOpacity=".58"
                strokeWidth="1.4"
              />
              {Array.from({ length: 23 }, (_, j) => (
                <path
                  key={j}
                  d={`M ${6 + j * 4.3} 16 V 241`}
                  stroke="#09554c"
                  strokeOpacity=".15"
                  strokeWidth="1.2"
                />
              ))}
            </g>
          ))}
        </g>
      </svg>
      <div className="art-foot">Gestão empresarial</div>
    </section>
  );
}
