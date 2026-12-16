// App wiring for PDF → notebook import: owns pdfjs loading (worker paths,
// same-origin invariant) and File reading, then delegates to the package.

import { fileToUint8Array } from '../files';
import { getPdfJs } from '../pdf/pdfjs';
import { defaultNoteStore } from '../../../packages/ink-engine/src/web/noteStore';
import { importPdfAsNotebook as importPdfCore } from '../../../packages/ink-engine/src/pdf/importPdf';

/** Import a PDF File as a new notebook (app: pdfjs + IndexedDB store). */
export async function importPdfAsNotebook(file: File): Promise<string> {
  const bytes = await fileToUint8Array(file);
  const pdfjs = await getPdfJs();
  return importPdfCore(bytes, file.name, file.type, {
    store: defaultNoteStore,
    loadDocument: async (data) => {
      const loadingTask = pdfjs.getDocument({ data: data.slice(0) });
      const doc = await loadingTask.promise;
      return {
        numPages: doc.numPages,
        getPage: (i) => doc.getPage(i),
        destroy: () => loadingTask.destroy(),
      };
    },
  });
}
