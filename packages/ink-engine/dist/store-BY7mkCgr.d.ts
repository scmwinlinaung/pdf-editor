declare const NOTE_SCHEMA_VERSION = 1;
interface StrokePoint {
    /** fraction of page width (0..1) */
    x: number;
    /** fraction of page height (0..1) */
    y: number;
    /** pressure 0..1 at this sample (absent on older records) */
    p?: number;
}
type InkKind = 'pen' | 'highlighter';
interface NoteStroke {
    id: string;
    kind: InkKind;
    /** hex color */
    color: string;
    /** base stroke width as a fraction of page width */
    widthFrac: number;
    points: StrokePoint[];
    /** per-point rendered width (fraction of page width), aligned 1:1 with
     * points — captures pressure/velocity taper for faithful PDF burn. */
    widths?: number[];
    /** audio link — present only when captured while a recording was active */
    audioId?: string;
    /** ms offsets into that recording's timeline */
    t0?: number;
    t1?: number;
}
interface NoteTextItem {
    id: string;
    /** top-left anchor, fractions */
    x: number;
    y: number;
    /** wrap width (fraction of page width) */
    wFrac?: number;
    /** font size as a fraction of page width */
    fontSizeFrac: number;
    color: string;
    text: string;
    /** opaque backdrop under the text (white-out) */
    backgroundColor?: string;
}
type ShapeKind = 'line' | 'rect' | 'ellipse';
interface NoteShapeItem {
    id: string;
    kind: ShapeKind;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    color: string;
    widthFrac: number;
    /** fill color; absent = outline only */
    fill?: string;
}
/** Imported PDF page backing this note page. */
interface NoteUnderlay {
    /** assets-store id of the imported PDF */
    assetId: string;
    /** 0-based page index inside that PDF */
    pageIndex: number;
}
type PaperKind = 'a4' | 'letter' | 'square';
/** height/width aspect of a page (h/w). */
declare const PAPER_ASPECTS: Record<PaperKind, number>;
interface NotePage {
    id: string;
    notebookId: string;
    order: number;
    /** h/w for blank pages; derived from the PDF viewport for underlay pages */
    aspect: number;
    strokes: NoteStroke[];
    texts: NoteTextItem[];
    shapes: NoteShapeItem[];
    underlay?: NoteUnderlay;
    /** handwriting OCR cache, valid while ocr.rev === rev */
    ocr?: {
        text: string;
        rev: number;
        doneAt: number;
    };
    /** bumped on every content mutation — OCR cache key + sync dirty detection */
    rev: number;
    /** epoch ms — sync ordering */
    updatedAt: number;
}
interface NoteNotebook {
    id: string;
    /** NOTE_SCHEMA_VERSION at last write — record-level migration hook */
    v: number;
    name: string;
    createdAt: number;
    /** epoch ms — library sort + sync ordering */
    updatedAt: number;
    paper: PaperKind;
    /** ruled writing lines on plain pages (underlay PDF pages stay untouched) */
    ruled: boolean;
    pageCount: number;
    /** assets-store id of the cover JPEG */
    thumbAssetId?: string;
    audioIds: string[];
}
type AssetKind = 'pdf' | 'audio' | 'thumb';
interface AssetRecord {
    id: string;
    notebookId: string;
    kind: AssetKind;
    mime: string;
    blob: Blob;
    createdAt: number;
}
/** Per-notebook sync bookkeeping (src/lib/notes/sync/). Created with DB v1. */
interface SyncMetaRecord {
    notebookId: string;
    /** notebook watermark at last successful push */
    lastSyncedRev: number;
    lastSyncedAt: number;
    driveFileId?: string;
    dirty: boolean;
}
declare function newId(): string;
declare function createNotebook(name: string, paper?: PaperKind, ruled?: boolean): NoteNotebook;
declare function createPage(notebookId: string, order: number, aspect: number): NotePage;
declare function clonePage(page: NotePage): NotePage;
/** Normalize a raw IndexedDB record into a NoteNotebook, filling defaults and
 * dropping unknown fields so older records keep working across app updates. */
declare function migrateNotebook(raw: unknown): NoteNotebook | null;
/** Normalize a raw page record. Returns null for unrecoverable records. */
declare function migratePage(raw: unknown): NotePage | null;

interface NoteStore {
    listNotebooks(): Promise<NoteNotebook[]>;
    getNotebook(id: string): Promise<NoteNotebook | null>;
    putNotebook(nb: NoteNotebook): Promise<void>;
    /** deletes a notebook plus its pages and assets (cascade) */
    deleteNotebookCascade(id: string): Promise<void>;
    /** pages of a notebook, sorted by page order */
    listPages(notebookId: string): Promise<NotePage[]>;
    putPage(page: NotePage): Promise<void>;
    putPages(pages: NotePage[]): Promise<void>;
    deletePage(pageId: string): Promise<void>;
    /** immutable binary assets (PDF underlays, audio recordings, thumbnails) */
    putAsset(rec: AssetRecord): Promise<void>;
    getAsset(id: string): Promise<AssetRecord | null>;
    deleteAssets(ids: string[]): Promise<void>;
    /** rough storage pressure, when the platform can estimate it */
    storageUsage(): Promise<{
        usage: number;
        quota: number;
    } | null>;
}
interface PageSaver {
    /** schedule a page write; the latest version always wins */
    schedule(page: NotePage): void;
    /** write immediately (page switch / editor close / pagehide) */
    flush(): Promise<void>;
}
/** Debounced page writer — pure (setTimeout), platform-free. The writer is
 * injected: web hosts pass their IndexedDB putPage, tests an in-memory
 * collector, React Native hosts their adapter. */
declare function createPageSaver(delayMs: number | undefined, write: (page: NotePage) => Promise<void>): PageSaver;

export { type AssetKind as A, type InkKind as I, NOTE_SCHEMA_VERSION as N, PAPER_ASPECTS as P, type ShapeKind as S, type AssetRecord as a, type NoteNotebook as b, type NotePage as c, type NoteShapeItem as d, type NoteStore as e, type NoteStroke as f, type NoteTextItem as g, type NoteUnderlay as h, type PageSaver as i, type PaperKind as j, type StrokePoint as k, type SyncMetaRecord as l, clonePage as m, createNotebook as n, createPage as o, createPageSaver as p, migrateNotebook as q, migratePage as r, newId as s };
