// Self-hosted Whisper ASR (onnx-community/whisper-tiny, q8) via
// transformers.js — same same-origin discipline as src/lib/tts/kokoro.ts:
// every asset lives in public/whisper/ (scripts/copy-whisper-assets.mjs) and
// no CDN is ever contacted at runtime.

import {
  env,
  pipeline,
  type AutomaticSpeechRecognitionPipeline,
  type ProgressCallback,
} from '@huggingface/transformers';
import { assetUrls } from '../core/assets';

const MODEL_ID = 'onnx-community/whisper-tiny';

let pipePromise: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

export interface TtsLoadProgress {
  /** 0…1 across every byte that still has to arrive. */
  frac: number;
  label: string;
}

/**
 * Load the transcription pipeline. On repeat visits the Cache API makes this
 * near-instant and no progress events fire.
 */
export function getWhisper(onProgress?: (p: TtsLoadProgress) => void): Promise<AutomaticSpeechRecognitionPipeline> {
  if (!pipePromise) {
    env.allowLocalModels = true; // default is FALSE in browsers
    env.allowRemoteModels = false; // hard rule: huggingface.co stays unreachable
    env.localModelPath = assetUrls.whisper().localModelPath;
    env.useBrowserCache = true;
    const wasm = env.backends.onnx.wasm;
    if (wasm) {
      // same ORT build kokoro vendors — the files already live at {kokoroBase}/wasm/
      wasm.wasmPaths = assetUrls.kokoro().wasmPath;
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
        onProgress?.({ frac: Math.min(loaded / Math.max(total, 1), 1), label: 'Downloading speech model — one time, then cached in your browser' });
      } else if (data.status === 'done' || data.status === 'initiate') {
        onProgress?.({ frac: 1, label: 'Preparing speech engine…' });
      }
    };
    // (cast: the pipeline overload union is too complex for TS — TS2590)
    const load = pipeline as unknown as (
      task: 'automatic-speech-recognition',
      modelId: string,
      opts: { dtype: 'q8'; device: 'wasm'; progress_callback: ProgressCallback },
    ) => Promise<AutomaticSpeechRecognitionPipeline>;
    pipePromise = load('automatic-speech-recognition', MODEL_ID, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback,
    });
  }
  return pipePromise;
}

/** Whisper works on 16 kHz mono float PCM. */
export const ASR_SAMPLE_RATE = 16_000;

/**
 * Transcribe 16 kHz mono PCM. `language` is a Whisper language code ('en',
 * 'my', …) or '' for auto-detect. Long audio is processed in 30 s windows.
 */
export async function transcribe(
  pipe: AutomaticSpeechRecognitionPipeline,
  pcm: Float32Array,
  language: string,
): Promise<string> {
  const output = await pipe(pcm, {
    task: 'transcribe',
    chunk_length_s: 30,
    stride_length_s: 5,
    ...(language ? { language } : {}),
  } as Parameters<AutomaticSpeechRecognitionPipeline>[1]);
  if (Array.isArray(output)) return output.map((o) => o.text).join('\n\n');
  return typeof output === 'string' ? output : output.text;
}
