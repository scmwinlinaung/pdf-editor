import { getPdfLib } from '../core/pdfLib';
import { fileExtension, fileToUint8Array } from '../core/files';
import type { OutputFile, ToolContext } from '../types';

export type PageSizeChoice = 'A4' | 'LETTER' | 'FIT';

export interface JpgToPdfOptions {
  pageSize: PageSizeChoice;
  /** margin in pt for A4/Letter (0–72) */
  margin: number;
}

const PAGE_SIZES: Record<'A4' | 'LETTER', [number, number]> = {
  A4: [595.28, 841.89],
  LETTER: [612, 792],
};

const PX_TO_PT = 72 / 96; // assume 96 DPI CSS pixels for fit-to-image mode

export async function jpgToPdf({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const { PDFDocument } = await getPdfLib();
  const opts = options as unknown as JpgToPdfOptions;
  const doc = await PDFDocument.create();

  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    report({ percent: ((i + 1) / files.length) * 90, label: `Adding ${file.name} (${i + 1}/${files.length})` });

    const bytes = await fileToUint8Array(file);
    const ext = fileExtension(file.name);
    let image;
    if (ext === '.png') {
      image = await doc.embedPng(bytes);
    } else if (ext === '.jpg' || ext === '.jpeg') {
      image = await doc.embedJpg(bytes);
    } else {
      throw new Error(`"${file.name}" is not a JPG or PNG image`);
    }

    if (opts.pageSize === 'FIT') {
      const page = doc.addPage([image.width * PX_TO_PT, image.height * PX_TO_PT]);
      page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
    } else {
      const [w, h] = PAGE_SIZES[opts.pageSize];
      const landscape = image.width > image.height;
      const pageW = landscape ? Math.max(w, h) : Math.min(w, h);
      const pageH = landscape ? Math.min(w, h) : Math.max(w, h);
      const page = doc.addPage([pageW, pageH]);
      const margin = Math.min(opts.margin, Math.min(pageW, pageH) / 4);
      const availW = pageW - margin * 2;
      const availH = pageH - margin * 2;
      const scale = Math.min(availW / image.width, availH / image.height);
      const drawW = image.width * scale;
      const drawH = image.height * scale;
      page.drawImage(image, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }

  signal.throwIfAborted();
  report({ percent: 100, label: 'Saving PDF' });
  const out = await doc.save();
  return [{ name: 'images.pdf', blob: new Blob([out], { type: 'application/pdf' }) }];
}
