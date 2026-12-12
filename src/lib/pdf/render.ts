import type { PDFPageProxy } from 'pdfjs-dist';

export interface RenderOptions {
  /** CSS-px scale factor multiplier: 1 = 72 DPI */
  scale: number;
  /** reuse a canvas across sequential renders to limit memory churn */
  canvas?: HTMLCanvasElement;
}

/** Render one PDF page into a canvas at the given scale. */
export async function renderPageToCanvas(page: PDFPageProxy, opts: RenderOptions): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale: opts.scale });
  const canvas = opts.canvas ?? document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported in this browser');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  return canvas;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/jpeg',
  quality = 0.9,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Failed to encode canvas image'))),
      type,
      quality,
    );
  });
}

/** Render a page directly to an image blob. */
export async function renderPageToBlob(
  page: PDFPageProxy,
  opts: RenderOptions & { type?: string; quality?: number },
): Promise<Blob> {
  const canvas = await renderPageToCanvas(page, opts);
  return canvasToBlob(canvas, opts.type ?? 'image/jpeg', opts.quality ?? 0.9);
}
