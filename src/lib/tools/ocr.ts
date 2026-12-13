import { getPdfLib, loadPdf } from '../pdf/pdfLib';
import { getPdfJs } from '../pdf/pdfjs';
import { renderPageToBlob } from '../pdf/render';
import { getFontFor } from '../pdf/fonts';
import { fileToUint8Array } from '../files';
import { parsePageRanges } from '../pdf/ranges';
import type { OutputFile, ToolContext } from './types';

export type OcrOutputChoice = 'both' | 'pdf' | 'txt';

export interface OcrOptions {
  /** '' or 'all' = every page; otherwise a range like '1-3,5' (1-based) */
  pages: string;
  /** raster resolution for scanned pages */
  dpi: number;
  /** copy pages that already contain text verbatim instead of re-OCRing them */
  skipTextPages: boolean;
  /** which outputs to produce */
  output: OcrOutputChoice;
}

// --- pure helpers (no pdf.js / tesseract imports — Node-smoke-testable) ---

export interface OcrWord {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

interface TextAssetLike {
  kind: string;
  getText?: () => string;
}

/** True when extracted content assets include any non-whitespace text. */
export function assetsHaveText(assets: TextAssetLike[]): boolean {
  return assets.some((a) => a.kind === 'text' && (a.getText?.() ?? '').trim() !== '');
}

/** Best-effort text of a page from its extracted content assets. */
export function textFromAssets(assets: TextAssetLike[]): string {
  return assets
    .filter((a) => a.kind === 'text')
    .map((a) => a.getText?.() ?? '')
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Flatten tesseract's blocks → paragraphs → lines → words (null-safe). */
export function flattenWords(data: unknown): OcrWord[] {
  const out: OcrWord[] = [];
  const blocks = (((data as { blocks?: unknown } | null)?.blocks ?? []) as unknown[]).filter(Boolean);
  for (const block of blocks) {
    const paragraphs = ((block as { paragraphs?: unknown }).paragraphs ?? []) as unknown[];
    for (const para of paragraphs) {
      const lines = ((para as { lines?: unknown }).lines ?? []) as unknown[];
      for (const line of lines) {
        const words = ((line as { words?: unknown }).words ?? []) as Array<{
          text?: string;
          bbox?: OcrWord['bbox'];
        }>;
        for (const w of words) {
          if (typeof w.text === 'string' && w.bbox) out.push({ text: w.text, bbox: w.bbox });
        }
      }
    }
  }
  return out;
}

export interface TextLayerOp {
  text: string;
  /** PDF points, bottom-left origin */
  x: number;
  y: number;
  size: number;
}

/**
 * Map OCR word bboxes (image px, top-left origin) to invisible-text draw ops
 * in PDF points. y flips because PDF text sits at the baseline of a
 * bottom-left coordinate space.
 */
export function wordsToTextLayer(
  words: OcrWord[],
  pageW: number,
  pageH: number,
  imgW: number,
  imgH: number,
): TextLayerOp[] {
  if (!(imgW > 0) || !(imgH > 0) || !(pageW > 0) || !(pageH > 0)) return [];
  const sx = pageW / imgW;
  const sy = pageH / imgH;
  const ops: TextLayerOp[] = [];
  for (const w of words) {
    const text = w.text.trim();
    if (!text) continue;
    const h = (w.bbox.y1 - w.bbox.y0) * sy;
    if (h <= 0.5) continue; // degenerate boxes render as garbage
    ops.push({
      text,
      x: w.bbox.x0 * sx,
      y: pageH - w.bbox.y1 * sy,
      size: Math.min(Math.max(h * 0.85, 1), pageH),
    });
  }
  return ops;
}

// --- engine ---

const TESSERACT_PATHS = {
  workerPath: '/tesseract/worker.min.js',
  corePath: '/tesseract',
  langPath: '/tesseract/lang',
} as const;

/**
 * Make a PDF searchable: scanned pages are rasterized, OCR'd, and rebuilt with
 * an invisible text layer; pages that already contain text are copied
 * verbatim. Produces a searchable PDF and/or a plain-text file.
 */
export async function ocrPdf({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as OcrOptions;
  const file = files[0];
  const base = file.name.replace(/\.pdf$/i, '');

  const srcDoc = await loadPdf(await fileToUint8Array(file));
  const pageCount = srcDoc.getPageCount();
  const { pages: rangePages, error } = parsePageRanges(opts.pages || 'all', pageCount);
  if (error) throw new Error(error);
  const ocrSet = new Set(rangePages);

  // classify pages once up front (best-effort — unparseable pages count as textless)
  const pageHasText: boolean[] = [];
  const pageAssetText: string[] = [];
  for (let i = 0; i < pageCount; i++) {
    let assets: TextAssetLike[] = [];
    try {
      assets = srcDoc.getPage(i).extractContents();
    } catch {
      // ignore — scanned/odd pages fall through to OCR
    }
    pageHasText.push(assetsHaveText(assets));
    pageAssetText.push(textFromAssets(assets));
  }

  const needsOcr = (i: number) => ocrSet.has(i) && !(opts.skipTextPages && pageHasText[i]);
  const anyOcr = Array.from({ length: pageCount }, (_, i) => needsOcr(i)).some(Boolean);

  const { PDFDocument } = await getPdfLib();
  const outDoc = await PDFDocument.create();

  // pdf.js and tesseract are only loaded when a page actually needs OCR
  let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;
  let renderDoc: import('pdfjs-dist').PDFDocumentProxy | null = null;
  let worker: Awaited<ReturnType<typeof import('tesseract.js').createWorker>> | null = null;
  const canvas = anyOcr ? document.createElement('canvas') : null;

  const pageTexts: string[] = new Array(pageCount).fill('');

  try {
    for (let i = 0; i < pageCount; i++) {
      signal.throwIfAborted();
      const n = i + 1;
      report({
        percent: 5 + (i / pageCount) * 90,
        label: needsOcr(i) ? `OCR page ${n} of ${pageCount}` : `Copying page ${n} of ${pageCount}`,
      });

      if (!needsOcr(i)) {
        // copy the original page losslessly (vectors, images, annotations)
        const [copied] = await outDoc.copyPages(srcDoc, [i]);
        outDoc.addPage(copied);
        pageTexts[i] = pageAssetText[i];
        continue;
      }

      // lazily open pdf.js for rasterization (separate buffer — pdf.js may
      // transfer the ArrayBuffer it is handed)
      if (!renderDoc) {
        const pdfjs = await getPdfJs();
        loadingTask = pdfjs.getDocument({ data: await fileToUint8Array(file) });
        renderDoc = await loadingTask.promise;
      }
      if (!worker) {
        const { createWorker } = await import('tesseract.js');
        worker = await createWorker('eng', 1, { ...TESSERACT_PATHS, workerBlobURL: false });
        await worker.setParameters({ user_defined_dpi: String(opts.dpi) });
      }

      const page = await renderDoc.getPage(n);
      // viewport at scale 1 already accounts for page rotation
      const viewport = page.getViewport({ scale: 1 });
      const blob = await renderPageToBlob(page, {
        scale: opts.dpi / 72,
        canvas: canvas!,
        type: 'image/jpeg',
        quality: 0.9,
      });

      // recognize the exact bytes being embedded into the output
      const { data } = await worker.recognize(blob, {}, { text: true, blocks: true });
      pageTexts[i] = (data.text || '').trim();

      const jpg = await outDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      const newPage = outDoc.addPage([viewport.width, viewport.height]);
      newPage.drawImage(jpg, { x: 0, y: 0, width: viewport.width, height: viewport.height });

      const ops = wordsToTextLayer(flattenWords(data), viewport.width, viewport.height, canvas!.width, canvas!.height);
      if (ops.length > 0) {
        const font = await getFontFor(outDoc, ops.map((o) => o.text).join(' '));
        const { TextRenderingMode, rgb } = await getPdfLib();
        for (const op of ops) {
          newPage.drawText(op.text, {
            x: op.x,
            y: op.y,
            size: op.size,
            font,
            color: rgb(0, 0, 0),
            renderMode: TextRenderingMode.Invisible,
          });
        }
      }
      page.cleanup();
    }
  } finally {
    await worker?.terminate();
    await loadingTask?.destroy();
  }

  signal.throwIfAborted();
  report({ percent: 100, label: 'Saving' });
  const bytes = await outDoc.save();

  const outputs: OutputFile[] = [];
  if (opts.output !== 'txt') {
    outputs.push({ name: `${base}-ocr.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }) });
  }
  if (opts.output !== 'pdf') {
    const txt = pageTexts.map((t, i) => `===== Page ${i + 1} =====\n${t || '(no text)'}`).join('\n\n') + '\n';
    outputs.push({ name: `${base}-ocr.txt`, blob: new Blob([txt], { type: 'text/plain' }) });
  }
  return outputs;
}
