import { getPdfLib, loadPdf } from '../core/pdfLib';
import { fileToUint8Array } from '../core/files';
import { hexToRgb01 } from '../core/colors';
import { parsePageRanges } from '../core/ranges';
import type { OutputFile, ToolContext } from '../types';

export type PageNumberPosition =
  | 'top-left' | 'top-center' | 'top-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right';

export interface PageNumbersOptions {
  /** supports {n} = page number, {N} = total pages */
  format: string;
  position: PageNumberPosition;
  /** distance from the page edge, pt */
  margin: number;
  fontSize: number;
  /** 1-based first page that receives a number */
  startPage: number;
  /** value shown on the first numbered page */
  startNumber: number;
  /** '' = all pages from startPage, else a range expression like "2-8" */
  pages: string;
  color: string;
}

export const PAGE_NUMBER_PRESETS = ['{n}', '{n} / {N}', 'Page {n} of {N}'];

export async function addPageNumbers({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as PageNumbersOptions;
  const { StandardFonts, rgb } = await getPdfLib();
  const doc = await loadPdf(await fileToUint8Array(files[0]));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pageCount = doc.getPageCount();

  const startIndex = Math.max(1, opts.startPage) - 1;
  const { pages, error } = parsePageRanges(opts.pages || 'all', pageCount);
  if (error) throw new Error(error);
  const targets = pages.filter((p) => p >= startIndex);
  if (targets.length === 0) throw new Error('No pages match the chosen start page and range');

  const { r, g, b } = hexToRgb01(opts.color || '#334155');

  for (const [i, idx] of targets.entries()) {
    signal.throwIfAborted();
    report({ percent: ((i + 1) / targets.length) * 95, label: `Numbering page ${i + 1} of ${targets.length}` });
    const page = doc.getPage(idx);
    const n = idx - startIndex + opts.startNumber;
    const text = opts.format.replace(/\{n\}/g, String(n)).replace(/\{N\}/g, String(pageCount));
    const { width: pageW, height: pageH } = page.getSize();
    const textW = font.widthOfTextAtSize(text, opts.fontSize);
    const textH = font.heightAtSize(opts.fontSize);

    const x = opts.position.endsWith('left')
      ? opts.margin
      : opts.position.endsWith('right')
        ? pageW - textW - opts.margin
        : (pageW - textW) / 2;
    const y = opts.position.startsWith('top') ? pageH - textH - opts.margin : opts.margin;

    page.drawText(text, {
      x,
      y,
      size: opts.fontSize,
      font,
      color: rgb(r, g, b),
    });
  }

  signal.throwIfAborted();
  report({ percent: 100, label: 'Saving' });
  const bytes = await doc.save();
  const base = files[0].name.replace(/\.pdf$/i, '');
  return [{ name: `${base}-numbered.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }) }];
}
