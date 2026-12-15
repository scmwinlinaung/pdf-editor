// OCR gateway for handwriting search. A single tesseract worker, calls
// serialized, rev-guarded by the caller. Same-origin assets only (privacy
// invariant) — paths match src/lib/tools/ocr.ts's vendored setup.

type TesseractWorker = {
  recognize(image: HTMLCanvasElement | string): Promise<{ data: { text: string } }>;
  terminate(): Promise<unknown>;
};

let workerPromise: Promise<TesseractWorker> | null = null;

async function ensureWorker(): Promise<TesseractWorker> {
  workerPromise ??= (async () => {
    const { createWorker } = await import('tesseract.js');
    return createWorker('eng', 1, {
      workerPath: '/tesseract/worker.min.js',
      corePath: '/tesseract',
      langPath: '/tesseract/lang',
      workerBlobURL: false,
    }) as unknown as Promise<TesseractWorker>;
  })();
  return workerPromise;
}

let chain: Promise<unknown> = Promise.resolve();

/** Recognize text on a raster canvas. Calls are serialized (one worker). */
export function recognizeCanvas(canvas: HTMLCanvasElement): Promise<string> {
  const run = async () => {
    const worker = await ensureWorker();
    const { data } = await worker.recognize(canvas);
    return data.text ?? '';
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
