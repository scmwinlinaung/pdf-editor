// OCR gateway for handwriting search and the summarizer's handwriting pass.
// One tesseract worker, calls serialized, rev-guarded by the caller. English
// model first; a weak eng read (low confidence / almost no Latin text —
// usually a Burmese page) triggers one retry with the Myanmar model and the
// better-scoring read wins. Same-origin assets only (privacy invariant) —
// paths match src/lib/tools/ocr.ts's vendored setup.

import { latinShare } from './summarizeText';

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

let chain: Promise<unknown> = Promise.resolve();

/** Recognize text on a raster canvas. Calls are serialized (one worker). */
export function recognizeCanvas(canvas: HTMLCanvasElement): Promise<string> {
  const run = async () => {
    const worker = await ensureWorker();
    await ensureLang(worker, 'eng');
    const eng = await worker.recognize(canvas);
    if (!weakRead(eng.data)) return eng.data.text ?? '';
    // likely a Burmese (or non-Latin) page — try the Myanmar model once and
    // keep whichever read scored higher
    try {
      await ensureLang(worker, 'mya');
      const mya = await worker.recognize(canvas);
      const better = mya.data.confidence > eng.data.confidence ? mya.data : eng.data;
      return better.text ?? '';
    } catch {
      return eng.data.text ?? ''; // mya unavailable — the eng read still works
    }
  };
  const result = chain.then(run, run);
  chain = result.catch(() => undefined);
  return result;
}

/** Release the worker (called when the editor closes). */
export function disposeOcrWorker(): void {
  if (!workerPromise) return;
  void workerPromise.then((w) => w.terminate()).catch(() => undefined);
  workerPromise = null;
}
