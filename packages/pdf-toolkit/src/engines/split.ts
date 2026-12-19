import { getPdfLib, loadPdf } from '../core/pdfLib';
import { fileToUint8Array } from '../core/files';
import { parsePageRanges } from '../core/ranges';
import type { OutputFile, ToolContext } from '../types';

export interface SplitOptions {
  mode: 'ranges' | 'every';
  ranges: string;
}

const PDF_TYPE = 'application/pdf';

export async function splitPdf({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const { PDFDocument } = await getPdfLib();
  const file = files[0];
  const src = await loadPdf(await fileToUint8Array(file));
  const pageCount = src.getPageCount();
  const opts = options as unknown as SplitOptions;
  const base = file.name.replace(/\.pdf$/i, '');

  if (opts.mode === 'ranges') {
    const { pages, error } = parsePageRanges(opts.ranges ?? '', pageCount);
    if (error) throw new Error(error);
    report({ percent: 15, label: 'Extracting pages' });
    signal.throwIfAborted();
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, pages);
    for (const page of copied) out.addPage(page);
    const bytes = await out.save();
    report({ percent: 100 });
    return [{ name: `${base}-extracted.pdf`, blob: new Blob([bytes], { type: PDF_TYPE }) }];
  }

  // split every page into its own file
  const outputs: OutputFile[] = [];
  for (let i = 0; i < pageCount; i++) {
    signal.throwIfAborted();
    report({ percent: (i / pageCount) * 95, label: `Creating file ${i + 1} of ${pageCount}` });
    const out = await PDFDocument.create();
    const [page] = await out.copyPages(src, [i]);
    out.addPage(page);
    const bytes = await out.save();
    outputs.push({
      name: `${base}-page-${String(i + 1).padStart(3, '0')}.pdf`,
      blob: new Blob([bytes], { type: PDF_TYPE }),
    });
  }
  report({ percent: 100 });
  return outputs;
}
