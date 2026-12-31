"use client";

import { useState, useEffect, useRef } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { ExtraModule } from "@lizzo/contracts/companies/config";
import { uid } from "@lizzo/domain/records/identity";
import { Field } from "../../shared/ui/fields";

export function NewModule({
  close,
  add,
}: {
  close: () => void;
  add: (m: ExtraModule) => void;
}) {
  const [fields, set] = useState([
    { key: "f-" + uid(), label: "", type: "text" },
  ]);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="dialog stack">
        <h2>Criar módulo personalizado</h2>
        <p>
          Crie um cadastro com campos próprios. Descrição, data e observações já
          estão incluídas.
        </p>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const label = String(
              new FormData(e.currentTarget).get("name"),
            ).trim();
            if (!label) return;
            add({
              key: "mod-" + uid(),
              label,
              fields: fields as ExtraModule["fields"],
            });
          }}
        >
          <Field
            name="name"
            label="Nome do módulo"
            placeholder="Ex. Ordens de serviço"
            required
          />
          {fields.map((f, i) => (
            <div className="flex custom-field" key={f.key}>
              <input
                placeholder="Nome do campo"
                maxLength={80}
                value={f.label}
                required
                onChange={(e) =>
                  set(
                    fields.map((v, k) =>
                      i === k ? { ...v, label: e.target.value } : v,
                    ),
                  )
                }
              />
              <select
                value={f.type}
                onChange={(e) =>
                  set(
                    fields.map((v, k) =>
                      i === k ? { ...v, type: e.target.value } : v,
                    ),
                  )
                }
              >
                {Object.entries({
                  text: "Texto",
                  number: "Número",
                  money: "Valor",
                  date: "Data",
                  check: "Sim ou não",
                }).map(([v, n]) => (
                  <option value={v} key={v}>
                    {n}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="icon"
                aria-label="Excluir campo"
                onClick={() => set(fields.filter((_, k) => k !== i))}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="outline"
            disabled={fields.length >= 14}
            onClick={() =>
              set([...fields, { key: "f-" + uid(), label: "", type: "text" }])
            }
          >
            <Plus />
            Adicionar campo
          </button>
          <footer className="actions">
            <button type="button" onClick={close}>
              Cancelar
            </button>
            <button className="primary">Adicionar módulo</button>
          </footer>
        </form>
      </div>
    </dialog>
  );
}
