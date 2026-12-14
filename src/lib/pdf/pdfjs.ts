// Lazy gateway to pdf.js (rendering only). The worker is self-hosted from
// public/ (copied from node_modules at prebuild) — same origin, no CDN.

type PdfJs = typeof import('pdfjs-dist');

let pdfjsPromise: Promise<PdfJs> | null = null;

export function getPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= import('pdfjs-dist').then((pdfjs) => {
    // Browser only — in Node (smoke tests) the bare string breaks pdfjs's
    // fake-worker resolution; keep the real worker path behind a window check.
    // scripts/smoke.mjs §29 (convert happy path) is the canary if this regresses.
    if (typeof window !== 'undefined') {
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    }
    return pdfjs;
  });
  return pdfjsPromise;
}
