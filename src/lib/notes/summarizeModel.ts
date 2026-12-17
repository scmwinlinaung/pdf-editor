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
import { reduceSummaries, splitForSummary, tidySummary } from './summarizeText';

const MODEL_ID = 'Xenova/distilbart-cnn-6-6';

let pipePromise: Promise<SummarizationPipeline> | null = null;

export interface ModelLoadProgress {
  /** 0…1 across every byte that still has to arrive. */
  frac: number;
  label: string;
  /** bytes arrived so far, summed across all model files */
  loadedBytes: number;
  /** total bytes across all model files (0 until the first event) */
  totalBytes: number;
  /**
   * 'downloading' while bytes arrive; 'preparing' once every byte is here —
   * ONNX session init still has to build the compute graph, which fires no
   * events and can take a while on wasm, so the UI must show it distinctly.
   */
  phase: 'downloading' | 'preparing';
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
    // latched: once every initiated byte has arrived we never flip back —
    // transformers.js re-emits 'initiate'/'progress' for already-cached files
    // on repeat loads, which must not resurrect a fake download bar
    let preparing = false;
    const progress_callback: ProgressCallback = (data) => {
      if (data.status === 'progress' && typeof data.total === 'number') {
        received.set(data.file, { loaded: data.loaded, total: data.total });
      }
      // emit only once real byte tracking exists — on a cached load
      // transformers.js fires lone 'done' events with no sizes, and a
      // 0/0 "downloading" flash would be wrong (nothing is downloaded)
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
            : 'Downloading summary model — one time, then cached in your browser',
          loadedBytes: loaded,
          totalBytes: total,
          phase: preparing ? 'preparing' : 'downloading',
        });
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
  const call = pipe as unknown as (text: string, opts?: Record<string, never>) => Promise<{ summary_text: string }[] | { summary_text: string }>;
  // no kwargs — the model's tuned generation config (beams 4, no-repeat
  // 3-grams, max 142) measurably beats forced lengths on note-length input
  const output = await call(chunk);
  const first = Array.isArray(output) ? output[0] : output;
  return (first?.summary_text ?? '').trim();
}

/**
 * Summarize notebook text: chunk to the model's input window, summarize each,
 * then a single reduce pass over the joined chunk summaries when they still
 * overflow the window. Every model output passes through tidySummary —
 * sentence-tail repair and near-duplicate removal.
 */
export async function runSummary(pipe: SummarizationPipeline, text: string): Promise<string> {
  const chunks = splitForSummary(text);
  if (chunks.length === 0) return '';
  const parts: string[] = [];
  for (const chunk of chunks) {
    parts.push(tidySummary(await summarizeChunk(pipe, chunk)));
  }
  const reduced = reduceSummaries(parts);
  if (reduced.length <= 1) return tidySummary(reduced[0] ?? '');
  const finals: string[] = [];
  for (const chunk of reduced) {
    finals.push(tidySummary(await summarizeChunk(pipe, chunk)));
  }
  return tidySummary(finals.join(' '));
}
