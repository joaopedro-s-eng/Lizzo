"use client";

import { useEffect, useState, useRef } from "react";
import { Calendar, ChevronDown, Check } from "lucide-react";
import { period, dateLabel, lengthOf } from "@lizzo/domain/format/dates";
import { useUI } from "../context/workspace";
import { Field } from "./fields";

export function PeriodPicker() {
  const { range, setRange } = useUI();
  const [menu, open] = useState(false),
    [custom, setCustom] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function away(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) open(false);
    }
    document.addEventListener("click", away);
    return () => document.removeEventListener("click", away);
  }, []);
  const opts = [
    "Hoje",
    "Últimos 7 dias",
    "Últimos 30 dias",
    "Este mês",
    "Últimos 90 dias",
  ];
  const values = [1, 7, 30, 0, 90];
  const current = values.findIndex(
    (n) => period(n).from === range.from && period(n).to === range.to,
  );
  return (
    <div className="relative" ref={ref}>
      <button
        className="outline period"
        aria-expanded={menu}
        onClick={() => {
          open(!menu);
          setCustom(false);
        }}
      >
        <Calendar />
        {opts[current] ||
          dateLabel(range.from, true) + " – " + dateLabel(range.to, true)}
        <ChevronDown />
      </button>
      {menu && (
        <div className="pop period-pop">
          {!custom ? (
            <>
              {opts.map((opt, i) => (
                <button
                  key={opt}
                  onClick={() => {
                    setRange(period(values[i]));
                    open(false);
                  }}
                >
                  {opt}
                  {current === i && <Check />}
                </button>
              ))}
              <button onClick={() => setCustom(true)}>Personalizado</button>
            </>
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const r = {
                  from: String(f.get("from")),
                  to: String(f.get("to")),
                };
                if (lengthOf(r) < 1 || lengthOf(r) > 366) {
                  e.currentTarget
                    .querySelector("input")
                    ?.setCustomValidity("Escolha de 1 a 366 dias.");
                  e.currentTarget.reportValidity();
                  return;
                }
                setRange(r);
                open(false);
              }}
              onChange={(e) =>
                e.currentTarget.querySelector("input")?.setCustomValidity("")
              }
            >
              <Field
                type="date"
                name="from"
                initial={range.from}
                required
                label="De"
              />
              <Field
                name="to"
                type="date"
                initial={range.to}
                required
                label="Até"
              />
              <button className="primary">Aplicar</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
