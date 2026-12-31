"use client";

import { CatalogActions } from "../settings/store-catalogs";
import { recordColumns } from "./record-columns";
import { CheckoutButton } from "../checkout/checkout-button";
import { useState } from "react";
import {
  Plus,
  Tags,
  Wallet,
  Grid2X2,
  Search,
  Download,
  Ellipsis,
  History,
  ArrowLeft,
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { lineTotal } from "@lizzo/domain/sales/pricing";
import { outstanding } from "@lizzo/domain/sales/balance";
import { formatMoney } from "@lizzo/domain/format/money";
import { label, hasFeature } from "@lizzo/domain/companies/modules";
import {
  actions,
  statuses,
  personKinds,
} from "@lizzo/contracts/records/options";
import { today } from "@lizzo/domain/format/dates";
import { total } from "@lizzo/domain/finance/summary";
import { useUI } from "../../shared/context/workspace";
import { EntryIcon, Badge, stateOf } from "../../shared/ui/entry";
import { NoData } from "../../shared/ui/fields";
import { download } from "../reports/download";



function caption(key: string) {
  return (
    (
      {
        sales: "Acompanhe vendas e recebimentos.",
        finance: "Controle contas a pagar, a receber e lançamentos realizados.",
        stock: "Gerencie produtos e níveis de estoque.",
        moves: "Consulte entradas, saídas e ajustes.",
        clients: "Consulte o cadastro e o histórico de clientes.",
        suppliers: "Organize os contatos de fornecimento.",
        staff: "Acompanhe sua equipe e o desempenho individual.",
        delivery: "Acompanhe cada pedido da separação à entrega.",
        kitchen: "Organize a fila de preparo.",
        calendar: "Organize os próximos atendimentos.",
      } as Record<string, string>
    )[key] || "Consulte e edite os registros da empresa."
  );
}

export function Records({ kind }: { kind: string }) {
  const { s, show, go } = useUI(),
    c = s.org.config;
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [p, setPage] = useState(0);
  const [only, setOnly] = useState(""),
    [start, from] = useState(""),
    [end, to] = useState("");
  const entries = s.entries.filter((e) => e.kind === kind),
    search = query.toLocaleLowerCase("pt-BR");
  const get = (id?: string) => s.entries.find((e) => e.id === id)?.name;
  const person = personKinds.includes(kind),
    stock = kind === "stock",
    moves = kind === "moves";
  const columns = recordColumns(kind, c, get);
  const statusesInData = [...new Set(entries.map(stateOf))];
  const rows = entries.filter(
    (e) =>
      (filter ? stateOf(e) === filter : e.status !== "Arquivado") &&
      (!only || e.direction === only) &&
      (!start || e.date >= start) &&
      (!end || e.date <= end) &&
      [
        e.name,
        e.notes,
        e.category,
        e.method,
        e.credit ? "Fiado" : "",
        e.seller,
        e.buyer,
        e.operator,
        e.documentNo,
        e.sku,
        e.gtin,
        e.brand,
        e.email,
        e.phone,
        get(e.customer),
        e.driver,
        e.address,
        e.lot,
        ...Object.values(e.custom || {}),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search),
  );
  if (kind === "calendar")
    rows.sort(
      (a, b) =>
        (a.date < today() ? 1 : 0) - (b.date < today() ? 1 : 0) ||
        (a.date + a.time).localeCompare(b.date + b.time),
    );
  if (kind === "kitchen" || kind === "delivery")
    rows.sort(
      (a, b) =>
        statuses[kind].indexOf(a.status) - statuses[kind].indexOf(b.status),
    );
  const qty = 12,
    at = Math.min(p, Math.max(0, Math.ceil(rows.length / qty) - 1));
  const list = rows.slice(at * qty, at * qty + qty);
  const add = () => show({ type: "form", kind });
  const finances = kind === "finance";
  const indicators: (string | number)[][] = stock
    ? [
        [
          "Produtos ativos",
          entries.filter((e) => e.status !== "Arquivado").length,
        ],
        [
          "Valor em estoque",
          formatMoney(
            entries
              .filter((e) => e.status !== "Arquivado")
              .reduce((v, e) => v + lineTotal(e.quantity ?? 0, e.cost ?? 0), 0),
          ),
        ],
        [
          "Abaixo do mínimo",
          entries.filter(
            (e) => e.status !== "Arquivado" && e.quantity! <= e.min!,
          ).length,
        ],
      ]
    : finances
      ? [
          [
            "Saldo em caixa",
            formatMoney(
              rows
                .filter((e) => e.status === "Pago")
                .reduce(
                  (v, e) =>
                    v + (e.direction === "Entrada" ? e.amount : -e.amount),
                  0,
                ),
            ),
          ],
          [
            "A receber",
            formatMoney(
              total(
                rows.filter(
                  (e) => e.status === "Pendente" && e.direction === "Entrada",
                ),
              ),
            ),
          ],
          [
            "A pagar",
            formatMoney(
              total(
                rows.filter(
                  (e) => e.status === "Pendente" && e.direction === "Saída",
                ),
              ),
            ),
          ],
        ]
      : kind === "sales"
        ? [
            ["Vendas", rows.filter((e) => e.status !== "Cancelado").length],
            [
              "Faturamento",
              formatMoney(total(rows.filter((e) => e.status !== "Cancelado"))),
            ],
            [
              "A receber",
              formatMoney(rows.reduce((sum, e) => sum + outstanding(e), 0)),
            ],
          ]
        : [];
  return (
    <>
      <div className="page-title">
        <div>
          {moves && (
            <button className="text-link" onClick={() => go("stock")}>
              <ArrowLeft />
              Estoque
            </button>
          )}
          <h1>{label(c, kind)}</h1>
          <p>
            {kind === "staff" && s.org.manager
              ? "Cadastre pessoas para vendas e comissões. Crie um acesso somente para quem vai entrar no sistema."
              : caption(kind)}
          </p>
        </div>
        <div className="toolbar record-actions flex wrap">
          {kind === "sales" && <CheckoutButton />}
          {(stock || kind === "sales") && (
            <CatalogActions area={stock ? "stock" : "sales"} />
          )}
          {kind === "sales" &&
            c.enabled.includes("clients") &&
            c.enabled.includes("finance") && (
              <button
                className="outline"
                onClick={() => show({ type: "credit" })}
              >
                <Wallet />
                Fiados
              </button>
            )}
          {stock && (
            <>
              {hasFeature(c, "labels") && (
                <button
                  className="outline"
                  onClick={() => show({ type: "labels" })}
                >
                  <Tags />
                  Etiquetas
                </button>
              )}
              <button className="outline" onClick={() => go("moves")}>
                <History />
                Histórico
              </button>
              {hasFeature(c, "receive") && (
                <button
                  className="outline"
                  onClick={() => show({ type: "receive" })}
                >
                  <Plus /> Dar entrada
                </button>
              )}
              {hasFeature(c, "move") && (
                <button
                  className="outline"
                  onClick={() => show({ type: "form", kind: "moves" })}
                >
                  <ArrowDownUp />
                  Movimentar
                </button>
              )}
            </>
          )}

          {(!s.operator ||
            s.operator.rights.includes(
              stock
                ? "stockEdit"
                : moves
                  ? "move"
                  : kind === "sales"
                    ? "sell"
                    : finances
                      ? "financeEdit"
                      : "records",
            )) &&
            (!moves || hasFeature(c, "move")) && (
              <button className="primary" onClick={add}>
                <Plus />
                {moves ? "Movimentar" : actions[kind] || "Novo registro"}
              </button>
            )}
        </div>
      </div>
      {kind === "staff" && s.org.manager && (
        <div className="tab-buttons">
          <button className="selected" aria-current="page">
            Pessoas
          </button>
          <button onClick={() => go("profiles")}>Perfis de acesso</button>
        </div>
      )}
      {kind === "staff" && s.org.manager && !s.seats && (
        <div className="card staff-panel flex between wrap">
          <p>
            Crie o acesso da primeira pessoa. Você também vai definir a senha de
            gestão do titular.
          </p>
          <button className="outline" onClick={() => show({ type: "seat" })}>
            Criar acesso
          </button>
        </div>
      )}
      {!!indicators.length && (
        <div className="metrics record-metrics">
          {indicators.map(([text, value]) => (
            <div className="card quick-total" key={text}>
              <small>{text}</small>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="card list-card record-list">
        <div className="filters flex wrap">
          <label className="search-field">
            <Search />
            <input
              aria-label="Pesquisar"
              placeholder="Pesquisar…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </label>
          {finances && (
            <select
              aria-label="Tipo"
              value={only}
              onChange={(e) => {
                setOnly(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Todos os tipos</option>
              <option>Entrada</option>
              <option>Saída</option>
            </select>
          )}
          {!moves && (
            <select
              aria-label="Filtrar situação"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Todos os status</option>
              {statusesInData.map((st) => (
                <option key={st}>{st}</option>
              ))}
            </select>
          )}
          {!stock && !person && (
            <div className="date-pair">
              <input
                aria-label="De"
                type="date"
                value={start}
                onChange={(e) => from(e.target.value)}
              />
              <span>até</span>
              <input
                type="date"
                aria-label="Até"
                value={end}
                onChange={(e) => to(e.target.value)}
              />
            </div>
          )}
          {hasFeature(c, "exports") && c.enabled.includes("reports") && (
            <button
              title="Exportar CSV"
              aria-label="Exportar CSV"
              className="icon outline"
              disabled={!rows.length}
              onClick={() => download(rows, kind)}
            >
              <Download />
            </button>
          )}
        </div>
        {rows.length ? (
          <div className="table-wrap">
            <table className="record-table">
              <thead>
                <tr>
                  <th>{stock ? "Produto" : person ? "Nome" : "Descrição"}</th>
                  {columns.map(({ label }, index) => (
                    <th key={index} scope="col">
                      {label}
                    </th>
                  ))}
                  {!moves && <th>Status</th>}
                  <th className={stock ? "stock-actions-heading" : undefined}>
                    {stock && "Ações"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((e) => (
                  <tr
                    key={e.id}
                    onClick={() => show({ type: "detail", item: e })}
                  >
                    <td>
                      <button className="record-title">
                        <EntryIcon e={e} />
                        <span>
                          {e.name}
                          {stock && (
                            <small>
                              {[e.sku, e.gtin].filter(Boolean).join(" · ")}
                            </small>
                          )}
                        </span>
                      </button>
                    </td>
                    {columns.map(({ label, className, render }, index) => (
                      <td key={index} className={className} data-field={label}>
                        {render(e)}
                      </td>
                    ))}
                    {!moves && (
                      <td className="record-status">
                        <Badge status={stateOf(e)} />
                      </td>
                    )}
                    <td
                      className={
                        stock || (kind === "staff" && s.org.manager)
                          ? "record-tools extended"
                          : "record-tools"
                      }
                    >
                      <div
                        className={
                          stock || kind === "staff"
                            ? "stock-actions"
                            : undefined
                        }
                      >
                        {kind === "staff" &&
                          s.org.manager &&
                          e.status !== "Arquivado" &&
                          (() => {
                            const profile = s.seats?.find(
                              (p) => p.employee === e.id,
                            );
                            return (
                              <button
                                className="outline stock-action"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  show({
                                    type: "seat",
                                    key: profile?.id,
                                    item: e,
                                  });
                                }}
                              >
                                {profile
                                  ? profile.active
                                    ? "Editar acesso"
                                    : "Acesso inativo"
                                  : "Criar acesso"}
                              </button>
                            );
                          })()}
                        {stock && e.status !== "Arquivado" && (
                          <>
                            {hasFeature(c, "variants") && !e.parentId && (
                              <button
                                className="outline stock-action"
                                title="Grade de variações"
                                aria-label={"Grade de " + e.name}
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  show({ type: "variants", item: e });
                                }}
                              >
                                <Grid2X2 /> <span>Grade</span>
                              </button>
                            )}
                            {hasFeature(c, "receive") && (
                              <button
                                className="outline stock-action stock-receive"
                                title="Dar entrada no estoque"
                                aria-label={"Dar entrada em " + e.name}
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  show({ type: "receive", item: e });
                                }}
                              >
                                <Plus /> <span>Entrada</span>
                              </button>
                            )}
                          </>
                        )}
                        <button
                          aria-label={"Detalhes de " + e.name}
                          title="Ver detalhes"
                          className="icon"
                        >
                          <Ellipsis />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <NoData
            text={
              entries.length
                ? "Revise os filtros para encontrar outros registros."
                : "Use o botão acima para cadastrar o primeiro registro."
            }
          />
        )}
        <footer className="list-footer flex between">
          <small>
            {rows.length ? at * qty + 1 : 0}–{at * qty + list.length} de{" "}
            {rows.length}
          </small>
          <div className="flex">
            <button
              disabled={!at}
              className="icon outline"
              aria-label="Anterior"
              onClick={() => setPage(at - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              className="icon outline"
              disabled={(at + 1) * qty >= rows.length}
              aria-label="Próxima"
              onClick={() => setPage(at + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </footer>
      </div>
    </>
  );
}
