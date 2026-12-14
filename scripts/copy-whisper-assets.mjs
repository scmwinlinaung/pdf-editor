// Downloads the self-hosted Whisper speech-recognition assets into
// public/whisper/ so the browser never touches a CDN — same pattern as
// copy-kokoro-assets.mjs (weights are not on npm → pinned HF download at
// build time; visitors fetch them from this site).
// Runs via the `predev` / `prebuild` / `pretest` hooks through `npm run assets`.
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

const REVISION = 'ff4177021cc41f7db950912b73ea4fdf7d01d8e7';
const HF_BASE = `https://huggingface.co/onnx-community/whisper-tiny/resolve/${REVISION}`;

// Must mirror env.localModelPath + model id (see src/lib/asr/whisper.ts).
const MODEL_DIR = join(root, 'public', 'whisper', 'models', 'onnx-community', 'whisper-tiny');

const MANIFEST = [
  // small config/tokenizer files (all fetched by transformers.js)
  { url: `${HF_BASE}/config.json`, bytes: 2243 },
  { url: `${HF_BASE}/generation_config.json`, bytes: 3772 },
  { url: `${HF_BASE}/preprocessor_config.json`, bytes: 339 },
  { url: `${HF_BASE}/tokenizer.json`, bytes: 2480466 },
  { url: `${HF_BASE}/tokenizer_config.json`, bytes: 282683 },
  { url: `${HF_BASE}/special_tokens_map.json`, bytes: 2194 },
  { url: `${HF_BASE}/added_tokens.json`, bytes: 34604 },
  { url: `${HF_BASE}/merges.txt`, bytes: 493869 },
  { url: `${HF_BASE}/normalizer.json`, bytes: 52666 },
  { url: `${HF_BASE}/vocab.json`, bytes: 1036584 },
  // q8 weights (dtype 'q8' → *_quantized suffix; decoder must be the merged variant)
  { url: `${HF_BASE}/onnx/encoder_model_quantized.onnx`, bytes: 10124990 },
  { url: `${HF_BASE}/onnx/decoder_model_merged_quantized.onnx`, bytes: 30719241 },
].map((e) => ({ ...e, dest: join(MODEL_DIR, e.url.split(`/${REVISION}/`)[1]) }));

async function existingSize(path) {
  try {
    return (await stat(path)).size;
  } catch {
    return -1;
  }
}

let failed = 0;
for (const entry of MANIFEST) {
  if ((await existingSize(entry.dest)) === entry.bytes) {
    console.log(`[copy-whisper-assets] ok (cached) ${entry.dest.replace(root, '')}`);
    continue;
  }
  try {
    process.stdout.write(`[copy-whisper-assets] downloading ${entry.dest.replace(root, '')}…\n`);
    const res = await fetch(entry.url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length !== entry.bytes) {
      throw new Error(`size mismatch: got ${buf.length}, expected ${entry.bytes}`);
    }
    await mkdir(dirname(entry.dest), { recursive: true });
    await writeFile(entry.dest, buf);
    console.log(`[copy-whisper-assets] ok ${entry.dest.replace(root, '')}`);
  } catch (err) {
    failed++;
    console.warn(`[copy-whisper-assets] FAILED ${entry.dest.replace(root, '')} — ${err.message}`);
  }
}

if (failed > 0) {
  console.error(
    `[copy-whisper-assets] ${failed} asset(s) missing. The Speech to PDF tool needs them in public/whisper/. Re-run with network access (downloads once, then cached).`,
  );
  process.exit(1);
}
console.log('[copy-whisper-assets] public/whisper/ ready');
