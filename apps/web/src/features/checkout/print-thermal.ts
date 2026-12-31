export function printThermal(text: string) {
  if (!text) return false;
  const page = window.open("", "_blank", "width=420,height=700");
  if (!page) return false;
  page.opener = null;
  page.document.title = "Lizzo · Impressão";
  const style = page.document.createElement("style");
  style.textContent =
    "@page {margin:3mm}body{margin:0;color:#000;background:white}pre{font: 10.5px/1.4 monospace;white-space:pre-wrap;overflow-wrap:anywhere;width:42ch;max-width:100%;margin:0 auto} @media screen{pre{padding:16px 0;font-size:13px}}";
  page.document.head.appendChild(style);
  const paper = page.document.createElement("pre");
  paper.textContent = text;
  page.document.body.appendChild(paper);
  page.onafterprint = () => page.close();
  page.print();
  return true;
}
