// Downloads the self-hosted summarization assets (Xenova/distilbart-cnn-6-6,
// q8) into public/summarizer/ so the browser never touches a CDN — same
// pattern as copy-whisper-assets.mjs (weights are not on npm → pinned HF
// download at build time; visitors fetch them from this site).
// Runs via the `predev` / `prebuild` / `pretest` hooks through `npm run assets`.
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

const REVISION = '6b476295a3cf27d5b20e8c8b847a54ab8e5d0df9';
const HF_BASE = `https://huggingface.co/Xenova/distilbart-cnn-6-6/resolve/${REVISION}`;

// Must mirror env.localModelPath + model id (see src/lib/notes/summarizeModel.ts).
const MODEL_DIR = join(root, 'public', 'summarizer', 'models', 'Xenova', 'distilbart-cnn-6-6');

const MANIFEST = [
  // small config/tokenizer files (all fetched by transformers.js)
  { url: `${HF_BASE}/config.json`, bytes: 1852 },
  { url: `${HF_BASE}/generation_config.json`, bytes: 363 },
  { url: `${HF_BASE}/quantize_config.json`, bytes: 3108 },
  { url: `${HF_BASE}/special_tokens_map.json`, bytes: 957 },
  { url: `${HF_BASE}/tokenizer.json`, bytes: 2108614 },
  { url: `${HF_BASE}/tokenizer_config.json`, bytes: 1335 },
  { url: `${HF_BASE}/merges.txt`, bytes: 456318 },
  { url: `${HF_BASE}/vocab.json`, bytes: 798293 },
  // q8 weights (dtype 'q8' → *_quantized suffix; decoder must be the merged variant)
  { url: `${HF_BASE}/onnx/encoder_model_quantized.onnx`, bytes: 128819737 },
  { url: `${HF_BASE}/onnx/decoder_model_merged_quantized.onnx`, bytes: 155102167 },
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
    console.log(`[copy-summarizer-assets] ok (cached) ${entry.dest.replace(root, '')}`);
    continue;
  }
  try {
    process.stdout.write(`[copy-summarizer-assets] downloading ${entry.dest.replace(root, '')}…\n`);
    const res = await fetch(entry.url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length !== entry.bytes) {
      throw new Error(`size mismatch: got ${buf.length}, expected ${entry.bytes}`);
    }
    await mkdir(dirname(entry.dest), { recursive: true });
    await writeFile(entry.dest, buf);
    console.log(`[copy-summarizer-assets] ok ${entry.dest.replace(root, '')}`);
  } catch (err) {
    failed++;
    console.warn(`[copy-summarizer-assets] FAILED ${entry.dest.replace(root, '')} — ${err.message}`);
  }
}

if (failed > 0) {
  console.error(
    `[copy-summarizer-assets] ${failed} asset(s) missing. The notes AI summary needs them in public/summarizer/. Re-run with network access (downloads once, then cached).`,
  );
  process.exit(1);
}
console.log('[copy-summarizer-assets] public/summarizer/ ready');
