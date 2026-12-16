import "./chunk-QYQQ5J6E.js";
import "./chunk-377UU3XM.js";
import {
  PAPER_ASPECTS,
  createNotebook,
  createPage
} from "./chunk-XE2K2QRU.js";

// src/pdf/exportPdf.ts
import { LineCapStyle, PDFDocument, StandardFonts, rgb } from "@cantoo/pdf-lib";
var BASE_W = 595.28;
function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return { r: 0.12, g: 0.16, b: 0.22 };
  const n = parseInt(m[1], 16);
  return { r: (n >> 16 & 255) / 255, g: (n >> 8 & 255) / 255, b: (n & 255) / 255 };
}
function wrapLines(text, widthOf, maxWidth) {
  const out = [];
  for (const raw of text.split("\n")) {
    let line = "";
    for (const word of raw.split(" ")) {
      const test = line ? `${line} ${word}` : word;
      if (widthOf(test) <= maxWidth || !line) line = test;
      else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}
function burnStroke(page, stroke, pageW, pageH) {
  const { r, g, b } = hexToRgb(stroke.color);
  const color = rgb(r, g, b);
  const opacity = stroke.kind === "highlighter" ? 0.4 : 1;
  const pts = stroke.points;
  if (pts.length === 0) return;
  const Y = (y) => pageH - y * pageH;
  if (pts.length === 1) {
    const w = (stroke.widths?.[0] ?? stroke.widthFrac) * pageW;
    page.drawCircle({ x: pts[0].x * pageW, y: Y(pts[0].y), size: w / 2, color, opacity });
    return;
  }
  for (let i = 1; i < pts.length; i++) {
    page.drawLine({
      start: { x: pts[i - 1].x * pageW, y: Y(pts[i - 1].y) },
      end: { x: pts[i].x * pageW, y: Y(pts[i].y) },
      thickness: Math.max(0.5, (stroke.widths?.[i] ?? stroke.widthFrac) * pageW),
      color,
      opacity,
      lineCap: LineCapStyle.Round
    });
  }
}
function burnShape(page, shape, pageW, pageH) {
  const { r, g, b } = hexToRgb(shape.color);
  const color = rgb(r, g, b);
  const bw = Math.max(0.5, shape.widthFrac * pageW);
  const Y = (y) => pageH - y * pageH;
  if (shape.kind === "line") {
    page.drawLine({ start: { x: shape.x0 * pageW, y: Y(shape.y0) }, end: { x: shape.x1 * pageW, y: Y(shape.y1) }, thickness: bw, color });
    return;
  }
  if (shape.kind === "rect") {
    const w = Math.abs(shape.x1 - shape.x0) * pageW;
    const h = Math.abs(shape.y1 - shape.y0) * pageH;
    page.drawRectangle({
      x: Math.min(shape.x0, shape.x1) * pageW,
      y: Y(Math.max(shape.y0, shape.y1)),
      width: w,
      height: h,
      borderColor: color,
      borderWidth: bw,
      ...shape.fill ? { color: rgb(hexToRgb(shape.fill).r, hexToRgb(shape.fill).g, hexToRgb(shape.fill).b) } : {}
    });
    return;
  }
  page.drawEllipse({
    x: (shape.x0 + shape.x1) / 2 * pageW,
    y: Y((shape.y0 + shape.y1) / 2),
    xScale: Math.abs(shape.x1 - shape.x0) / 2 * pageW,
    yScale: Math.abs(shape.y1 - shape.y0) / 2 * pageH,
    borderColor: color,
    borderWidth: bw,
    ...shape.fill ? { color: rgb(hexToRgb(shape.fill).r, hexToRgb(shape.fill).g, hexToRgb(shape.fill).b) } : {}
  });
}
function burnText(page, item, font, pageW, pageH) {
  const { r, g, b } = hexToRgb(item.color);
  const size = Math.max(4, item.fontSizeFrac * pageW);
  const maxWidth = (item.wFrac ?? 0.6) * pageW;
  const lines = wrapLines(item.text, (s) => font.widthOfTextAtSize(s, size), maxWidth);
  const x = item.x * pageW;
  let y = pageH - item.y * pageH - size;
  for (const line of lines) {
    if (line) page.drawText(line, { x, y, size, font, color: rgb(r, g, b) });
    y -= size * 1.3;
  }
}
async function exportNotebookToPdf(input) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const srcCache = /* @__PURE__ */ new Map();
  for (const np of input.pages) {
    let page;
    if (np.underlay && input.loadUnderlayBytes) {
      let src = srcCache.get(np.underlay.assetId);
      if (!src) {
        const bytes2 = await input.loadUnderlayBytes(np.underlay.assetId);
        if (bytes2) {
          src = await PDFDocument.load(bytes2);
          srcCache.set(np.underlay.assetId, src);
        }
      }
      if (src) {
        const indices = src.getPageIndices();
        const idx = Math.min(np.underlay.pageIndex, indices.length - 1);
        const [copied] = await doc.copyPages(src, [idx]);
        page = doc.addPage(copied);
      }
    }
    if (!page) {
      const w = BASE_W;
      const h = w * (np.aspect > 0 ? np.aspect : PAPER_ASPECTS[input.paper]);
      page = doc.addPage([w, h]);
    }
    const { width: pageW, height: pageH } = page.getSize();
    if (input.ruled && !np.underlay) {
      const spacing = pageW * 0.043;
      const lineColor = rgb(0.867, 0.89, 0.925);
      for (let y = pageH - spacing; y > 0; y -= spacing) {
        page.drawLine({
          start: { x: 0, y },
          end: { x: pageW, y },
          thickness: 0.5,
          color: lineColor
        });
      }
    }
    for (const s of np.strokes) burnStroke(page, s, pageW, pageH);
    for (const sh of np.shapes) burnShape(page, sh, pageW, pageH);
    for (const t of np.texts) burnText(page, t, font, pageW, pageH);
  }
  const bytes = await doc.save();
  return new Blob([bytes.buffer], { type: "application/pdf" });
}

// src/pdf/importPdf.ts
function aspectsFromViewportSizes(sizes) {
  return sizes.map(({ width, height }) => width > 0 ? height / width : 1.4142);
}
async function importPdfAsNotebook(bytes, fileName, mime, deps) {
  const { store, loadDocument } = deps;
  const doc = await loadDocument(bytes.slice(0));
  try {
    const sizes = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      sizes.push({ width: base.width, height: base.height });
      page.cleanup?.();
    }
    const aspects = aspectsFromViewportSizes(sizes);
    const baseName = fileName.replace(/\.pdf$/i, "") || "Imported PDF";
    const nb = createNotebook(baseName, "a4");
    const assetId = `pdf-${nb.id}`;
    const pages = aspects.map((aspect, i) => {
      const page = createPage(nb.id, i, aspect);
      page.underlay = { assetId, pageIndex: i };
      return page;
    });
    nb.pageCount = pages.length;
    await store.putNotebook(nb);
    await store.putAsset({
      id: assetId,
      notebookId: nb.id,
      kind: "pdf",
      mime: mime || "application/pdf",
      blob: new Blob([bytes.buffer], { type: "application/pdf" }),
      createdAt: Date.now()
    });
    await store.putPages(pages);
    return nb.id;
  } finally {
    await doc.destroy?.();
  }
}
export {
  aspectsFromViewportSizes,
  exportNotebookToPdf,
  importPdfAsNotebook,
  wrapLines
};
//# sourceMappingURL=pdf.js.map