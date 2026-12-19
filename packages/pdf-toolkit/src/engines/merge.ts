import { getPdfLib, loadPdf } from '../core/pdfLib';
import { fileToUint8Array } from '../core/files';
import type { OutputFile, ToolContext } from '../types';

export async function mergePdfs({ files, report, signal }: ToolContext): Promise<OutputFile[]> {
  const { PDFDocument } = await getPdfLib();
  const outDoc = await PDFDocument.create();
  const total = files.length;

  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    report({ percent: (i / total) * 90, label: `Adding ${file.name} (${i + 1}/${total})` });
    const src = await loadPdf(await fileToUint8Array(file));
    const pages = await outDoc.copyPages(src, src.getPageIndices());
    for (const page of pages) outDoc.addPage(page);
  }

  signal.throwIfAborted();
  report({ percent: 95, label: 'Building final document' });
  const bytes = await outDoc.save();
  report({ percent: 100 });
  return [{ name: 'merged.pdf', blob: new Blob([bytes], { type: 'application/pdf' }) }];
}
