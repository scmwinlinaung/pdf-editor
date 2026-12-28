// Downloads the self-hosted Kokoro TTS model assets into public/kokoro/ so the
// browser never touches a CDN — same reasoning as copy-tesseract-assets.mjs,
// but the weights are not on npm, so they come from the Hugging Face Hub at a
// pinned revision (build-time only — visitors fetch them from this site).
// Runs via the `predev` / `prebuild` / `pretest` hooks through `npm run assets`.
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

const REVISION = '1939ad2a8e416c0acfeecc08a694d14ef25f2231';
const HF_BASE = `https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/${REVISION}`;

const MODEL_DIR = join(root, 'public', 'kokoro', 'models', 'onnx-community', 'Kokoro-82M-v1.0-ONNX');
const VOICES_DIR = join(root, 'public', 'kokoro', 'voices');
const WASM_DIR = join(root, 'public', 'kokoro', 'wasm');

const VOICE_IDS = ['af_heart', 'af_bella', 'af_nicole', 'bf_emma', 'am_michael', 'bm_george'];

// exact bytes at the pinned revision — a size mismatch forces a re-download
const MANIFEST = [
  { url: `${HF_BASE}/config.json`, dest: join(MODEL_DIR, 'config.json'), bytes: 44 },
  { url: `${HF_BASE}/tokenizer.json`, dest: join(MODEL_DIR, 'tokenizer.json'), bytes: 3497 },
  { url: `${HF_BASE}/tokenizer_config.json`, dest: join(MODEL_DIR, 'tokenizer_config.json'), bytes: 113 },
  { url: `${HF_BASE}/onnx/model_quantized.onnx`, dest: join(MODEL_DIR, 'onnx', 'model_quantized.onnx'), bytes: 92361116 },
  ...VOICE_IDS.map((id) => ({
    url: `${HF_BASE}/voices/${id}.bin`,
    dest: join(VOICES_DIR, `${id}.bin`),
    bytes: 522240,
  })),
];

// transformers.js ≥ 4 ships only the .mjs loader in its dist/ — the .wasm
// binaries live in the onnxruntime-web dependency (byte-identical .mjs in
// both packages, verified). Copy both from ORT so versions can't drift.
const WASM_FILES = [
  // jsep = WebGPU path; asyncify/jspi = the wasm-backend loaders ORT ≥ 1.31
  // picks between at runtime — all three must be self-hosted or the tool
  // dies with "no available backend found".
  'ort-wasm-simd-threaded.jsep.wasm',
  'ort-wasm-simd-threaded.jsep.mjs',
  'ort-wasm-simd-threaded.asyncify.wasm',
  'ort-wasm-simd-threaded.asyncify.mjs',
  'ort-wasm-simd-threaded.jspi.wasm',
  'ort-wasm-simd-threaded.jspi.mjs',
].map((name) => ({
  src: join(root, 'node_modules', 'onnxruntime-web', 'dist', name),
  dest: join(WASM_DIR, name),
}));

async function existingSize(path) {
  try {
    return (await stat(path)).size;
  } catch {
    return -1;
  }
}

async function download({ url, dest, bytes }) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length !== bytes) {
    throw new Error(`size mismatch for ${url}: got ${buf.length}, expected ${bytes}`);
  }
  await mkdir(dirname(dest), { recursive: true });
  await writeFile(dest, buf);
}

let failed = 0;
for (const entry of MANIFEST) {
  if ((await existingSize(entry.dest)) === entry.bytes) {
    console.log(`[copy-kokoro-assets] ok (cached) ${entry.dest.replace(root, '')}`);
    continue;
  }
  try {
    process.stdout.write(`[copy-kokoro-assets] downloading ${entry.dest.replace(root, '')}…\n`);
    await download(entry);
    console.log(`[copy-kokoro-assets] ok ${entry.dest.replace(root, '')}`);
  } catch (err) {
    failed++;
    console.warn(`[copy-kokoro-assets] FAILED ${entry.dest.replace(root, '')} — ${err.message}`);
  }
}

for (const { src, dest } of WASM_FILES) {
  try {
    await mkdir(WASM_DIR, { recursive: true });
    await copyFile(src, dest);
    console.log(`[copy-kokoro-assets] ok ${dest.replace(root, '')}`);
  } catch (err) {
    failed++;
    console.warn(`[copy-kokoro-assets] FAILED ${dest.replace(root, '')} — ${err.message}`);
  }
}

if (failed > 0) {
  // A build without the model ships a broken tool — fail the build instead.
  console.error(
    `[copy-kokoro-assets] ${failed} asset(s) missing. The PDF to Speech tool needs them in public/kokoro/. Re-run with network access (downloads once, then cached).`,
  );
  process.exit(1);
}
console.log('[copy-kokoro-assets] public/kokoro/ ready');
