// Downloads the self-hosted handwriting-recognition assets
// (Xenova/trocr-small-handwritten, q8 ≈ 64 MB) into public/trocr/ so the
// browser never touches a CDN — same pattern as copy-summarizer-assets.mjs
// (weights are not on npm → pinned HF download at build time; visitors
// fetch them from this site).
// Runs via the `predev` / `prebuild` / `pretest` hooks through `npm run assets`.
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

const REVISION = '02bea33ca09a70e2e2d91140a7e6e1a729606a5b';
const HF_BASE = `https://huggingface.co/Xenova/trocr-small-handwritten/resolve/${REVISION}`;

// Must mirror env.localModelPath + model id (see src/lib/notes/handwritingModel.ts).
const MODEL_DIR = join(root, 'public', 'trocr', 'models', 'Xenova', 'trocr-small-handwritten');

const MANIFEST = [
  // small config/tokenizer files (all fetched by transformers.js; the
  // preprocessor config is the image side of the image-to-text pipeline)
  { url: `${HF_BASE}/config.json`, bytes: 4515 },
  { url: `${HF_BASE}/generation_config.json`, bytes: 185 },
  { url: `${HF_BASE}/preprocessor_config.json`, bytes: 465 },
  { url: `${HF_BASE}/quantize_config.json`, bytes: 3198 },
  { url: `${HF_BASE}/sentencepiece.bpe.model`, bytes: 1356293 },
  { url: `${HF_BASE}/special_tokens_map.json`, bytes: 279 },
  { url: `${HF_BASE}/tokenizer.json`, bytes: 4494727 },
  { url: `${HF_BASE}/tokenizer_config.json`, bytes: 471 },
  // q8 weights (dtype 'q8' → *_quantized suffix; decoder must be the merged variant)
  { url: `${HF_BASE}/onnx/encoder_model_quantized.onnx`, bytes: 23082942 },
  { url: `${HF_BASE}/onnx/decoder_model_merged_quantized.onnx`, bytes: 40527613 },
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
    console.log(`[copy-trocr-assets] ok (cached) ${entry.dest.replace(root, '')}`);
    continue;
  }
  try {
    process.stdout.write(`[copy-trocr-assets] downloading ${entry.dest.replace(root, '')}…\n`);
    const res = await fetch(entry.url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length !== entry.bytes) {
      throw new Error(`size mismatch: got ${buf.length}, expected ${entry.bytes}`);
    }
    await mkdir(dirname(entry.dest), { recursive: true });
    await writeFile(entry.dest, buf);
    console.log(`[copy-trocr-assets] ok ${entry.dest.replace(root, '')}`);
  } catch (err) {
    failed++;
    console.warn(`[copy-trocr-assets] FAILED ${entry.dest.replace(root, '')} — ${err.message}`);
  }
}

if (failed > 0) {
  console.error(
    `[copy-trocr-assets] ${failed} asset(s) missing. Handwriting recognition needs them in public/trocr/. Re-run with network access (downloads once, then cached).`,
  );
  process.exit(1);
}
console.log('[copy-trocr-assets] public/trocr/ ready');
