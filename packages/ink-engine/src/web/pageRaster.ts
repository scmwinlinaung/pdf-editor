// Canvas raster helpers for notes pages: thumbnails (page rail, notebook
// covers) and the OCR raster (P4). Browser-only.

import type { NotePage, NoteTextItem } from '../core/model';
import { renderStroke, renderShape } from './renderer';

const THUMB_WIDTH = 160;

function pageTransform(widthPx: number, aspect: number): { canvas: HTMLCanvasElement; t: { cssW: number; cssH: number; dpr: number } } {
  const canvas = document.createElement('canvas');
  const cssW = widthPx;
  const cssH = widthPx * aspect;
  const dpr = 1; // thumbnails — 1:1 backing is enough
  canvas.width = Math.ceil(cssW * dpr);
  canvas.height = Math.ceil(cssH * dpr);
  return { canvas, t: { cssW, cssH, dpr } };
}

/** Render a note page (strokes + shapes + texts) onto an offscreen canvas. */
export function renderPageToRasterCanvas(page: NotePage, widthPx: number): HTMLCanvasElement {
  const { canvas, t } = pageTransform(widthPx, page.aspect);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const s of page.strokes) {
    if (s.kind === 'highlighter') ctx.globalAlpha = 0.4;
    renderStroke(ctx, s, t);
    ctx.globalAlpha = 1;
  }
  for (const shape of page.shapes) renderShape(ctx, shape, t);
  drawTexts(ctx, page.texts, t);
  return canvas;
}

function drawTexts(
  ctx: CanvasRenderingContext2D,
  texts: NoteTextItem[],
  t: { cssW: number; cssH: number; dpr: number },
): void {
  for (const item of texts) {
    const fontSizePx = Math.max(6, item.fontSizeFrac * t.cssW);
    ctx.font = `${fontSizePx}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillStyle = item.color;
    ctx.textBaseline = 'top';
    const lines = item.text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], item.x * t.cssW * t.dpr, (item.y * t.cssH + i * fontSizePx * 1.3) * t.dpr);
    }
  }
}

/** JPEG data URL thumbnail of a page (page rail). */
export function renderPageThumb(page: NotePage): string {
  return renderPageToRasterCanvas(page, THUMB_WIDTH).toDataURL('image/jpeg', 0.7);
}

/** JPEG Blob of the first page — notebook cover asset. */
export async function renderNotebookCover(page: NotePage): Promise<Blob> {
  const canvas = renderPageToRasterCanvas(page, 320);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? new Blob([], { type: 'image/jpeg' })), 'image/jpeg', 0.75);
  });
}
