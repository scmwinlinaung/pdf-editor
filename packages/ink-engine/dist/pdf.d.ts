import { j as PaperKind, c as NotePage, e as NoteStore } from './store-BY7mkCgr.js';

/** Greedy word-wrap to fit maxWidth pt (mirror of the annotate helper). */
declare function wrapLines(text: string, widthOf: (s: string) => number, maxWidth: number): string[];
interface ExportInput {
    paper: PaperKind;
    /** ruled writing lines on plain pages (matches the on-screen paper) */
    ruled?: boolean;
    pages: NotePage[];
    /** underlay PDF bytes loader (browser: IndexedDB asset; Node: fixtures) */
    loadUnderlayBytes?(assetId: string): Promise<Uint8Array | null>;
}
/** Flatten all pages (ink + shapes + text) onto blank or PDF-underlay pages. */
declare function exportNotebookToPdf(input: ExportInput): Promise<Blob>;

/** Pure: page aspects (h/w) from pdfjs viewport sizes (w,h at scale 1). */
declare function aspectsFromViewportSizes(sizes: Array<{
    width: number;
    height: number;
}>): number[];
/** Structural pdfjs document — a real PDFDocumentProxy satisfies it. */
interface UnderlayPdfDoc {
    numPages: number;
    getPage(i: number): Promise<{
        getViewport(o: {
            scale: number;
        }): {
            width: number;
            height: number;
        };
        cleanup?(): void;
    }>;
    destroy?(): Promise<void> | void;
}
interface ImportPdfDeps {
    store: NoteStore;
    /** load a pdfjs-style document from raw bytes (host owns worker setup) */
    loadDocument(data: Uint8Array): Promise<UnderlayPdfDoc>;
}
/**
 * Import PDF bytes as a new notebook: one page per PDF page with the page's
 * aspect and an underlay reference to the stored asset. Returns the id.
 */
declare function importPdfAsNotebook(bytes: Uint8Array, fileName: string, mime: string, deps: ImportPdfDeps): Promise<string>;

export { type ExportInput, type ImportPdfDeps, type UnderlayPdfDoc, aspectsFromViewportSizes, exportNotebookToPdf, importPdfAsNotebook, wrapLines };
