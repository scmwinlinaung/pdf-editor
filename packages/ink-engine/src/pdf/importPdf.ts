// PDF → notebook import. Creates a notebook whose pages back onto the PDF's
// pages (annotation underlay). The pdfjs-style document loader is INJECTED
// (web hosts pass pdf.js with their own worker setup; native hosts their
// renderer) so this module stays DOM-free. The aspect math is a separate
// pure helper so smoke tests exercise it.

import { createNotebook, createPage, type NotePage, type NoteStore } from '../core';

/** Pure: page aspects (h/w) from pdfjs viewport sizes (w,h at scale 1). */
export function aspectsFromViewportSizes(sizes: Array<{ width: number; height: number }>): number[] {
  return sizes.map(({ width, height }) => (width > 0 ? height / width : 1.4142));
}

/** Structural pdfjs document — a real PDFDocumentProxy satisfies it. */
export interface UnderlayPdfDoc {
  numPages: number;
  getPage(i: number): Promise<{
    getViewport(o: { scale: number }): { width: number; height: number };
    cleanup?(): void;
  }>;
  destroy?(): Promise<void> | void;
}

export interface ImportPdfDeps {
  store: NoteStore;
  /** load a pdfjs-style document from raw bytes (host owns worker setup) */
  loadDocument(data: Uint8Array): Promise<UnderlayPdfDoc>;
}

/**
 * Import PDF bytes as a new notebook: one page per PDF page with the page's
 * aspect and an underlay reference to the stored asset. Returns the id.
 */
export async function importPdfAsNotebook(
  bytes: Uint8Array,
  fileName: string,
  mime: string,
  deps: ImportPdfDeps,
): Promise<string> {
  const { store, loadDocument } = deps;
  const doc = await loadDocument(bytes.slice(0));
  try {
    const sizes: Array<{ width: number; height: number }> = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      sizes.push({ width: base.width, height: base.height });
      page.cleanup?.();
    }
    const aspects = aspectsFromViewportSizes(sizes);
    const baseName = fileName.replace(/\.pdf$/i, '') || 'Imported PDF';
    const nb = createNotebook(baseName, 'a4');
    const assetId = `pdf-${nb.id}`;
    const pages: NotePage[] = aspects.map((aspect, i) => {
      const page = createPage(nb.id, i, aspect);
      page.underlay = { assetId, pageIndex: i };
      return page;
    });
    nb.pageCount = pages.length;
    await store.putNotebook(nb);
    await store.putAsset({
      id: assetId,
      notebookId: nb.id,
      kind: 'pdf',
      mime: mime || 'application/pdf',
      blob: new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
      createdAt: Date.now(),
    });
    await store.putPages(pages);
    return nb.id;
  } finally {
    await doc.destroy?.();
  }
}
