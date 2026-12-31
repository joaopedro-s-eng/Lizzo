import JsBarcode from "jsbarcode";
import type { Entry } from "@lizzo/contracts/records/entry";
import { labelCode, measurePrice, sheet } from "@lizzo/domain/inventory/labels";
import { savedLabel, type LabelModel } from "@lizzo/contracts/inventory/labels";

export type Order = {
  product: Entry;
  copies: number;
  content: number;
  unit: string;
};

export async function decodeImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
export function jpeg(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  const ratio = Math.min(1, 2000 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * ratio));
  canvas.height = Math.max(1, Math.round(image.height * ratio));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.94);
}
async function pdfArt(file: File) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/lizzo-pdf.worker.min.mjs";
  const task = pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    maxImageSize: 16000000,
    isOffscreenCanvasSupported: false,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages !== 1)
      throw Error("Importe um PDF de uma página com uma única etiqueta.");
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: 2000 / Math.max(base.width, base.height),
    });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport }).promise;
    return {
      image: await decodeImage(canvas.toDataURL("image/jpeg", 0.94)),
      width: Math.round((base.width * 25.4) / 72),
      height: Math.round((base.height * 25.4) / 72),
    };
  } finally {
    await task.destroy();
  }
}
export async function readLabel(file: File, model: LabelModel) {
  const json = /\.json$/i.test(file.name);
  if (file.size > (json ? 5500000 : 4000000))
    throw Error("Use uma arte de até 4 MB ou um modelo exportado pelo Lizzo.");
  if (json) {
    const data = savedLabel.safeParse(JSON.parse(await file.text()));
    if (!data.success)
      throw Error(
        "O arquivo precisa ser um modelo de etiqueta válido do Lizzo.",
      );
    return {
      model: data.data.model,
      image: data.data.image
        ? await decodeImage(jpeg(await decodeImage(data.data.image)))
        : undefined,
    };
  }
  const next = { ...model, background: undefined };
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    const { image, width, height } = await pdfArt(file);
    if (width >= 30 && width <= 190 && height >= 20 && height <= 140) {
      next.width = width;
      next.height = height;
    } else
      throw Error(
        "Recorte o PDF para uma etiqueta entre 30 × 20 e 190 × 140 mm.",
      );
    return { model: next, image };
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error(
      "Escolha uma imagem PNG, JPEG, WebP, um PDF ou um modelo Lizzo.",
    );
  const url = URL.createObjectURL(file);
  try {
    return {
      model: next,
      image: await decodeImage(jpeg(await decodeImage(url))),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function draw(
  canvas: HTMLCanvasElement,
  model: LabelModel,
  order: Order,
  store: string,
  stock: Entry[],
  background?: HTMLImageElement,
) {
  const item = order.product;
  canvas.width = model.width * 12;
  canvas.height = model.height * 12;
  const ctx = canvas.getContext("2d")!;
  const { width, height } = canvas;
  ctx.fillStyle = model.paper;
  ctx.fillRect(0, 0, width, height);
  if (background) ctx.drawImage(background, 0, 0, width, height);
  const strings = {
    name: item.name.toLocaleUpperCase("pt-BR"),
    store,
    note: model.note,
    unit: measurePrice(item.amount, order.content, order.unit),
    sku: item.sku ? "REF. " + item.sku : "",
    price: (item.amount / 100).toFixed(2).replace(".", ","),
  };
  const text = (
    value: string,
    x: number,
    y: number,
    w: number,
    h: number,
    bold = false,
  ) => {
    ctx.font =
      (bold ? "bold " : "") + Math.round(h * 0.95) + "px " + model.font;
    ctx.textBaseline = "middle";
    ctx.fillStyle = model.ink;
    ctx.fillText(value, x, y + h * 0.53, w);
  };
  for (const field of model.fields) {
    if (!field.visible) continue;
    const x = (width * field.x) / 100,
      y = (height * field.y) / 100,
      w = (width * field.w) / 100,
      h = (height * field.h) / 100;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (field.mask) {
      ctx.fillStyle = model.paper;
      ctx.fillRect(x, y, w, h);
    }
    if (field.key === "barcode") {
      const code = labelCode(item, stock);
      if (code) {
        const bars = document.createElement("canvas");
        JsBarcode(bars, code.value, {
          format: code.format,
          width: 3,
          height: 90,
          margin: 36,
          marginTop: 5,
          marginBottom: 5,
          displayValue: false,
        });
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(bars, x, y, w, h * 0.73);
        ctx.textAlign = "center";
        text(code.value, x + w / 2, y + h * 0.73, w, h * 0.27);
      }
    } else if (field.key === "price") {
      text("R$", x, y + h * 0.6, w * 0.16, Math.min(h * 0.32, w * 0.13), true);
      ctx.textAlign = "right";
      text(strings.price, x + w, y, w * 0.81, h, true);
    } else {
      const name = field.key === "name";
      if (name) ctx.textAlign = "right";
      text(
        strings[field.key],
        name ? x + w : x,
        y,
        w,
        h,
        name || field.key === "note",
      );
    }
    ctx.restore();
  }
}
export async function printBatch(
  popup: Window,
  model: LabelModel,
  orders: Order[],
  store: string,
  stock: Entry[],
  a4: boolean,
  background?: HTMLImageElement,
) {
  popup.opener = null;
  const doc = popup.document,
    layout = sheet(model, a4);
  doc.title = "Etiquetas · Lizzo";
  const style = doc.createElement("style");
  style.textContent = `@page{size:${layout.width}mm ${layout.height}mm;margin:0}
 *{box-sizing:border-box}body{margin:0;background:#fff}section{background:#fff;display:grid;grid-template-columns:repeat(${layout.cols},${model.width}mm);grid-auto-rows:${model.height}mm;gap:${layout.gap}mm;padding:${layout.margin}mm;width:${layout.width}mm;break-after:page}section:last-child{break-after:auto}img{display:block;width:${model.width}mm;height:${model.height}mm}
 @media screen{body{background:#eee}section{margin:6mm auto;min-height:${layout.height}mm}}`;
  doc.head.appendChild(style);
  const canvas = doc.createElement("canvas");
  let count = 0,
    page = doc.createElement("section");
  const ready: Promise<void>[] = [];
  for (const order of orders) {
    draw(canvas, model, order, store, stock, background);
    const data = canvas.toDataURL("image/png");
    for (let i = 0; i < order.copies; i++) {
      if (count++ % layout.capacity === 0) {
        page = doc.createElement("section");
        doc.body.appendChild(page);
      }
      const img = doc.createElement("img");
      img.alt = order.product.name;
      img.src = data;
      page.appendChild(img);
      ready.push(img.decode());
    }
  }
  await Promise.all(ready);
  popup.focus();
  popup.print();
}
