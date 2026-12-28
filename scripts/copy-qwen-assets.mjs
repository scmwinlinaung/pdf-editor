// Downloads the self-hosted Qwen3-0.6B summarizer model into public/ai/ so
// the browser never touches a CDN — same reasoning as copy-kokoro-assets.mjs.
// This REPLACES the distilbart summarizer (public/summarizer/, now deleted):
// Qwen3-0.6B summarizes in every site language, and GitHub Pages' 1 GB cap
// only fits one model — so notes + the Summarize PDF tool share it.
//
// Only the WebGPU variant (model_q4f16.onnx) ships: browsers without WebGPU
// get a clear "browser not supported" notice instead of a second 617 MB wasm
// file. Runs via the `assets` chain (predev/prebuild/pretest).
import { copyFile, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

const REVISION = '79346d370dfae34801d26993fda9ae2372900fd0';
const HF_BASE = `https://huggingface.co/onnx-community/Qwen3-0.6B-ONNX/resolve/${REVISION}`;

// env.localModelPath + model id must match src/lib/ai/qwen.ts.
const MODEL_DIR = join(root, 'public', 'ai', 'models', 'onnx-community', 'Qwen3-0.6B-ONNX');

// exact bytes at the pinned revision — a size mismatch forces a re-download
const MANIFEST = [
  { url: `${HF_BASE}/config.json`, dest: join(MODEL_DIR, 'config.json'), bytes: 912 },
  { url: `${HF_BASE}/generation_config.json`, dest: join(MODEL_DIR, 'generation_config.json'), bytes: 219 },
  { url: `${HF_BASE}/tokenizer_config.json`, dest: join(MODEL_DIR, 'tokenizer_config.json'), bytes: 10369 },
  { url: `${HF_BASE}/tokenizer.json`, dest: join(MODEL_DIR, 'tokenizer.json'), bytes: 9117040 },
  { url: `${HF_BASE}/special_tokens_map.json`, dest: join(MODEL_DIR, 'special_tokens_map.json'), bytes: 613 },
  { url: `${HF_BASE}/added_tokens.json`, dest: join(MODEL_DIR, 'added_tokens.json'), bytes: 707 },
  { url: `${HF_BASE}/vocab.json`, dest: join(MODEL_DIR, 'vocab.json'), bytes: 2776833 },
  { url: `${HF_BASE}/merges.txt`, dest: join(MODEL_DIR, 'merges.txt'), bytes: 1671853 },
  { url: `${HF_BASE}/chat_template.jinja`, dest: join(MODEL_DIR, 'chat_template.jinja'), bytes: 4116 },
  {
    url: `${HF_BASE}/onnx/model_q4f16.onnx`,
    dest: join(MODEL_DIR, 'onnx', 'model_q4f16.onnx'),
    bytes: 569789750,
  },
];

// the distilbart dir this model replaces — drop it so a local `out/` build
// can't re-ship 274 MB the site no longer uses (whisper is NOT stale — the
// speech-to-pdf ASR tool still serves it from /whisper/)
const STALE_DIRS = [join(root, 'public', 'summarizer')];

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
    console.log(`[copy-qwen-assets] ok (cached) ${entry.dest.replace(root, '')}`);
    continue;
  }
  try {
    process.stdout.write(`[copy-qwen-assets] downloading ${entry.dest.replace(root, '')}…\n`);
    await download(entry);
    console.log(`[copy-qwen-assets] ok ${entry.dest.replace(root, '')}`);
  } catch (err) {
    failed++;
    console.warn(`[copy-qwen-assets] FAILED ${entry.dest.replace(root, '')} — ${err.message}`);
  }
}

for (const dir of STALE_DIRS) {
  await rm(dir, { recursive: true, force: true });
  console.log(`[copy-qwen-assets] removed stale ${dir.replace(root, '')}`);
}

if (failed > 0) {
  // A build without the model ships a broken summarizer — fail the build.
  console.error(
    `[copy-qwen-assets] ${failed} asset(s) missing. The Summarize tool and notes summary need them in public/ai/. Re-run with network access (downloads once, then cached).`,
  );
  process.exit(1);
}
console.log('[copy-qwen-assets] public/ai/ ready');
