import type { Entry } from "@lizzo/contracts/records/entry";
import { statuses } from "@lizzo/contracts/records/options";
import { Field, Select } from "../../shared/ui/fields";
import type { ReactNode } from "react";

type Props = {
  kind: string;
  item?: Entry;
  employee: ReactNode;
  value: ReactNode;
};
export function ServiceFields({ kind, item, employee, value }: Props) {
  return (
    <>
      <Select
        name="status"
        label="Situação"
        options={statuses[kind]}
        initial={item?.status}
      />
      {kind === "calendar" && (
        <>
          {employee}
          <Field
            label="Horário"
            name="time"
            type="time"
            initial={item?.time}
            required
          />
          <Field
            label="Duração em minutos"
            name="duration"
            min={1}
            type="number"
            initial={item?.duration || 30}
            required
          />
          {value}
        </>
      )}
      {kind === "delivery" && (
        <>
          <Field label="Responsável" name="driver" initial={item?.driver} />
          <Field
            label="Destino"
            name="address"
            initial={item?.address}
            full
            required
          />
        </>
      )}
    </>
  );
}
