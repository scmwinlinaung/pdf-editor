// PDF → notebook import. Creates a notebook whose pages back onto the PDF's
// pages (annotation underlay). Browser-only (pdfjs + IndexedDB); the aspect
// math is a separate pure helper so smoke tests exercise it.

import { getPdfJs } from '../pdf/pdfjs';
import { fileToUint8Array } from '../files';
import { createNotebook, createPage, type NotePage } from './model';
import { putAsset, putNotebook, putPages } from './store';

/** Pure: page aspects (h/w) from pdfjs viewport sizes (w,h at scale 1). */
export function aspectsFromViewportSizes(sizes: Array<{ width: number; height: number }>): number[] {
  return sizes.map(({ width, height }) => (width > 0 ? height / width : 1.4142));
}

/**
 * Import a PDF file as a new notebook: one page per PDF page with the page's
 * aspect and an underlay reference to the stored asset. Returns the id.
 */
export async function importPdfAsNotebook(file: File): Promise<string> {
  const bytes = await fileToUint8Array(file);
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: bytes.slice(0) });
  const doc = await loadingTask.promise;
  try {
    const sizes: Array<{ width: number; height: number }> = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      sizes.push({ width: base.width, height: base.height });
      page.cleanup();
    }
    const aspects = aspectsFromViewportSizes(sizes);
    const baseName = file.name.replace(/\.pdf$/i, '') || 'Imported PDF';
    const nb = createNotebook(baseName, 'a4');
    const assetId = `pdf-${nb.id}`;
    const pages: NotePage[] = aspects.map((aspect, i) => {
      const page = createPage(nb.id, i, aspect);
      page.underlay = { assetId, pageIndex: i };
      return page;
    });
    nb.pageCount = pages.length;
    await putNotebook(nb);
    await putAsset({
      id: assetId,
      notebookId: nb.id,
      kind: 'pdf',
      mime: file.type || 'application/pdf',
      blob: new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
      createdAt: Date.now(),
    });
    await putPages(pages);
    return nb.id;
  } finally {
    void loadingTask.destroy();
  }
}
