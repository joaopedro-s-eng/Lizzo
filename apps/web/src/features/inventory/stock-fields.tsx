import type { ReactNode } from "react";
import type { Entry } from "@lizzo/contracts/records/entry";
import { Field, Select, Upload } from "../../shared/ui/fields";
import { useUI } from "../../shared/context/workspace";
import { StockUnitField } from "./unit-settings";

type Props = {
  item?: Entry;
  value: ReactNode;
  category: ReactNode;
  photo: string;
  setPhoto: (value: string) => void;
  choices: (kind: string) => [string, string][];
};
export function StockFields({
  item,
  category,
  value,
  photo,
  setPhoto,
  choices,
}: Props) {
  const { s } = useUI();
  const can = (kind: string) => s.org.config.enabled.includes(kind);
  return (
    <>
      {category}
      <Field label="Código (SKU)" name="sku" initial={item?.sku} />
      {value}
      <Field
        label="Custo unitário (R$)"
        type="number"
        step=".01"
        min={0}
        initial={(item?.cost || 0) / 100}
        name="cost"
      />
      {!item && (
        <Field
          label="Quantidade inicial"
          type="number"
          name="quantity"
          min={0}
          initial={0}
          step=".001"
        />
      )}
      <Field
        label="Estoque mínimo"
        type="number"
        name="min"
        min={0}
        step=".001"
        initial={item?.min || 0}
      />
      <StockUnitField item={item} />
      {can("suppliers") && (
        <Select
          name="supplier"
          label="Fornecedor"
          options={choices("suppliers")}
          initial={item?.supplier}
          blank="Nenhum"
        />
      )}
      {can("expiry") && (
        <>
          <Field name="lot" label="Lote" initial={item?.lot} />
          <Field
            type="date"
            name="expiry"
            label="Validade"
            initial={item?.expiry}
          />
        </>
      )}
      <Upload image={photo} setImage={setPhoto} description="Foto do produto" />
    </>
  );
}
export function MovementFields({
  item,
  choices,
}: Pick<Props, "item" | "choices">) {
  return (
    <>
      <Select
        name="product"
        label="Produto"
        options={choices("stock")}
        initial={item?.id}
        full
      />
      <Select label="Tipo" name="direction" options={["Entrada", "Saída"]} />
      <Field
        label="Quantidade"
        name="quantity"
        type="number"
        min=".001"
        step=".001"
        required
      />
    </>
  );
}
