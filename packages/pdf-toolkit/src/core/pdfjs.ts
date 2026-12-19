// Lazy gateway to pdf.js (rendering only). The worker is self-hosted from
// public/ (copied from node_modules at prebuild) — same origin, no CDN.

import { assetUrls } from './assets';

type PdfJs = typeof import('pdfjs-dist');

let pdfjsPromise: Promise<PdfJs> | null = null;

export function getPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= import(
    // Node (smoke tests/CI on Node ≤ 24) MUST get the legacy build: the
    // modern build uses Promise.try, which Node 22-24 don't have, and its
    // fake-worker messaging crashes the suite (exit 7). Browsers get the
    // modern build.
    typeof window === 'undefined' ? 'pdfjs-dist/legacy/build/pdf.mjs' : 'pdfjs-dist'
  ).then((pdfjs) => {
    // Browser only — in Node (smoke tests) the bare string breaks pdfjs's
    // fake-worker resolution; keep the real worker path behind a window check.
    // scripts/smoke.mjs §29 (convert happy path) is the canary if this regresses.
    if (typeof window !== 'undefined') {
      pdfjs.GlobalWorkerOptions.workerSrc = assetUrls.pdfWorkerSrc();
    }
    return pdfjs as PdfJs;
  });
  return pdfjsPromise;
}
