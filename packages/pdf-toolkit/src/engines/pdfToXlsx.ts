import { loadPdf } from '../core/pdfLib';
import { fileToUint8Array } from '../core/files';
import { assetsHaveText } from './ocr';
import { ToolSuggestError } from '../errors';
import { getPdfJs } from '../core/pdfjs';
import {
  extractPageLayout,
  groupIntoLineSpans,
  columnAnchors,
  type LayoutSpan,
} from '../core/textLayout';
import { numberLike, buildXlsx, type XlsxCell, type XlsxSheet } from '../core/xlsx';
import type { OutputFile, ToolContext } from '../types';

export interface PdfToExcelOptions {
  /** one combined sheet (default) or one worksheet per PDF page */
  layout: 'single-sheet' | 'sheet-per-page';
}

const NO_TEXT_MESSAGE =
  'This PDF has no readable text — it looks like a scan. Run it through the OCR PDF tool first, then convert the result to Excel.';

interface PageAsset {
  kind: string;
  getText?: () => string;
}

/**
 * Turn a page's line-span groups into spreadsheet rows: each span lands in the
 * column of its nearest anchor (so table geometry survives — anchors are built
 * from the document's own spans, so every span is near one), spans sharing a
 * column join with a space, and numeric-looking cells become real numbers.
 * Exported pure for the smoke test.
 */
export function spansToRows(lineGroups: LayoutSpan[][], anchors: number[]): Array<Array<XlsxCell | undefined>> {
  if (!anchors.length) {
    // no anchors (blank page) — one wide column per line
    return lineGroups.map((g) => [{ type: 'string' as const, value: g.map((s) => s.text).join(' ').trim() }]);
  }
  const nearestAnchor = (x: number): number => {
    let best = 0;
    let bestD = Math.abs(x - anchors[0]);
    for (let a = 1; a < anchors.length; a++) {
      const d = Math.abs(x - anchors[a]);
      if (d < bestD) {
        best = a;
        bestD = d;
      }
    }
    return best;
  };
  const rows: Array<Array<XlsxCell | undefined>> = [];
  for (const group of lineGroups) {
    const buckets = new Map<number, string[]>();
    for (const s of group) {
      const key = nearestAnchor(s.x);
      const list = buckets.get(key) ?? [];
      list.push(s.text);
      buckets.set(key, list);
    }
    const width = Math.max(...[...buckets.keys()].map((k) => k + 1));
    const row: Array<XlsxCell | undefined> = [];
    for (let c = 0; c < width; c++) {
      const text = (buckets.get(c) ?? []).join(' ').replace(/\s+/g, ' ').trim();
      if (!text) {
        row.push(undefined);
        continue;
      }
      const num = numberLike(text);
      row.push(num !== null ? { type: 'number', value: num } : { type: 'string', value: text });
    }
    rows.push(row);
  }
  return rows;
}

/**
 * Convert a text PDF into an XLSX spreadsheet: column anchors from the
 * document's text positions rebuild table geometry — entirely in the browser.
 * Scanned PDFs are rejected with a pointer to the OCR tool.
 */
export async function pdfToXlsx({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as PdfToExcelOptions;
  const sheetPerPage = opts?.layout === 'sheet-per-page';
  const file = files[0];
  const base = file.name.replace(/\.pdf$/i, '');

  // 1) classify — pdf-lib text detection (0-indexed), before any heavy import
  report({ percent: 2, label: 'Checking the PDF…' });
  const srcDoc = await loadPdf(await fileToUint8Array(file));
  const pageCount = srcDoc.getPageCount();
  let textPages = 0;
  for (let i = 0; i < pageCount; i++) {
    signal.throwIfAborted();
    try {
      const assets = srcDoc.getPage(i).extractContents() as unknown as PageAsset[];
      if (assetsHaveText(assets)) textPages++;
    } catch {
      // unparseable page — counts as scanned
    }
    report({ percent: 2 + ((i + 1) / pageCount) * 5, label: `Checking page ${i + 1} of ${pageCount}` });
  }
  if (textPages === 0) throw new ToolSuggestError(NO_TEXT_MESSAGE, 'ocr-pdf');

  // 2) extract the text layout with pdf.js (1-indexed getPage) — fresh buffer
  //    copy because pdfjs may transfer the ArrayBuffer it is handed
  const pdfjs = await getPdfJs();
  const pdf = await pdfjs.getDocument({ data: await fileToUint8Array(file) }).promise;
  const spansByPage: LayoutSpan[][] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    signal.throwIfAborted();
    const page = await pdf.getPage(n);
    spansByPage.push(await extractPageLayout(page, n));
    report({ percent: 7 + (n / pdf.numPages) * 55, label: `Reading page ${n} of ${pdf.numPages}` });
  }

  // 3) grid — column anchors across the whole document, rows per line
  report({ percent: 66, label: 'Building spreadsheet…' });
  const anchors = columnAnchors(spansByPage.flat());
  const sheets: XlsxSheet[] = sheetPerPage
    ? spansByPage.map((spans, i) => ({
        name: `Page ${i + 1}`,
        rows: spansToRows(groupIntoLineSpans(spans), anchors),
      }))
    : [
        {
          name: 'Sheet1',
          rows: spansByPage.flatMap((spans) => spansToRows(groupIntoLineSpans(spans), anchors)),
        },
      ];

  signal.throwIfAborted();
  report({
    percent: 92,
    label: textPages < pageCount
      ? `Finishing… (${pageCount - textPages} scanned page${pageCount - textPages > 1 ? 's' : ''} skipped)`
      : 'Finishing…',
  });
  const bytes = await xlsxBytes(sheets);
  return [{
    name: `${base}.xlsx`,
    blob: new Blob([bytes.buffer as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
  }];
}

/** jszip → Blob in browsers, jszip → generateAsync nodebuffer/uint8array in Node. */
async function xlsxBytes(sheets: Parameters<typeof buildXlsx>[0]): Promise<Uint8Array> {
  const blob = await buildXlsx(sheets);
  return new Uint8Array(await blob.arrayBuffer());
}
