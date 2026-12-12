// Copies the pdf.js worker into public/ so it is served from our own origin
// (part of the "your files never leave your device" story — no CDN requests).
// Runs automatically via the `predev` / `prebuild` npm hooks.
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const src = join(root, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs');
const dest = join(root, 'public', 'pdf.worker.min.mjs');

try {
  await mkdir(dirname(dest), { recursive: true });
  await copyFile(src, dest);
  console.log('[copy-pdf-worker] public/pdf.worker.min.mjs ready');
} catch (err) {
  console.warn('[copy-pdf-worker] skipped — pdfjs-dist worker not found:', err.message);
}
