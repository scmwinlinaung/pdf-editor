// Flatten a notebook → PDF. Self-contained burn (fractions → points, Y-flip,
// per-point widths) following the annotate.ts conventions without importing
// from it — notes owns its export path. Runs in browser AND Node (smoke).

import { LineCapStyle, PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import type { NotePage, NoteShapeItem, NoteStroke, NoteTextItem, PaperKind } from '../core/model';
import { PAPER_ASPECTS } from '../core/model';

const BASE_W = 595.28; // A4 width in pt; blank pages scale by aspect

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return { r: 0.12, g: 0.16, b: 0.22 };
  const n = parseInt(m[1], 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

/** Greedy word-wrap to fit maxWidth pt (mirror of the annotate helper). */
export function wrapLines(
  text: string,
  widthOf: (s: string) => number,
  maxWidth: number,
): string[] {
  const out: string[] = [];
  for (const raw of text.split('\n')) {
    let line = '';
    for (const word of raw.split(' ')) {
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

function burnStroke(page: import('@cantoo/pdf-lib').PDFPage, stroke: NoteStroke, pageW: number, pageH: number): void {
  const { r, g, b } = hexToRgb(stroke.color);
  const color = rgb(r, g, b);
  const opacity = stroke.kind === 'highlighter' ? 0.4 : 1;
  const pts = stroke.points;
  if (pts.length === 0) return;
  const Y = (y: number) => pageH - y * pageH;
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
      lineCap: LineCapStyle.Round,
    });
  }
}

function burnShape(page: import('@cantoo/pdf-lib').PDFPage, shape: NoteShapeItem, pageW: number, pageH: number): void {
  const { r, g, b } = hexToRgb(shape.color);
  const color = rgb(r, g, b);
  const bw = Math.max(0.5, shape.widthFrac * pageW);
  const Y = (y: number) => pageH - y * pageH;
  if (shape.kind === 'line') {
    page.drawLine({ start: { x: shape.x0 * pageW, y: Y(shape.y0) }, end: { x: shape.x1 * pageW, y: Y(shape.y1) }, thickness: bw, color });
    return;
  }
  if (shape.kind === 'rect') {
    const w = Math.abs(shape.x1 - shape.x0) * pageW;
    const h = Math.abs(shape.y1 - shape.y0) * pageH;
    page.drawRectangle({
      x: Math.min(shape.x0, shape.x1) * pageW,
      y: Y(Math.max(shape.y0, shape.y1)),
      width: w,
      height: h,
      borderColor: color,
      borderWidth: bw,
      ...(shape.fill ? { color: rgb(hexToRgb(shape.fill).r, hexToRgb(shape.fill).g, hexToRgb(shape.fill).b) } : {}),
    });
    return;
  }
  page.drawEllipse({
    x: ((shape.x0 + shape.x1) / 2) * pageW,
    y: Y((shape.y0 + shape.y1) / 2),
    xScale: (Math.abs(shape.x1 - shape.x0) / 2) * pageW,
    yScale: (Math.abs(shape.y1 - shape.y0) / 2) * pageH,
    borderColor: color,
    borderWidth: bw,
    ...(shape.fill ? { color: rgb(hexToRgb(shape.fill).r, hexToRgb(shape.fill).g, hexToRgb(shape.fill).b) } : {}),
  });
}

function burnText(
  page: import('@cantoo/pdf-lib').PDFPage,
  item: NoteTextItem,
  font: import('@cantoo/pdf-lib').PDFFont,
  pageW: number,
  pageH: number,
): void {
  const { r, g, b } = hexToRgb(item.color);
  const size = Math.max(4, item.fontSizeFrac * pageW);
  const maxWidth = (item.wFrac ?? 0.6) * pageW;
  const lines = wrapLines(item.text, (s) => font.widthOfTextAtSize(s, size), maxWidth);
  const x = item.x * pageW;
  let y = pageH - item.y * pageH - size; // first line baseline
  for (const line of lines) {
    if (line) page.drawText(line, { x, y, size, font, color: rgb(r, g, b) });
    y -= size * 1.3;
  }
}

export interface ExportInput {
  paper: PaperKind;
  /** ruled writing lines on plain pages (matches the on-screen paper) */
  ruled?: boolean;
  pages: NotePage[];
  /** underlay PDF bytes loader (browser: IndexedDB asset; Node: fixtures) */
  loadUnderlayBytes?(assetId: string): Promise<Uint8Array | null>;
}

/** Flatten all pages (ink + shapes + text) onto blank or PDF-underlay pages. */
export async function exportNotebookToPdf(input: ExportInput): Promise<Blob> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const srcCache = new Map<string, Awaited<ReturnType<typeof PDFDocument.load>>>();

  for (const np of input.pages) {
    let page;
    if (np.underlay && input.loadUnderlayBytes) {
      let src = srcCache.get(np.underlay.assetId);
      if (!src) {
        const bytes = await input.loadUnderlayBytes(np.underlay.assetId);
        if (bytes) {
          src = await PDFDocument.load(bytes);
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
      // same spacing fraction as drawRuledLines on the live canvas (~9mm on A4)
      const spacing = pageW * 0.043;
      const lineColor = rgb(0.867, 0.89, 0.925); // #dde3ec
      for (let y = pageH - spacing; y > 0; y -= spacing) {
        page.drawLine({
          start: { x: 0, y },
          end: { x: pageW, y },
          thickness: 0.5,
          color: lineColor,
        });
      }
    }
    for (const s of np.strokes) burnStroke(page, s, pageW, pageH);
    for (const sh of np.shapes) burnShape(page, sh, pageW, pageH);
    for (const t of np.texts) burnText(page, t, font, pageW, pageH);
  }
  const bytes = await doc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
