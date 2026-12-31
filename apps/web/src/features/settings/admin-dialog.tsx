"use client";

import { useState } from "react";
import { ClipboardCopy } from "lucide-react";
import { standard } from "@lizzo/domain/companies/modules";
import { presets } from "@lizzo/contracts/companies/modules";
import { Dialog, Footer } from "../../shared/ui/dialog";
import { Field } from "../../shared/ui/fields";
import { useUI, type DialogState } from "../../shared/context/workspace";
import { ModuleList } from "../platform/internal-models";

export function AdminDialog({ m }: { m: DialogState }) {
  const { s, save, busy, show } = useUI();
  const copy = s.companies.find((o) => o.id === m.key)?.config;
  const member = s.members.find((a) => a.id === m.key);
  const [sector, setSector] = useState(copy?.sector || "Supermercado"),
    [template, setTemplate] = useState(copy ? "Cópia" : "Supermercado");
  const [allowed, setAllowed] = useState(
    member?.allowed.filter((k) => s.org.config.enabled.includes(k)) || [],
  );
  const [link, setLink] = useState(""),
    [copied, setCopied] = useState(false);
  const founders = s.support?.founders ?? [];
  const [founderSlot, chooseFounder] = useState<number | undefined>(
    founders.length === 1 ? founders[0].slot : undefined,
  );
  if (
    (m.type === "support-grant" || m.type === "support-revoke") &&
    s.org.manager
  ) {
    const grant = m.type === "support-grant";
    return (
      <Dialog
        title={
          grant
            ? "Autorizar o fundador por 24 horas?"
            : "Encerrar o suporte agora?"
        }
      >
        <p>
          Empresa selecionada · <strong>{s.org.config.name}</strong>
        </p>
        {grant ? (
          <>
            <label>
              Quem poderá acessar a empresa?
              <select
                value={founderSlot ?? ""}
                disabled={busy}
                onChange={(event) =>
                  chooseFounder(Number(event.target.value) || undefined)
                }
              >
                <option value="">Selecione um fundador</option>
                {founders.map((f) => (
                  <option key={f.slot} value={f.slot}>
                    {f.name} · Fundador {f.slot}
                  </option>
                ))}
              </select>
            </label>
            <p>
              Somente o fundador escolhido poderá visualizar os módulos ativos e
              fazer as alterações permitidas em Configurações → Limites do
              suporte. Só você gerencia os acessos da loja. Os dados visíveis
              podem ser copiados.
            </p>
            <p>
              Esta autorização substitui os convites e o acesso anterior do
              fundador nesta empresa. Você pode revogá-la antes das 24 horas.
            </p>
          </>
        ) : (
          <p>
            O fundador perderá o acesso a esta empresa. As alterações já salvas
            permanecerão.
          </p>
        )}
        <footer className="actions">
          <button
            className="outline"
            disabled={busy}
            onClick={() => show(null)}
          >
            Cancelar
          </button>
          <button
            className="primary"
            disabled={
              busy || (grant && !founders.some((f) => f.slot === founderSlot))
            }
            onClick={() =>
              save(
                m.type,
                { confirm: true, founderSlot: grant ? founderSlot : undefined },
                grant
                  ? "Suporte autorizado por 24 horas."
                  : "Suporte encerrado.",
              ).catch(() => {})
            }
          >
            {grant ? "Autorizar por 24 horas" : "Confirmar encerramento"}
          </button>
        </footer>
      </Dialog>
    );
  }
  if (m.type === "create")
    return (
      <Dialog title={copy ? "Duplicar modelo" : "Novo modelo"}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const config = copy ? { ...copy } : { ...standard(template) };
            config.name = String(f.get("name"));
            config.sector = sector;
            config.brand = String(f.get("brand"));
            config.logo = "";
            delete config.pixAccount;
            delete config.receiptInfo;
            save("create", { config }, "Modelo criado sem registros.").catch(
              () => {},
            );
          }}
        >
          <Field
            label="Nome da empresa"
            name="name"
            required
            placeholder="Ex. Loja de teste"
          />
          {!copy && (
            <label>
              Modelo inicial
              <select
                value={template}
                onChange={(e) => {
                  setTemplate(e.target.value);
                  setSector(
                    e.target.value === "Personalizado" ? "" : e.target.value,
                  );
                }}
              >
                {Object.keys(presets).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Categoria de negócio
            <input
              value={sector}
              required
              onChange={(e) => setSector(e.target.value)}
            />
          </label>
          <Field
            label="Marca do sistema"
            name="brand"
            initial={copy?.brand || "Lizzo"}
            required
          />
          <p>
            {copy
              ? "A cópia inclui os módulos, nomes e cores. Cadastros, histórico, acessos e logotipo começam em branco."
              : "Depois de criar, você pode ativar ou retirar qualquer módulo em Configurações."}
          </p>
          <Footer action="Criar modelo" />
        </form>
      </Dialog>
    );
  if (m.type === "revoke")
    return (
      <Dialog title="Remover acesso">
        <p>
          Remover o acesso de {member?.label} a {s.org.config.name}?
        </p>
        <button
          disabled={busy}
          className="primary"
          onClick={() =>
            save("revoke", { member: m.key }, "Acesso removido.").catch(
              () => {},
            )
          }
        >
          Remover acesso
        </button>
      </Dialog>
    );
  return (
    <Dialog
      title={member ? "Permissões de " + member.label : "Convidar pessoa"}
    >
      {link ? (
        <>
          <p>
            Compartilhe o link privado com a pessoa escolhida. O convite vale
            por 24 horas, é exclusivo do e-mail informado e exige acesso à
            instalação.
          </p>
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            <ClipboardCopy />
            {copied ? "Copiado" : "Copiar convite"}
          </button>
        </>
      ) : (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const name = form.get("name");
            try {
              const res = await save(
                m.type,
                { member: m.key, name, email: form.get("email"), allowed },
                member ? "Permissões atualizadas." : "",
                !!member,
              );
              if (res.invite)
                setLink(location.origin + "/entrar#convite=" + res.invite);
            } catch {}
          }}
        >
          {!member && (
            <>
              <Field name="name" label="Nome da pessoa" required />
              <Field
                name="email"
                label="E-mail de acesso"
                type="email"
                required
              />
            </>
          )}
          <p>Módulos que esta pessoa pode consultar e operar</p>
          <ModuleList
            value={allowed}
            config={s.org.config}
            onChange={setAllowed}
          />
          <Footer
            action={member ? "Salvar permissões" : "Gerar convite"}
            disabled={!member && !allowed.length}
          />
        </form>
      )}
    </Dialog>
  );
}
