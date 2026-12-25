"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  type Entry,
  today,
  shift,
  freeSlot,
  formatMoney,
  statuses,
  dateLabel,
} from "@/lib/business";
import { Dialog, Footer, useUI } from "./ui";
import { Records } from "./records";
const weekday = (day: string) =>
  new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" })
    .format(new Date(day + "T12:00Z"))
    .replace(".", "");
const clock = (minutes: number) =>
  String(Math.floor(minutes / 60)).padStart(2, "0") +
  ":" +
  String(minutes % 60).padStart(2, "0");
export function Agenda() {
  const { s, show, save, busy } = useUI();
  const [date, pick] = useState(today),
    [employee, filter] = useState(""),
    [mode, view] = useState("Dia");
  const staff = s.entries.filter(
    (e) => e.kind === "staff" && e.status !== "Arquivado",
  );
  const names = new Map(s.entries.map((e) => [e.id, e.name]));
  const start = shift(
      date,
      -((new Date(date + "T12:00Z").getUTCDay() + 6) % 7),
    ),
    days = Array.from({ length: 7 }, (_, i) => shift(start, i));
  const events = s.entries
    .filter(
      (e) => e.kind === "calendar" && (!employee || e.employee === employee),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const can = !s.operator || s.operator.rights.includes("records");
  const book = (day: string) =>
    show({ type: "appointment", key: day, kind: employee });
  const list = events.filter((e) =>
    mode === "Dia" ? e.date === date : days.includes(e.date),
  );
  const next = (e: Entry, status: string) =>
    save(
      "status",
      { entry: { id: e.id, kind: "calendar", status } },
      "Agenda atualizada.",
    ).catch(() => {});
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Agenda</h1>
          <p>Escolha um dia para ver os horários e os atendimentos.</p>
        </div>
        {can && (
          <button className="primary" onClick={() => book(date)}>
            <Plus />
            Agendar
          </button>
        )}
      </div>
      <div className="tab-buttons">
        {["Dia", "Semana", "Lista"].map((k) => (
          <button
            className={k === mode ? "selected" : ""}
            key={k}
            onClick={() => view(k)}
          >
            {k}
          </button>
        ))}
      </div>
      {mode === "Lista" ? (
        <Records kind="calendar" embedded />
      ) : (
        <section className="card staff-panel stack">
          <div className="flex wrap between">
            <div className="flex wrap">
              <button
                className="icon"
                aria-label="Semana anterior"
                onClick={() => pick(shift(date, -7))}
              >
                <ChevronLeft />
              </button>
              <button className="outline" onClick={() => pick(today())}>
                Hoje
              </button>
              <button
                className="icon"
                aria-label="Próxima semana"
                onClick={() => pick(shift(date, 7))}
              >
                <ChevronRight />
              </button>
              <input
                aria-label="Dia"
                type="date"
                value={date}
                onChange={(e) => pick(e.target.value || today())}
              />
            </div>
            {!!staff.length && (
              <select
                aria-label="Filtrar por profissional"
                value={employee}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">Todos os profissionais</option>
                {staff.map((e) => (
                  <option value={e.id} key={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="week-strip">
            {days.map((day) => (
              <button
                key={day}
                aria-pressed={day === date}
                onClick={() => {
                  pick(day);
                  view("Dia");
                }}
              >
                <small>{weekday(day)}</small>
                <strong>{day.slice(-2)}</strong>
                <small>
                  {
                    events.filter(
                      (e) => e.date === day && e.status !== "Cancelado",
                    ).length
                  }
                </small>
              </button>
            ))}
          </div>
          <h3>
            {mode === "Dia"
              ? dateLabel(date)
              : dateLabel(start) + " até " + dateLabel(days[6])}{" "}
            · {list.filter((e) => e.status !== "Cancelado").length}{" "}
            atendimento(s)
          </h3>
          {!list.length && <p>Sem horários reservados neste período.</p>}
          {list.map((e) => (
            <div key={e.id} className="agenda-slot">
              <time>
                {mode === "Semana" && dateLabel(e.date, true) + " · "}
                {e.time}
              </time>
              <div>
                <button
                  className="text-link"
                  onClick={() => show({ type: "detail", item: e })}
                >
                  {e.name}
                </button>
                <small>
                  {names.get(e.customer || "") || "Sem cliente"} ·{" "}
                  {names.get(e.employee || "") || "Equipe"} · {e.duration} min ·{" "}
                  {formatMoney(e.amount)}
                </small>
              </div>
              <span>{e.status}</span>
              {can && (
                <button
                  className="text-link"
                  onClick={() =>
                    show({
                      type: "repeatAppointment",
                      item: e,
                      key: shift(e.date, 7),
                    })
                  }
                >
                  Repetir
                </button>
              )}
              {can && e.status !== "Cancelado" && (
                <>
                  <button
                    className="outline"
                    onClick={() => show({ type: "appointment", item: e })}
                  >
                    Editar
                  </button>
                  {e.status !== "Concluído" && (
                    <button
                      className="outline"
                      disabled={busy}
                      onClick={() =>
                        next(
                          e,
                          e.status === "Agendado" ? "Confirmado" : "Concluído",
                        )
                      }
                    >
                      {e.status === "Agendado" ? "Confirmar" : "Concluir"}
                    </button>
                  )}
                </>
              )}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
export function Booking({
  repeat,
  item = repeat,
  day,
  employee,
}: {
  repeat?: Entry;
  item?: Entry;
  day?: string;
  employee?: string;
}) {
  const { s, save } = useUI();
  const [date, pick] = useState(day || item?.date || today()),
    [who, assign] = useState(item?.employee || employee || ""),
    [name, title] = useState(item?.name || ""),
    [duration, length] = useState(String(item?.duration || 30)),
    [price, total] = useState(String((item?.amount || 0) / 100)),
    [time, setTime] = useState(item?.time || "");
  const rows = s.entries,
    options = (k: string) =>
      rows
        .filter((e) => e.kind === k && e.status !== "Arquivado")
        .map((e) => (
          <option key={e.id} value={e.id}>
            {e.name}
          </option>
        ));
  const recent = [
    ...new Map(
      rows
        .filter((e) => e.kind === "calendar" && e.status !== "Cancelado")
        .slice(0, 80)
        .reverse()
        .map((e) => [e.name, e]),
    ).values(),
  ]
    .reverse()
    .slice(0, 5);
  const free = (minute: number) =>
    freeSlot(
      rows,
      date,
      minute,
      Number(duration),
      who,
      repeat ? undefined : item?.id,
    );
  const now = today();
  const localTime = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
  const slots = Array.from({ length: 23 }, (_, i) => 480 + i * 30).filter(
    (n) => (date > now || (date === now && clock(n) > localTime)) && free(n),
  );
  const [h, m] = time.split(":").map(Number),
    conflict = !!time && !free(h * 60 + m);
  return (
    <Dialog
      title={
        repeat
          ? "Repetir agendamento"
          : item
            ? "Editar agendamento"
            : "Novo agendamento"
      }
      wide
    >
      <form
        className="pos-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (conflict) return;
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          save(
            "save",
            {
              entry: {
                ...fields,
                id: repeat ? undefined : item?.id,
                kind: "calendar",
                date,
                time,
                employee: who,
                name,
                duration: Number(duration),
                amount: Math.round(Number(price) * 100),
              },
            },
            "Agendamento salvo.",
          ).catch(() => {});
        }}
      >
        <div>
          <label>
            Serviço ou compromisso
            <input
              value={name}
              maxLength={120}
              required
              onChange={(e) => title(e.target.value)}
              placeholder="Digite ou escolha um serviço recente"
            />
          </label>
          <div className="book-chips">
            {!recent.length &&
              ["Atendimento", "Consulta", "Retorno", "Reunião"].map((k) => (
                <button key={k} type="button" onClick={() => title(k)}>
                  {k}
                </button>
              ))}
            {recent.map((e) => (
              <button
                type="button"
                key={e.id}
                onClick={() => {
                  title(e.name);
                  length(String(e.duration || 30));
                  total(String(e.amount / 100));
                }}
              >
                {e.name} · {e.duration} min
              </button>
            ))}
          </div>
        </div>
        <div className="pos-pair">
          {s.org.config.enabled.includes("clients") && (
            <label>
              Cliente
              <select name="customer" defaultValue={item?.customer || ""}>
                <option value="">Sem vínculo</option>
                {options("clients")}
              </select>
            </label>
          )}
          {s.org.config.enabled.includes("staff") && (
            <label>
              Profissional
              <select value={who} onChange={(e) => assign(e.target.value)}>
                <option value="">Sem profissional</option>
                {options("staff")}
              </select>
            </label>
          )}
          <div>
            <label>
              Dia
              <input
                type="date"
                required
                value={date}
                onChange={(e) => pick(e.target.value)}
              />
            </label>
            <div className="book-chips">
              {["Hoje", "Amanhã", "Em 7 dias"].map((v, i) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => pick(shift(today(), [0, 1, 7][i]))}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label>
              Duração em minutos
              <input
                type="number"
                min="1"
                max="1440"
                value={duration}
                required
                onChange={(e) => length(e.target.value)}
              />
            </label>
            <div className="book-chips">
              {[15, 30, 45, 60, 90].map((v) => (
                <button
                  aria-pressed={String(v) === duration}
                  key={v}
                  type="button"
                  onClick={() => length(String(v))}
                >
                  {v} min
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex wrap between">
          <strong>Horários livres · 8h às 19h</strong>
          {slots.length > 0 && (
            <button
              className="text-link"
              type="button"
              onClick={() => setTime(clock(slots[0]))}
            >
              Primeiro livre · {clock(slots[0])}
            </button>
          )}
        </div>
        {!slots.length && (
          <small>
            Sem sugestões para este dia. Escolha outra data ou informe um
            horário abaixo.
          </small>
        )}
        <div className="agenda-slots">
          {slots.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={clock(n) === time}
              onClick={() => setTime(clock(n))}
            >
              {clock(n)}
            </button>
          ))}
        </div>
        <div className="pos-pair">
          <label>
            Horário · ajuste livre
            <input
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
          <label>
            Valor em R$
            <input
              type="number"
              min="0"
              step=".01"
              value={price}
              onChange={(e) => total(e.target.value)}
            />
          </label>
          <label>
            Situação
            <select
              name="status"
              defaultValue={repeat ? "Agendado" : item?.status}
            >
              {statuses.calendar.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Observações
            <input
              name="notes"
              maxLength={2000}
              defaultValue={repeat ? "" : item?.notes}
            />
          </label>
        </div>
        {conflict && (
          <p className="error">
            Horário ocupado ou com término no dia seguinte. Escolha outro
            horário.
          </p>
        )}
        <Footer
          action={item && !repeat ? "Salvar agendamento" : "Agendar"}
          disabled={conflict}
        />
      </form>
    </Dialog>
  );
}
