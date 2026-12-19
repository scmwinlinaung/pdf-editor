// Adapted from hexgrad/kokoro kokoro.js (Apache-2.0, © hexgrad / Xenova) —
// vendored into this repo (rather than installing kokoro-js) so that every
// asset URL — model weights, voice bins, onnxruntime wasm — points at this
// site itself. No CDN is ever contacted at runtime (part of the "your files
// never leave your device" promise; the e2e tests enforce it).

import {
  AutoTokenizer,
  StyleTextToSpeech2Model,
  Tensor,
  env,
  type PreTrainedTokenizer,
  type ProgressCallback,
} from '@huggingface/transformers';
import { phonemizeSentence } from './phonemize';
import { assetUrls } from '../core/assets';

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const STYLE_DIM = 256;
const MAX_TOKENS = 509; // model truncates above this regardless

/** Where scripts/copy-kokoro-assets.mjs places the model + voices
 * (configurable via configureToolkitAssets — defaults match the site). */
const MODEL_PATH = () => assetUrls.kokoro().modelPath;
const WASM_PATH = () => assetUrls.kokoro().wasmPath;
const VOICE_URL = (voiceId: string) => assetUrls.kokoro().voiceUrl(voiceId);

let envConfigured = false;
function configureSameOriginEnv(): void {
  if (envConfigured) return;
  env.allowLocalModels = true; // default is FALSE in browsers
  env.allowRemoteModels = false; // hard rule: huggingface.co stays unreachable
  env.localModelPath = MODEL_PATH();
  env.useBrowserCache = true; // Cache API — the ~92 MB model persists across visits
  const wasm = env.backends.onnx.wasm;
  if (wasm) {
    wasm.wasmPaths = WASM_PATH();
    wasm.numThreads = 1; // no COOP/COEP on static hosts → single thread
    wasm.proxy = true; // run session init + inference in a worker — without this
    // the 92 MB model parse blocks the main thread and browsers show
    // "Page Unresponsive" (seen in the wild on first run)
  }
  envConfigured = true;
}

export interface KokoroEngine {
  model: StyleTextToSpeech2Model;
  tokenizer: PreTrainedTokenizer;
  /** 510×256 style matrix for the selected voice. */
  voice: Float32Array;
  language: 'a' | 'b';
}

/** The model + tokenizer are shared across voices — download them only once. */
let basePromise: Promise<{ model: StyleTextToSpeech2Model; tokenizer: PreTrainedTokenizer }> | null = null;

export interface TtsLoadProgress {
  /** 0…1 across every byte that still has to arrive. */
  frac: number;
  label: string;
}

/**
 * Load the Kokoro engine for `voiceId`, reporting byte-weighted progress for
 * the one-time model download (on repeat visits the Cache API makes this
 * near-instant and no progress events fire).
 */
export async function getKokoroEngine(
  voiceId: string,
  onProgress?: (p: TtsLoadProgress) => void,
): Promise<KokoroEngine> {
  configureSameOriginEnv();
  const language: 'a' | 'b' = voiceId.startsWith('b') ? 'b' : 'a';

  const voiceBuf = await fetch(VOICE_URL(voiceId)).then((r) => {
    if (!r.ok) throw new Error(`Voice data "${voiceId}" could not be loaded (${r.status}).`);
    return r.arrayBuffer();
  });

  if (!basePromise) {
    const received = new Map<string, { loaded: number; total: number }>();
    const voiceBytes = voiceBuf.byteLength;
    const progress_callback: ProgressCallback = (data) => {
      if (data.status === 'progress' && typeof data.total === 'number') {
        received.set(data.file, { loaded: data.loaded, total: data.total });
        let loaded = voiceBytes;
        let total = voiceBytes;
        for (const f of received.values()) {
          loaded += f.loaded;
          total += f.total;
        }
        onProgress?.({
          frac: Math.min(loaded / Math.max(total, 1), 1),
          label: `Downloading voice model — one time, then cached in your browser`,
        });
      } else if (data.status === 'done' || data.status === 'initiate') {
        // bytes for this file complete — session init happens next (in the
        // ORT worker, so the page stays responsive meanwhile)
        onProgress?.({ frac: 1, label: 'Preparing speech engine…' });
      }
    };
    basePromise = Promise.all([
      StyleTextToSpeech2Model.from_pretrained(MODEL_ID, { dtype: 'q8', device: 'wasm', progress_callback }),
      AutoTokenizer.from_pretrained(MODEL_ID, { progress_callback }),
    ]).then(([model, tokenizer]) => ({ model, tokenizer }));
  }
  const base = await basePromise;
  return { ...base, voice: new Float32Array(voiceBuf), language };
}

/**
 * Synthesize one sentence into raw PCM (Float32, mono, 24 kHz) — the exact
 * generate math from kokoro.js: phonemize → tokenize (truncated) → slice the
 * voice style matrix by token count → run the model.
 */
export async function generateSentence(
  engine: KokoroEngine,
  text: string,
  speed = 1,
): Promise<Float32Array> {
  const phonemes = await phonemizeSentence(text, engine.language);
  const { input_ids } = engine.tokenizer(phonemes, { truncation: true });
  const numTokens = Math.min(Math.max((input_ids.dims.at(-1) ?? 0) - 2, 0), MAX_TOKENS);
  const offset = numTokens * STYLE_DIM;
  const style = new Tensor('float32', engine.voice.slice(offset, offset + STYLE_DIM), [1, STYLE_DIM]);
  const inputs = {
    input_ids,
    style,
    speed: new Tensor('float32', [speed], [1]),
  };
  const { waveform } = (await engine.model(inputs as never)) as { waveform: { data: Float32Array } };
  if (waveform.data.length === 0) throw new Error('The speech model produced no audio for this text.');
  return waveform.data;
}
