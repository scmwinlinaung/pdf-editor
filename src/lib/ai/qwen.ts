// Self-hosted Qwen3-0.6B (onnx-community conversion, q4f16/WebGPU) via
// transformers.js — the site's ONE AI text model, shared by the Summarize
// PDF tool and the notes summarizer. Same same-origin discipline as the
// kokoro/whisper loaders: every asset lives in public/ai/
// (scripts/copy-qwen-assets.mjs) and no CDN is ever contacted at runtime.
//
// WebGPU-only: the 617 MB int8 wasm build would break GitHub Pages' 1 GB
// cap, and 4-bit+fp16 graph ops don't run on the CPU wasm backend anyway.
// Browsers without WebGPU get webgpuSupported() === false and callers show
// a clear notice instead of downloading.

import {
  env,
  pipeline,
  TextStreamer,
  type ProgressCallback,
  type TextGenerationPipeline,
} from '@huggingface/transformers';

const MODEL_ID = 'onnx-community/Qwen3-0.6B-ONNX';
// must match scripts/copy-qwen-assets.mjs dest layout
export const MODEL_ID_PATH = `ai/models/${MODEL_ID}`;

let pipePromise: Promise<TextGenerationPipeline> | null = null;

export interface ModelLoadProgress {
  /** 0…1 across every byte that still has to arrive. */
  frac: number;
  label: string;
  loadedBytes: number;
  totalBytes: number;
  /**
   * 'downloading' while bytes arrive; 'preparing' once every byte is here —
   * WebGPU session init still has to build the compute graph, which fires no
   * events and can take a while, so the UI must show it distinctly.
   */
  phase: 'downloading' | 'preparing';
}

/** True when this browser can run the model (WebGPU adapter available). */
export async function webgpuSupported(): Promise<boolean> {
  const gpu = (navigator as Navigator & { gpu?: GPU }).gpu;
  if (!gpu) return false;
  try {
    return (await gpu.requestAdapter()) !== null;
  } catch {
    return false;
  }
}

/**
 * Load the text-generation pipeline. On repeat visits the Cache API makes
 * this near-instant and no progress events fire.
 */
export function getQwen(onProgress?: (p: ModelLoadProgress) => void): Promise<TextGenerationPipeline> {
  if (!pipePromise) {
    env.allowLocalModels = true; // default is FALSE in browsers
    env.allowRemoteModels = false; // hard rule: huggingface.co stays unreachable
    env.localModelPath = '/ai/models';
    env.useBrowserCache = true;
    const wasm = env.backends.onnx.wasm;
    if (wasm) {
      // same ORT build kokoro vendors — the files already live at /kokoro/wasm/
      wasm.wasmPaths = '/kokoro/wasm/';
      wasm.numThreads = 1; // no COOP/COEP on static hosts → single thread
      wasm.proxy = true; // tokenizer + orchestration off the main thread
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
            ? 'Loading the AI engine on your device…'
            : 'Downloading AI model — one time, then cached in your browser',
          loadedBytes: loaded,
          totalBytes: total,
          phase: preparing ? 'preparing' : 'downloading',
        });
      }
    };
    // (cast: the pipeline overload union is too complex for TS — TS2590)
    const load = pipeline as unknown as (
      task: 'text-generation',
      modelId: string,
      opts: { dtype: 'q4f16'; device: 'webgpu'; progress_callback: ProgressCallback },
    ) => Promise<TextGenerationPipeline>;
    pipePromise = load('text-generation', MODEL_ID, {
      dtype: 'q4f16',
      device: 'webgpu',
      progress_callback,
    });
  }
  return pipePromise;
}

export interface GenerateOptions {
  maxNewTokens: number;
  /** called per generated token — drives live progress UI */
  onToken?: (tokensSoFar: number) => void;
  /** abort signal — checked per token (generation can't be hard-cancelled) */
  signal?: AbortSignal;
}

export interface ChatMessage {
  role: string;
  content: string;
}

/**
 * Run one chat turn and return the assistant's text. Streams tokens through
 * the model's own chat template (tokenizer carries the Qwen3 template).
 */
export async function generate(pipe: TextGenerationPipeline, messages: ChatMessage[], opts: GenerateOptions): Promise<string> {
  let tokens = 0;
  const streamer = new TextStreamer(pipe.tokenizer, {
    skip_prompt: true,
    skip_special_tokens: true,
    callback_function: () => {
      opts.onToken?.(tokens);
      tokens++;
      if (opts.signal?.aborted) {
        // unwinds the generate loop — caught + rethrown below
        throw new DOMException('Aborted', 'AbortError');
      }
    },
  });
  try {
    // (cast: message-array + streamer kwargs aren't in the overload union)
    const call = pipe as unknown as (
      messages: ChatMessage[],
      opts: Record<string, unknown>,
    ) => Promise<{ generated_text: ChatMessage[] }[] | { generated_text: ChatMessage[] }>;
    const output = await call(messages, {
      max_new_tokens: opts.maxNewTokens,
      do_sample: false,
      streamer,
    });
    const first = Array.isArray(output) ? output[0] : output;
    const turns = first?.generated_text ?? [];
    const last = turns[turns.length - 1];
    return typeof last?.content === 'string' ? last.content : '';
  } catch (err) {
    // rethrow aborts from the streamer callback unwrapped
    if ((err as Error)?.name === 'AbortError' || opts.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    throw err;
  }
}
