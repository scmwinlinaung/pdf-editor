// Self-hosted handwriting recognition (Xenova/trocr-small-handwritten, q8)
// via transformers.js — same same-origin discipline as summarizeModel.ts:
// every asset lives in public/trocr/ (scripts/copy-trocr-assets.mjs) and no
// CDN is ever contacted at runtime. TrOCR is a LINE-level model: feed it one
// cropped line per call (segmentation lives in handwriting.ts) and join the
// reads. Imported lazily by useNoteSummarizer so the transformers bundle
// stays off the notes page.

import {
  env,
  pipeline,
  type ImageToTextPipeline,
  type ProgressCallback,
} from '@huggingface/transformers';
import type { ModelLoadProgress } from './summarizeModel';

const MODEL_ID = 'Xenova/trocr-small-handwritten';

let pipePromise: Promise<ImageToTextPipeline> | null = null;

/**
 * Load the handwriting pipeline. On repeat visits the Cache API makes this
 * near-instant and no progress events fire.
 */
export function getHandwritingReader(onProgress?: (p: ModelLoadProgress) => void): Promise<ImageToTextPipeline> {
  if (!pipePromise) {
    env.allowLocalModels = true; // default is FALSE in browsers
    env.allowRemoteModels = false; // hard rule: huggingface.co stays unreachable
    env.localModelPath = '/trocr/models';
    env.useBrowserCache = true;
    const wasm = env.backends.onnx.wasm;
    if (wasm) {
      // same ORT build kokoro vendors — the files already live at /kokoro/wasm/
      wasm.wasmPaths = '/kokoro/wasm/';
      wasm.numThreads = 1; // no COOP/COEP on static hosts → single thread
      wasm.proxy = true; // session init + inference off the main thread
    }
    const received = new Map<string, { loaded: number; total: number }>();
    // latched: once every initiated byte has arrived we never flip back —
    // transformers.js re-emits 'initiate'/'progress' for already-cached files
    // on repeat loads, which must not resurrect a fake download bar
    let preparing = false;
    const progress_callback: ProgressCallback = (data) => {
      if (data.status === 'progress' && typeof data.total === 'number') {
        received.set(data.file, { loaded: data.loaded, total: data.total });
      }
      if ((data.status === 'progress' || data.status === 'done') && received.size > 0) {
        let loaded = 0;
        let total = 0;
        for (const f of received.values()) {
          loaded += f.loaded;
          total += f.total;
        }
        if (!preparing && total > 0 && loaded >= total) preparing = true;
        onProgress?.({
          frac: Math.min(loaded / Math.max(total, 1), 1),
          label: preparing
            ? 'Loading the engine on your device…'
            : 'Downloading handwriting model — one time, then cached in your browser',
          loadedBytes: loaded,
          totalBytes: total,
          phase: preparing ? 'preparing' : 'downloading',
        });
      }
    };
    // (cast: the pipeline overload union is too complex for TS — TS2590)
    const load = pipeline as unknown as (
      task: 'image-to-text',
      modelId: string,
      opts: { dtype: 'q8'; device: 'wasm'; progress_callback: ProgressCallback },
    ) => Promise<ImageToTextPipeline>;
    pipePromise = load('image-to-text', MODEL_ID, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback,
    });
  }
  return pipePromise;
}

/** Read ONE cropped line (see handwriting.ts for segmentation). */
export async function readHandwritingLine(pipe: ImageToTextPipeline, line: HTMLCanvasElement): Promise<string> {
  // (cast: image-to-text call signature isn't in the pipeline overload union)
  const call = pipe as unknown as (
    image: HTMLCanvasElement,
    opts: { max_new_tokens: number },
  ) => Promise<{ generated_text: string }[] | { generated_text: string }>;
  // the model's generation config carries no max_length — cap it so a
  // garbage line can't spin the decoder (a line read is short by nature)
  const output = await call(line, { max_new_tokens: 64 });
  const first = Array.isArray(output) ? output[0] : output;
  return (first?.generated_text ?? '').trim();
}
