// OCR gateway for handwriting search and the summarizer's handwriting pass.
// One tesseract worker, calls serialized, rev-guarded by the caller. English
// model first; a weak eng read (low confidence / almost no Latin text —
// usually a Burmese page) triggers one retry with the Myanmar model and the
// better-scoring read wins. Same-origin assets only (privacy invariant) —
// paths match src/lib/tools/ocr.ts's vendored setup.

import { latinShare } from './summarizeText';
import type { ModelLoadProgress } from './summarizeModel';

type TesseractWorker = {
  recognize(image: HTMLCanvasElement | string): Promise<{ data: { text: string; confidence: number } }>;
  reinitialize(langs?: string, oem?: number): Promise<unknown>;
  terminate(): Promise<unknown>;
};

let workerPromise: Promise<TesseractWorker> | null = null;
/** language model the worker currently holds (reinitialize swaps it in place) */
let workerLang = 'eng';

async function ensureWorker(): Promise<TesseractWorker> {
  workerPromise ??= (async () => {
    const { createWorker } = await import('tesseract.js');
    workerLang = 'eng';
    return createWorker('eng', 1, {
      workerPath: '/tesseract/worker.min.js',
      corePath: '/tesseract',
      langPath: '/tesseract/lang',
      workerBlobURL: false,
    }) as unknown as TesseractWorker;
  })();
  return workerPromise;
}

async function ensureLang(worker: TesseractWorker, lang: string): Promise<void> {
  if (workerLang === lang) return;
  await worker.reinitialize(lang, 1);
  workerLang = lang;
}

/** a read worth keeping has enough characters, decent confidence, and looks Latin */
function weakRead(r: { text: string; confidence: number }): boolean {
  const stripped = r.text.replace(/\s+/g, '');
  return stripped.length < 8 || r.confidence < 50 || latinShare(r.text) < 0.3;
}

/** 4+ consecutive Myanmar codepoints (U+1000–U+109F) = a real Burmese read, not noise */
const MYANMAR_RUN = /[\u1000-\u109F]{4,}/;
function isMyanmarText(text: string): boolean {
  return MYANMAR_RUN.test(text);
}

export interface OcrRead {
  text: string;
  confidence: number;
  /** the best available read still looks unusable (and isn't real Burmese) —
   * the caller may escalate to the handwriting model */
  weak: boolean;
}

/** full recognition with detail — English first, Myanmar retry on a weak
 * read, better-scoring read wins; `weak` survives the retry when even the
 * best read is unusable */
async function recognizeBest(canvas: HTMLCanvasElement): Promise<OcrRead> {
  const worker = await ensureWorker();
  await ensureLang(worker, 'eng');
  const eng = await worker.recognize(canvas);
  if (!weakRead(eng.data)) {
    return { text: eng.data.text ?? '', confidence: eng.data.confidence, weak: false };
  }
  // likely a Burmese (or non-Latin) page — try the Myanmar model once and
  // keep whichever read scored higher
  try {
    await ensureLang(worker, 'mya');
    const mya = await worker.recognize(canvas);
    const better = mya.data.confidence > eng.data.confidence ? mya.data : eng.data;
    const text = better.text ?? '';
    const confidence = better.confidence;
    // a Myanmar read is a SUCCESS (the page is Burmese) — only non-Myanmar
    // weak reads (usually cursive English) are weak enough to escalate
    return { text, confidence, weak: !isMyanmarText(text) && weakRead({ text, confidence }) };
  } catch {
    return { text: eng.data.text ?? '', confidence: eng.data.confidence, weak: true };
  }
}

let chain: Promise<unknown> = Promise.resolve();

/** Full OCR read (text + confidence + weak flag). Calls are serialized (one worker). */
export function recognizeCanvasRead(canvas: HTMLCanvasElement): Promise<OcrRead> {
  const result = chain.then(() => recognizeBest(canvas), () => recognizeBest(canvas));
  chain = result.catch(() => undefined);
  return result;
}

/** Recognize text on a raster canvas. Calls are serialized (one worker). */
export async function recognizeCanvas(canvas: HTMLCanvasElement): Promise<string> {
  return (await recognizeCanvasRead(canvas)).text;
}

// --- handwriting escalation (TrOCR) -----------------------------------------

/** a TrOCR read is worth keeping when it produced real words (≥2 Latin tokens) */
export function validHandwriting(text: string): boolean {
  return text.split(/\s+/).filter((w) => /[A-Za-z]{2,}/.test(w)).length >= 2;
}

// real handwriting rarely clears 70 (probed: block letters ~61, cursive <50);
// print sits at 85+ so typed-only pages never trigger the download
const HANDWRITING_CONF_THRESHOLD = 70;

/** Should this page's tesseract read be escalated to the handwriting model?
 * Only pages that actually contain ink strokes — a page with typed text only
 * never triggers the 64 MB download. */
export function shouldEscalateToHandwriting(read: OcrRead, hasStrokes: boolean): boolean {
  if (!hasStrokes) return false;
  if (isMyanmarText(read.text)) return false; // the Burmese read succeeded
  return read.weak || read.confidence < HANDWRITING_CONF_THRESHOLD;
}

/**
 * Handwriting read via the self-hosted TrOCR model (see handwritingModel.ts).
 * tesseract handles print but chokes on cursive, so this is the escalation
 * path for weak reads. TrOCR is line-level: segment the raster into line
 * boxes, crop each one out of the canvas, recognize, join in reading order.
 * onProgress surfaces the model download fraction on first use.
 */
export async function recognizeCanvasHandwriting(
  canvas: HTMLCanvasElement,
  onProgress?: (p: ModelLoadProgress) => void,
): Promise<string> {
  const { findLineBoxes } = await import('./handwriting');
  const { getHandwritingReader, readHandwritingLine } = await import('./handwritingModel');
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const boxes = findLineBoxes(image);
  if (boxes.length === 0) return '';
  const pipe = await getHandwritingReader(onProgress);
  const lines: string[] = [];
  for (const box of boxes) {
    const crop = document.createElement('canvas');
    crop.width = box.width;
    crop.height = box.height;
    crop.getContext('2d')!.drawImage(canvas, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height);
    const text = await readHandwritingLine(pipe, crop);
    if (text) lines.push(text);
  }
  return lines.join('\n');
}

/** Release the worker (called when the editor closes). */
export function disposeOcrWorker(): void {
  if (!workerPromise) return;
  void workerPromise.then((w) => w.terminate()).catch(() => undefined);
  workerPromise = null;
}
