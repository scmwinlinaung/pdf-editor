import { loadPdf, getPdfLib } from '../core/pdfLib';
import { fileToUint8Array } from '../core/files';
import { getFontFor } from '../core/fonts';
import { hexToRgb01 } from '../core/colors';
import { parsePageRanges } from '../core/ranges';
import type { OutputFile, ToolContext } from '../types';

export type WatermarkPosition =
  | 'top-left' | 'top-center' | 'top-right'
  | 'middle-left' | 'center' | 'middle-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right';

export interface WatermarkOptions {
  text: string;
  position: WatermarkPosition;
  angle: number; // degrees
  fontSize: number; // pt
  opacity: number; // 0..1
  color: string; // hex like '#dc2626'
  pages: string; // '' = all, else range expression
}

/** 9-grid placement in PDF points (bottom-left origin, baseline anchor).
 * Shared by the burn engine and the live preview so they always agree. */
export function calcWatermarkPosition(
  position: WatermarkPosition,
  pageW: number,
  pageH: number,
  textW: number,
  textH: number,
  margin = 40,
) {
  const x = position.endsWith('left')
    ? margin
    : position.endsWith('right')
      ? pageW - textW - margin
      : (pageW - textW) / 2;
  const y = position.startsWith('top')
    ? pageH - textH - margin
    : position.startsWith('bottom')
      ? margin
      : (pageH - textH) / 2;
  return { x, y };
}

export async function watermarkPdf({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as WatermarkOptions;
  const text = (opts.text ?? '').trim();
  if (!text) throw new Error('Type the watermark text first');

  const { degrees, rgb } = await getPdfLib();
  const doc = await loadPdf(await fileToUint8Array(files[0]));
  const pageCount = doc.getPageCount();
  const { pages, error } = parsePageRanges(opts.pages || 'all', pageCount);
  if (error) throw new Error(error);

  const font = await getFontFor(doc, text);
  const { r, g, b } = hexToRgb01(opts.color || '#dc2626');

  for (const [i, idx] of pages.entries()) {
    signal.throwIfAborted();
    report({ percent: ((i + 1) / pages.length) * 95, label: `Watermarking page ${i + 1} of ${pages.length}` });
    const page = doc.getPage(idx);
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(text, opts.fontSize);
    const textHeight = font.heightAtSize(opts.fontSize);
    const { x, y } = calcWatermarkPosition(opts.position, width, height, textWidth, textHeight);
    page.drawText(text, {
      x,
      y,
      size: opts.fontSize,
      font,
      color: rgb(r, g, b),
      opacity: opts.opacity,
      rotate: degrees(opts.angle),
    });
  }

  signal.throwIfAborted();
  report({ percent: 100, label: 'Saving' });
  const bytes = await doc.save();
  const base = files[0].name.replace(/\.pdf$/i, '');
  return [{ name: `${base}-watermarked.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }) }];
}
