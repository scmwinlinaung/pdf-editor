import { getPdfLib, loadPdf } from '../core/pdfLib';
import { getPdfJs } from '../core/pdfjs';
import { renderPageToBlob } from '../render';
import { fileToUint8Array } from '../core/files';
import type { OutputFile, ToolContext } from '../types';

export type CompressMode = 'lossless' | 'light' | 'balanced' | 'strong';

export interface CompressOptions {
  mode: CompressMode;
  /** optional password if the input is protected (rasterize modes) */
  password?: string;
}

const PRESETS: Record<Exclude<CompressMode, 'lossless'>, { dpi: number; quality: number }> = {
  light: { dpi: 144, quality: 0.8 },
  balanced: { dpi: 120, quality: 0.6 },
  strong: { dpi: 96, quality: 0.4 },
};

export async function compressPdf({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as CompressOptions;
  const data = await fileToUint8Array(files[0]);
  const base = files[0].name.replace(/\.pdf$/i, '');

  if (opts.mode === 'lossless') {
    const doc = await loadPdf(data, opts.password || undefined);
    report({ percent: 60, label: 'Re-saving efficiently' });
    const bytes = await doc.save({ useObjectStreams: true });
    report({ percent: 100 });
    return [{ name: `${base}-compressed.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }) }];
  }

  // Rasterize: re-render every page at the preset resolution/quality and
  // rebuild the document around the JPEG images.
  const preset = PRESETS[opts.mode];
  const pdfjs = await getPdfJs();
  const { PDFDocument } = await getPdfLib();
  const loadingTask = pdfjs.getDocument({ data, password: opts.password || undefined });
  const renderDoc = await loadingTask.promise;
  const outDoc = await PDFDocument.create();
  const canvas = document.createElement('canvas');

  try {
    for (let i = 1; i <= renderDoc.numPages; i++) {
      signal.throwIfAborted();
      report({ percent: (i / renderDoc.numPages) * 95, label: `Compressing page ${i} of ${renderDoc.numPages}` });
      const page = await renderDoc.getPage(i);
      // viewport at scale 1 already accounts for page rotation
      const viewport = page.getViewport({ scale: 1 });
      const blob = await renderPageToBlob(page, {
        scale: preset.dpi / 72,
        canvas,
        type: 'image/jpeg',
        quality: preset.quality,
      });
      const jpg = await outDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      const newPage = outDoc.addPage([viewport.width, viewport.height]);
      newPage.drawImage(jpg, { x: 0, y: 0, width: viewport.width, height: viewport.height });
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }

  signal.throwIfAborted();
  report({ percent: 100, label: 'Saving' });
  const bytes = await outDoc.save();
  return [{ name: `${base}-compressed.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }) }];
}
