import { getPdfJs } from '../core/pdfjs';
import { renderPageToBlob } from '../render';
import { fileToUint8Array } from '../core/files';
import type { OutputFile, ToolContext } from '../types';

export interface PdfToJpgOptions {
  format: 'image/jpeg' | 'image/png';
  dpi: 72 | 150 | 300;
  quality: number;
}

export async function pdfToImages({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as PdfToJpgOptions;
  const pdfjs = await getPdfJs();
  const data = await fileToUint8Array(files[0]);
  const loadingTask = pdfjs.getDocument({ data });
  const doc = await loadingTask.promise;
  const ext = opts.format === 'image/png' ? 'png' : 'jpg';
  const base = files[0].name.replace(/\.pdf$/i, '');
  const scale = opts.dpi / 72;

  const canvas = document.createElement('canvas');
  const outputs: OutputFile[] = [];

  try {
    for (let i = 1; i <= doc.numPages; i++) {
      signal.throwIfAborted();
      report({ percent: (i / doc.numPages) * 95, label: `Rendering page ${i} of ${doc.numPages}` });
      const page = await doc.getPage(i);
      const blob = await renderPageToBlob(page, {
        scale,
        canvas,
        type: opts.format,
        quality: opts.quality,
      });
      page.cleanup();
      outputs.push({
        name: `${base}-page-${String(i).padStart(3, '0')}.${ext}`,
        blob,
      });
    }
  } finally {
    await loadingTask.destroy();
  }
  report({ percent: 100 });
  return outputs;
}
