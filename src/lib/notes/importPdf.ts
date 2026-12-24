// App wiring for PDF → notebook import: owns pdfjs loading (worker paths,
// same-origin invariant) and File reading, then delegates to the package.

import { fileToUint8Array } from '../files';
import { getPdfJs } from '../pdf/pdfjs';
import { defaultNoteStore, putAsset } from '../../../packages/ink-engine/src/web/noteStore';
import { importPdfAsNotebook as importPdfCore, aspectsFromViewportSizes, type UnderlayPdfDoc } from '../../../packages/ink-engine/src/pdf/importPdf';
import { openImageAsNotebook } from '../../../packages/ink-engine/src/pdf/convenience';
import { createPage, newId, type NotePage } from '@winlinaung/ink-engine/core';

/** Shared pdfjs document loader (worker paths, same-origin invariant). */
async function loadUnderlayDoc(data: Uint8Array): Promise<UnderlayPdfDoc> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: data.slice(0) });
  const doc = await loadingTask.promise;
  return {
    numPages: doc.numPages,
    getPage: (i) => doc.getPage(i),
    destroy: () => loadingTask.destroy(),
  };
}

/** Import a PDF File as a new notebook (app: pdfjs + IndexedDB store). */
export async function importPdfAsNotebook(file: File): Promise<string> {
  const bytes = await fileToUint8Array(file);
  return importPdfCore(bytes, file.name, file.type, {
    store: defaultNoteStore,
    loadDocument: loadUnderlayDoc,
  });
}

/**
 * Append a PDF File's pages to an EXISTING notebook as underlay pages
 * (editor toolbar's insert flow). Writes the pdf asset + pages to the store
 * and returns the prepared pages IN ORDER — the caller hands them to
 * doc.addPages() so the live hook state picks them up. Throws if pdfjs
 * fails to open the file.
 */
export async function preparePdfPages(file: File, notebookId: string): Promise<NotePage[]> {
  const bytes = await fileToUint8Array(file);
  const doc = await loadUnderlayDoc(bytes.slice(0));
  try {
    const sizes: Array<{ width: number; height: number }> = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      sizes.push({ width: base.width, height: base.height });
      page.cleanup?.();
    }
    const aspects = aspectsFromViewportSizes(sizes);
    const assetId = `pdf-${newId()}`;
    const pages = aspects.map((aspect, i) => {
      const page = createPage(notebookId, i, aspect);
      page.underlay = { assetId, pageIndex: i };
      return page;
    });
    await putAsset({
      id: assetId,
      notebookId,
      kind: 'pdf',
      mime: file.type || 'application/pdf',
      blob: new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
      createdAt: Date.now(),
    });
    return pages;
  } finally {
    await doc.destroy?.();
  }
}

/** Import an image File (PNG/JPEG; browsers re-encode WEBP etc.) as a new one-page notebook. */
export async function importImageAsNotebook(file: File): Promise<string> {
  const bytes = await fileToUint8Array(file);
  const { notebookId } = await openImageAsNotebook(defaultNoteStore, bytes, { fileName: file.name, mime: file.type });
  return notebookId;
}

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp|heic)$/i;

/** Route an import File to the PDF or image path. */
export function isImageImport(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXT.test(file.name);
}
