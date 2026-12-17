// Self-hosted summarization (Xenova/distilbart-cnn-6-6, q8) via
// transformers.js — same same-origin discipline as src/lib/asr/whisper.ts:
// every asset lives in public/summarizer/ (scripts/copy-summarizer-assets.mjs)
// and no CDN is ever contacted at runtime. Imported lazily by
// useNoteSummarizer so the transformers bundle stays off the notes page.

import {
  env,
  pipeline,
  type ProgressCallback,
  type SummarizationPipeline,
} from '@huggingface/transformers';
import { reduceSummaries, splitForSummary } from './summarizeText';

const MODEL_ID = 'Xenova/distilbart-cnn-6-6';

let pipePromise: Promise<SummarizationPipeline> | null = null;

export interface ModelLoadProgress {
  /** 0…1 across every byte that still has to arrive. */
  frac: number;
  label: string;
}

/**
 * Load the summarization pipeline. On repeat visits the Cache API makes this
 * near-instant and no progress events fire.
 */
export function getSummarizer(onProgress?: (p: ModelLoadProgress) => void): Promise<SummarizationPipeline> {
  if (!pipePromise) {
    env.allowLocalModels = true; // default is FALSE in browsers
    env.allowRemoteModels = false; // hard rule: huggingface.co stays unreachable
    env.localModelPath = '/summarizer/models';
    env.useBrowserCache = true;
    const wasm = env.backends.onnx.wasm;
    if (wasm) {
      // same ORT build kokoro vendors — the files already live at /kokoro/wasm/
      wasm.wasmPaths = '/kokoro/wasm/';
      wasm.numThreads = 1; // no COOP/COEP on static hosts → single thread
      wasm.proxy = true; // session init + inference off the main thread
    }
    const received = new Map<string, { loaded: number; total: number }>();
    const progress_callback: ProgressCallback = (data) => {
      if (data.status === 'progress' && typeof data.total === 'number') {
        received.set(data.file, { loaded: data.loaded, total: data.total });
        let loaded = 0;
        let total = 0;
        for (const f of received.values()) {
          loaded += f.loaded;
          total += f.total;
        }
        onProgress?.({ frac: Math.min(loaded / Math.max(total, 1), 1), label: 'Downloading summary model — one time, then cached in your browser' });
      } else if (data.status === 'done' || data.status === 'initiate') {
        onProgress?.({ frac: 1, label: 'Preparing summary engine…' });
      }
    };
    // (cast: the pipeline overload union is too complex for TS — TS2590)
    const load = pipeline as unknown as (
      task: 'summarization',
      modelId: string,
      opts: { dtype: 'q8'; device: 'wasm'; progress_callback: ProgressCallback },
    ) => Promise<SummarizationPipeline>;
    pipePromise = load('summarization', MODEL_ID, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback,
    });
  }
  return pipePromise;
}

async function summarizeChunk(pipe: SummarizationPipeline, chunk: string): Promise<string> {
  // (cast: generate kwargs aren't in the pipeline overload union)
  const call = pipe as unknown as (
    text: string,
    opts: { max_new_tokens: number; min_new_tokens: number },
  ) => Promise<{ summary_text: string }[] | { summary_text: string }>;
  const output = await call(chunk, { max_new_tokens: 200, min_new_tokens: 40 });
  const first = Array.isArray(output) ? output[0] : output;
  return (first?.summary_text ?? '').trim();
}

/**
 * Summarize notebook text: chunk to the model's input window, summarize each,
 * then a single reduce pass over the joined chunk summaries when they still
 * overflow the window.
 */
export async function runSummary(pipe: SummarizationPipeline, text: string): Promise<string> {
  const chunks = splitForSummary(text);
  if (chunks.length === 0) return '';
  const parts: string[] = [];
  for (const chunk of chunks) {
    parts.push(await summarizeChunk(pipe, chunk));
  }
  const reduced = reduceSummaries(parts);
  if (reduced.length <= 1) return reduced[0] ?? '';
  const finals: string[] = [];
  for (const chunk of reduced) {
    finals.push(await summarizeChunk(pipe, chunk));
  }
  return finals.join('\n\n');
}
