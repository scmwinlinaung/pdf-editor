// Shared model + burn logic for the Sign and Edit editors.
// Items are positioned in fractions of the page (0..1, top-left origin) so
// they survive window resizes; burning maps fractions to PDF points.

import { getPdfLib, loadPdf } from '../core/pdfLib';
import { getFontFor, type StandardFamily } from '../core/fonts';
import { fileToUint8Array } from '../core/files';
import type { OutputFile, ToolContext } from '../types';

export interface EditorTextItem {
  id: string;
  type: 'text';
  pageIndex: number;
  /** top-left anchor, fraction of page width/height (0..1) */
  xFrac: number;
  yFrac: number;
  text: string;
  /** font size as a fraction of page width */
  fontSizeFrac: number;
  color: string; // hex
  /** original font's generic family — set when the item edits existing text
   * so the burned font matches the original (Times/Courier); absent = new
   * text box, Helvetica */
  fontFamily?: StandardFamily;
  /** original weight/slant — picks the matching standard-font variant */
  bold?: boolean;
  italic?: boolean;
  /** weight 900 ("Black"/"Heavy") — burns Noto Sans Black; supersedes `bold` */
  black?: boolean;
  /** optional opaque backdrop (e.g. #ffffff to white-out text underneath) */
  backgroundColor?: string;
  /** optional fixed box width (fraction of page width) — text wraps inside */
  wFrac?: number;
}

/** Greedy word-wrap to fit `maxWidth` pt. */
export function wrapText(text: string, font: { widthOfTextAtSize: (s: string, size: number) => number }, size: number, maxWidth: number): string[] {
  const out: string[] = [];
  for (const raw of text.split('\n')) {
    let line = '';
    for (const word of raw.split(' ')) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) <= maxWidth || !line) {
        line = test;
      } else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

export interface EditorImageItem {
  id: string;
  type: 'image';
  pageIndex: number;
  xFrac: number;
  yFrac: number;
  /** width as a fraction of page width */
  wFrac: number;
  /** explicit box height as a fraction of page height — set when the user
   * stretches the image away from its natural aspect ratio; when absent the
   * height derives from `aspect` */
  hFrac?: number;
  /** natural aspect ratio h/w of the source image */
  aspect: number;
  src: string; // data URL (png or jpeg)
}

/** Filled rectangle — white-out boxes, highlights, redaction blocks. */
export interface EditorRectItem {
  id: string;
  type: 'rect';
  pageIndex: number;
  xFrac: number;
  yFrac: number;
  wFrac: number;
  hFrac: number;
  color: string; // hex fill
  /** true = security redaction: the page is flattened at download so the
   * covered content is genuinely gone, not just visually hidden */
  redact?: boolean;
}

/** Freehand stroke — pencil drawings and cross-out marks. Points are in page
 * fractions (top-left origin); burned as connected line segments. `breaks`
 * lists segment indices NOT to draw (e.g. jumping between the two strokes
 * of an X). */
export interface EditorInkItem {
  id: string;
  type: 'ink';
  pageIndex: number;
  /** stroke width as a fraction of page width */
  widthFrac: number;
  color: string; // hex
  points: Array<{ xFrac: number; yFrac: number }>;
  breaks?: number[];
}

export type EditorItem = EditorTextItem | EditorImageItem | EditorRectItem | EditorInkItem;

export interface AnnotateOptions {
  items: EditorItem[];
  /** output filename suffix, e.g. "signed" | "edited" */
  outputSuffix: string;
}

export async function annotatePdf({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as AnnotateOptions;
  const items = opts.items ?? [];
  const { rgb, LineCapStyle } = await getPdfLib();
  const pdfBytes = await fileToUint8Array(files[0]);
  const doc = await loadPdf(pdfBytes);
  const pageCount = doc.getPageCount();
  const base = files[0].name.replace(/\.pdf$/i, '');

  // --- true redaction: flatten pages containing redact boxes ---
  // Rendering through pdf.js + burning black boxes destroys the covered
  // text — a drawn rectangle alone would leave it recoverable in the file.
  // pdf.js detaches the buffer it receives, so hand it a copy of `bytes`.
  const redactPages = [...new Set(items.filter((it) => it.type === 'rect' && it.redact).map((it) => it.pageIndex))].sort((a, b) => a - b);
  if (redactPages.length > 0) {
    const { getPdfJs } = await import('../core/pdfjs');
    const pdfjs = await getPdfJs();
    const pdfDoc = await pdfjs.getDocument({ data: pdfBytes.slice() }).promise;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    for (const [i, pageIdx] of redactPages.entries()) {
      signal.throwIfAborted();
      report({ percent: 10 + ((i + 1) / redactPages.length) * 40, label: `Flattening redactions on page ${pageIdx + 1}` });
      const pdfPage = await pdfDoc.getPage(pageIdx + 1);
      const baseVp = pdfPage.getViewport({ scale: 1 });
      const scale = Math.min(1600 / baseVp.width, 2);
      const viewport = pdfPage.getViewport({ scale });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await pdfPage.render({ canvas, canvasContext: ctx, viewport }).promise;
      for (const it of items) {
        if (it.type !== 'rect' || !it.redact || it.pageIndex !== pageIdx) continue;
        ctx.fillStyle = '#000000';
        ctx.fillRect(it.xFrac * canvas.width, it.yFrac * canvas.height, it.wFrac * canvas.width, it.hFrac * canvas.height);
      }
      const jpegUrl = canvas.toDataURL('image/jpeg', 0.9);
      const jpegBuf = await (await fetch(jpegUrl)).arrayBuffer();
      const page = doc.getPage(pageIdx);
      const { width: pageW, height: pageH } = page.getSize();
      // REPLACE the page object — drawing the image over the original page
      // would only paint over it, leaving the text extractable underneath
      doc.removePage(pageIdx);
      const newPage = doc.insertPage(pageIdx, [pageW, pageH]);
      newPage.drawImage(await doc.embedJpg(new Uint8Array(jpegBuf)), { x: 0, y: 0, width: pageW, height: pageH });
      pdfPage.cleanup();
    }
  }

  // embed image data URLs once, reuse per item
  const embedded = new Map<string, Awaited<ReturnType<typeof doc.embedPng>>>();
  const imageItems = items.filter((i): i is EditorImageItem => i.type === 'image');
  for (const [i, item] of imageItems.entries()) {
    signal.throwIfAborted();
    report({ percent: (i / Math.max(items.length, 1)) * 60, label: 'Preparing placed images' });
    const res = await fetch(item.src);
    const buffer = await res.arrayBuffer();
    const isPng = item.src.includes('data:image/png');
    const embeddedImage = isPng ? await doc.embedPng(new Uint8Array(buffer)) : await doc.embedJpg(new Uint8Array(buffer));
    embedded.set(item.id, embeddedImage);
  }

  for (let pageIdx = 0; pageIdx < pageCount; pageIdx++) {
    const pageItems = items.filter((it) => it.pageIndex === pageIdx);
    if (pageItems.length === 0) continue;
    signal.throwIfAborted();
    report({ percent: 60 + (pageIdx / pageCount) * 30, label: `Applying items to page ${pageIdx + 1}` });
    const page = doc.getPage(pageIdx);
    const { width: pageW, height: pageH } = page.getSize();

    for (const item of pageItems) {
      if (item.type === 'ink') {
        if (item.points.length === 0) continue;
        const c = hexToRgb(item.color);
        const thickness = Math.max(item.widthFrac * pageW, 0.5);
        // a single tap is a dot: duplicate the point with a tiny offset
        const pts =
          item.points.length === 1
            ? [item.points[0], { xFrac: item.points[0].xFrac + thickness / (2 * pageW), yFrac: item.points[0].yFrac }]
            : item.points;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1];
          const b = pts[i];
          if (item.breaks?.includes(i - 1)) continue; // stroke break — don't connect
          if (a.xFrac === b.xFrac && a.yFrac === b.yFrac) continue;
          page.drawLine({
            start: { x: a.xFrac * pageW, y: pageH - a.yFrac * pageH },
            end: { x: b.xFrac * pageW, y: pageH - b.yFrac * pageH },
            thickness,
            color: rgb(c.r, c.g, c.b),
            lineCap: LineCapStyle.Round,
          });
        }
        continue;
      }

      const xPt = item.xFrac * pageW;
      const yTopPt = item.yFrac * pageH;

      if (item.type === 'text') {
        const fontSizePt = item.fontSizeFrac * pageW;
        const font = await getFontFor(doc, item.text, item.fontFamily, item.bold, item.italic, item.black);
        const { r, g, b } = hexToRgb(item.color);
        const lineHeight = fontSizePt * 1.25;
        const boxW = item.wFrac !== undefined ? item.wFrac * pageW : undefined;
        const lines =
          boxW !== undefined
            ? wrapText(item.text, font, fontSizePt, boxW)
            : item.text.split('\n');
        let baselineY = pageH - yTopPt - fontSizePt;

        // optional opaque backdrop — lets users white-out text underneath
        if (item.backgroundColor) {
          const widest =
            boxW ?? Math.max(...lines.map((l) => font.widthOfTextAtSize(l, fontSizePt)), 1);
          const blockH = lines.length * lineHeight + fontSizePt * 0.4;
          const bg = hexToRgb(item.backgroundColor);
          page.drawRectangle({
            x: boxW !== undefined ? xPt : xPt - fontSizePt * 0.15,
            y: pageH - yTopPt - blockH,
            width: widest + (boxW !== undefined ? 0 : fontSizePt * 0.3),
            height: blockH,
            color: rgb(bg.r, bg.g, bg.b),
          });
        }

        for (const line of lines) {
          page.drawText(line, {
            x: xPt,
            y: Math.max(baselineY, 0),
            size: fontSizePt,
            font,
            color: rgb(r, g, b),
          });
          baselineY -= lineHeight;
        }
      } else if (item.type === 'rect') {
        if (item.redact) continue; // already burned black into the flattened page image
        const c = hexToRgb(item.color);
        page.drawRectangle({
          x: xPt,
          y: Math.max(pageH - yTopPt - item.hFrac * pageH, 0),
          width: item.wFrac * pageW,
          height: item.hFrac * pageH,
          color: rgb(c.r, c.g, c.b),
        });
      } else {
        const image = embedded.get(item.id);
        if (!image) continue;
        const wPt = item.wFrac * pageW;
        // stretched images carry an explicit height; otherwise aspect rules
        const hPt = item.hFrac !== undefined ? item.hFrac * pageH : wPt * item.aspect;
        page.drawImage(image, {
          x: xPt,
          y: Math.max(pageH - yTopPt - hPt, 0),
          width: wPt,
          height: hPt,
        });
      }
    }
  }

  signal.throwIfAborted();
  report({ percent: 95, label: 'Saving' });
  const bytes = await doc.save();
  report({ percent: 100 });
  return [
    {
      name: `${base}-${opts.outputSuffix || 'edited'}.pdf`,
      blob: new Blob([bytes], { type: 'application/pdf' }),
    },
  ];
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return { r: 0.1, g: 0.1, b: 0.1 };
  const int = parseInt(m[1], 16);
  return { r: ((int >> 16) & 255) / 255, g: ((int >> 8) & 255) / 255, b: (int & 255) / 255 };
}
