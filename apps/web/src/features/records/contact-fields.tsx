import type { Entry } from "@lizzo/contracts/records/entry";
import { Field } from "../../shared/ui/fields";
export function ContactFields({
  item,
  commission,
}: {
  item?: Entry;
  commission: boolean;
}) {
  return (
    <>
      <Field label="Telefone" name="phone" initial={item?.phone} />
      <Field label="E-mail" name="email" type="email" initial={item?.email} />
      <Field label="Endereço" name="address" initial={item?.address} />
      {commission && (
        <Field
          label="Comissão (%)"
          name="rate"
          initial={item?.rate || 0}
          type="number"
          min={0}
          max={100}
          step=".01"
        />
      )}
    </>
  );
}
