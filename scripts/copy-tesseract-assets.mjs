// Copies the tesseract.js OCR engine assets into public/ so they are served
// from our own origin — no CDN requests (part of the "your files never leave
// your device" story). Runs via the `predev` / `prebuild` / `pretest` hooks.
import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const destDir = join(root, 'public', 'tesseract');
const langDir = join(destDir, 'lang');

async function safe(label, fn) {
  try {
    await fn();
    return true;
  } catch (err) {
    console.warn(`[copy-tesseract-assets] ${label} skipped —`, err.message);
    return false;
  }
}

const results = await Promise.all([
  safe('worker', async () => {
    await mkdir(destDir, { recursive: true });
    await copyFile(
      join(root, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js'),
      join(destDir, 'worker.min.js'),
    );
  }),
  safe('core', async () => {
    await mkdir(destDir, { recursive: true });
    const coreDir = join(root, 'node_modules', 'tesseract.js-core');
    // glob all tesseract-core*.wasm.js — v7 ships 6 variants and the worker
    // picks one based on device SIMD support, so every file must be present
    const files = (await readdir(coreDir)).filter((f) => /^tesseract-core.*\.wasm\.js$/.test(f));
    if (files.length === 0) throw new Error('no tesseract-core*.wasm.js found');
    await Promise.all(files.map((f) => copyFile(join(coreDir, f), join(destDir, f))));
  }),
  safe('lang data', async () => {
    await mkdir(langDir, { recursive: true });
    // eng for handwriting/Latin, mya so notes OCR can read printed Burmese
    // (the notes ocrQueue retries mya when the eng read looks weak)
    await copyFile(
      join(root, 'node_modules', '@tesseract.js-data', 'eng', '4.0.0_best_int', 'eng.traineddata.gz'),
      join(langDir, 'eng.traineddata.gz'),
    );
    await copyFile(
      join(root, 'node_modules', '@tesseract.js-data', 'mya', '4.0.0_best_int', 'mya.traineddata.gz'),
      join(langDir, 'mya.traineddata.gz'),
    );
  }),
]);

if (results.every(Boolean)) {
  console.log('[copy-tesseract-assets] public/tesseract/ ready');
}
