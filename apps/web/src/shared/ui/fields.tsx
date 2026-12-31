"use client";

import { useState } from "react";
import { Box, LoaderCircle, ImagePlus } from "lucide-react";
import { photoPath } from "../media/photo-path";
import { useUI } from "../context/workspace";
import { parse } from "../http/client";

export function Field({
  label,
  name,
  initial,
  type = "text",
  required = false,
  full = false,
  placeholder = "",
  min,
  max,
  step,
}: {
  label: string;
  name: string;
  initial?: string | number;
  type?: string;
  required?: boolean;
  full?: boolean;
  placeholder?: string;
  min?: number | string;
  max?: number | string;
  step?: number | string;
}) {
  return (
    <label className={full ? "span" : ""}>
      {label}
      <input
        name={name}
        defaultValue={initial}
        type={type}
        required={required}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        maxLength={260}
      />
    </label>
  );
}

export function Select({
  name,
  label,
  options,
  initial,
  blank,
  full,
}: {
  name: string;
  label: string;
  options: (string | [string, string])[];
  initial?: string;
  blank?: string;
  full?: boolean;
}) {
  return (
    <label className={full ? "span" : ""}>
      {label}
      <select name={name} defaultValue={initial}>
        {blank && <option value="">{blank}</option>}
        {options.map((o) => {
          const [value, text] = typeof o === "string" ? [o, o] : o;
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
      </select>
    </label>
  );
}

export function Upload({
  image,
  setImage,
  description,
}: {
  image: string;
  setImage: (v: string) => void;
  description: string;
}) {
  const { s } = useUI(),
    [loading, set] = useState(false),
    [error, err] = useState("");
  return (
    <div className="flex wrap span">
      {image && (
        <img
          src={photoPath(s.org.id, image)}
          className="upload-image"
          alt={description}
        />
      )}
      <label className="outline upload">
        {loading ? <LoaderCircle className="spin" /> : <ImagePlus />}
        {description}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={loading}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            err("");
            set(true);
            try {
              if (file.size > 4000000)
                throw Error("Selecione uma imagem de até 4 MB.");
              const data = await parse<{ image: string }>(
                await fetch("/api?id=" + s.org.id, {
                  method: "POST",
                  headers: { "x-nexo": "1", "Content-Type": file.type },
                  body: file,
                }),
              );
              setImage(data.image);
            } catch (e) {
              err((e as Error).message);
            } finally {
              set(false);
            }
          }}
        />
      </label>
      {image && (
        <button type="button" className="quiet" onClick={() => setImage("")}>
          Remover
        </button>
      )}
      {error && <small className="error">{error}</small>}
    </div>
  );
}

export function NoData({
  title = "Nenhum registro encontrado",
  text,
}: {
  title?: string;
  text?: string;
}) {
  return (
    <div className="no-data">
      <Box />
      <b>{title}</b>
      {text && <p>{text}</p>}
    </div>
  );
}

export function Toggle({
  checked,
  change,
  description,
}: {
  checked: boolean;
  change: (next: boolean) => void;
  description: string;
}) {
  return (
    <button
      type="button"
      aria-label={description}
      role="switch"
      aria-checked={checked}
      className={"toggle " + (checked ? "on" : "")}
      onClick={() => change(!checked)}
    >
      <i />
    </button>
  );
}
