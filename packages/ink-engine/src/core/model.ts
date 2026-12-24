// Notes document model — notebooks → pages → strokes/texts/shapes.
// Geometry is stored in page fractions (0..1, top-left origin) so items
// survive window resizes and zoom, mirroring the annotate.ts convention.
// Sync-ready from day one: stable ids, updatedAt, rev, per-notebook
// SyncMetaRecord (src/lib/notes/sync/).

export const NOTE_SCHEMA_VERSION = 1;

export interface StrokePoint {
  /** fraction of page width (0..1) */
  x: number;
  /** fraction of page height (0..1) */
  y: number;
  /** pressure 0..1 at this sample (absent on older records) */
  p?: number;
}

export type InkKind = 'pen' | 'highlighter';

export interface NoteStroke {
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

export interface NoteTextItem {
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

export type ShapeKind = 'line' | 'rect' | 'ellipse';

export interface NoteShapeItem {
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

/** Raster image placed on a note page (photo/screenshot insert). */
export interface NoteImageItem {
  id: string;
  /** assets-store row holding the bitmap blob (kind 'image') */
  assetId: string;
  /** top-left anchor, fractions */
  x: number;
  y: number;
  /** width as a fraction of page width — height follows via aspect */
  wFrac: number;
  /** natural bitmap w/h — resize stays aspect-locked even before load */
  aspect: number;
}

/** Imported PDF page backing this note page. */
export interface NoteUnderlay {
  /** assets-store id of the imported PDF */
  assetId: string;
  /** 0-based page index inside that PDF */
  pageIndex: number;
}

export type PaperKind = 'a4' | 'letter' | 'square';

/** height/width aspect of a page (h/w). */
export const PAPER_ASPECTS: Record<PaperKind, number> = {
  a4: 1.4142,
  letter: 1.2941,
  square: 1,
};

export interface NotePage {
  id: string;
  notebookId: string;
  order: number;
  /** h/w for blank pages; derived from the PDF viewport for underlay pages */
  aspect: number;
  strokes: NoteStroke[];
  texts: NoteTextItem[];
  shapes: NoteShapeItem[];
  images: NoteImageItem[];
  underlay?: NoteUnderlay;
  /** handwriting OCR cache, valid while ocr.rev === rev */
  ocr?: { text: string; rev: number; doneAt: number };
  /** bumped on every content mutation — OCR cache key + sync dirty detection */
  rev: number;
  /** epoch ms — sync ordering */
  updatedAt: number;
}

export interface NoteNotebook {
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
  /** id of the NoteFolder this notebook lives in; absent = library root */
  folderId?: string;
}

/** A library folder. Single-level (v1): folders mirror 1:1 as subfolders of
 * the Drive backup root, and Drive mirroring is NAME-keyed because
 * cross-device restore mints fresh notebook ids. */
export interface NoteFolder {
  id: string;
  /** FOLDER_SCHEMA_VERSION at last write — record-level migration hook */
  v: number;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** Drive file id of the mirrored subfolder, once ensured */
  driveFileId?: string;
  /** subfolder name as last materialized on Drive — a local rename leaves
   * this stale, which is the reconcile sweep's rename signal */
  driveName?: string;
}

export const FOLDER_SCHEMA_VERSION = 1;

export type AssetKind = 'pdf' | 'audio' | 'thumb' | 'image';

export interface AssetRecord {
  id: string;
  notebookId: string;
  kind: AssetKind;
  mime: string;
  blob: Blob;
  createdAt: number;
}

/** Per-notebook sync bookkeeping (src/lib/notes/sync/). Created with DB v1. */
export interface SyncMetaRecord {
  notebookId: string;
  /** notebook watermark at last successful push */
  lastSyncedRev: number;
  lastSyncedAt: number;
  driveFileId?: string;
  dirty: boolean;
}

// ---------------------------------------------------------------------------
// Factories + normalization
// ---------------------------------------------------------------------------

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // structured fallback (old Safari) — enough entropy for note ids
  return `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createNotebook(name: string, paper: PaperKind = 'a4', ruled = true): NoteNotebook {
  const now = Date.now();
  return {
    id: newId(),
    v: NOTE_SCHEMA_VERSION,
    name: name.trim() || 'Untitled note',
    createdAt: now,
    updatedAt: now,
    paper,
    ruled,
    pageCount: 0,
    audioIds: [],
  };
}

export function createFolder(name: string): NoteFolder {
  const now = Date.now();
  return {
    id: newId(),
    v: FOLDER_SCHEMA_VERSION,
    name: name.trim() || 'New folder',
    createdAt: now,
    updatedAt: now,
  };
}

export function createPage(notebookId: string, order: number, aspect: number): NotePage {
  return {
    id: newId(),
    notebookId,
    order,
    aspect,
    strokes: [],
    texts: [],
    shapes: [],
    images: [],
    rev: 1,
    updatedAt: Date.now(),
  };
}

export function clonePage(page: NotePage): NotePage {
  return typeof structuredClone === 'function'
    ? structuredClone(page)
    : (JSON.parse(JSON.stringify(page)) as NotePage);
}

const PAPERS: readonly PaperKind[] = ['a4', 'letter', 'square'];

function isFiniteIn(v: unknown, lo = 0, hi = 1): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
}

/** Normalize a raw IndexedDB record into a NoteNotebook, filling defaults and
 * dropping unknown fields so older records keep working across app updates. */
export function migrateNotebook(raw: unknown): NoteNotebook | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id : null;
  if (!id) return null;
  const paper = PAPERS.includes(r.paper as PaperKind) ? (r.paper as PaperKind) : 'a4';
  const audioIds = Array.isArray(r.audioIds) ? r.audioIds.filter((s): s is string => typeof s === 'string') : [];
  return {
    id,
    v: NOTE_SCHEMA_VERSION,
    name: typeof r.name === 'string' && r.name.trim() ? r.name : 'Untitled note',
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
    paper,
    ruled: r.ruled !== false,
    pageCount: typeof r.pageCount === 'number' && r.pageCount >= 0 ? Math.floor(r.pageCount) : 0,
    thumbAssetId: typeof r.thumbAssetId === 'string' ? r.thumbAssetId : undefined,
    audioIds,
    // folderId must SURVIVE migration — it was added later, and this function
    // drops unknown fields, so an explicit carry keeps assignments from
    // vanishing on every load / backup parse.
    ...(typeof r.folderId === 'string' && r.folderId ? { folderId: r.folderId } : {}),
  };
}

/** Normalize a raw folder record. Returns null for unrecoverable records. */
export function migrateFolder(raw: unknown): NoteFolder | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id : null;
  if (!id) return null;
  return {
    id,
    v: FOLDER_SCHEMA_VERSION,
    name: typeof r.name === 'string' && r.name.trim() ? r.name : 'Untitled folder',
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
    ...(typeof r.driveFileId === 'string' && r.driveFileId ? { driveFileId: r.driveFileId } : {}),
    ...(typeof r.driveName === 'string' && r.driveName ? { driveName: r.driveName } : {}),
  };
}

const INK_KINDS: readonly InkKind[] = ['pen', 'highlighter'];

/** Normalize a raw page record. Returns null for unrecoverable records. */
export function migratePage(raw: unknown): NotePage | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id : null;
  const notebookId = typeof r.notebookId === 'string' ? r.notebookId : null;
  if (!id || !notebookId) return null;
  const strokes = Array.isArray(r.strokes)
    ? r.strokes
        .map((s) => migrateStroke(s))
        .filter((s): s is NoteStroke => s !== null)
    : [];
  const texts = Array.isArray(r.texts) ? (r.texts as NoteTextItem[]) : [];
  const shapes = Array.isArray(r.shapes) ? (r.shapes as NoteShapeItem[]) : [];
  const images = Array.isArray(r.images) ? r.images.map((i) => migrateImage(i)).filter((i): i is NoteImageItem => i !== null) : [];
  const rev = typeof r.rev === 'number' && r.rev >= 1 ? Math.floor(r.rev) : 1;
  const aspect = typeof r.aspect === 'number' && r.aspect > 0 ? r.aspect : PAPER_ASPECTS.a4;
  return {
    id,
    notebookId,
    order: typeof r.order === 'number' ? r.order : 0,
    aspect,
    strokes,
    texts,
    shapes,
    images,
    underlay: migrateUnderlay(r.underlay),
    ocr: migrateOcr(r.ocr),
    rev,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
  };
}

/** Validate a raw underlay record. */
function migrateUnderlay(raw: unknown): NoteUnderlay | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (typeof r.assetId !== 'string' || typeof r.pageIndex !== 'number' || r.pageIndex < 0) {
    return undefined;
  }
  return { assetId: r.assetId, pageIndex: Math.floor(r.pageIndex) };
}

/** Validate a raw OCR cache record. */
function migrateOcr(raw: unknown): NotePage['ocr'] {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (typeof r.text !== 'string' || typeof r.rev !== 'number') return undefined;
  return { text: r.text, rev: Math.floor(r.rev), doneAt: typeof r.doneAt === 'number' ? r.doneAt : Date.now() };
}

/** Validate a raw image record — drops garbage rows instead of trusting them. */
function migrateImage(raw: unknown): NoteImageItem | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.assetId !== 'string') return null;
  if (!isFiniteIn(r.x) || !isFiniteIn(r.y) || !isFiniteIn(r.wFrac, 0.005, 2)) return null;
  if (typeof r.aspect !== 'number' || !Number.isFinite(r.aspect) || r.aspect < 0.05 || r.aspect > 20) return null;
  return { id: r.id, assetId: r.assetId, x: r.x, y: r.y, wFrac: r.wFrac, aspect: r.aspect };
}

function migrateStroke(raw: unknown): NoteStroke | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !Array.isArray(r.points) || r.points.length === 0) return null;
  const points: StrokePoint[] = [];
  for (const p of r.points) {
    if (typeof p !== 'object' || p === null) continue;
    const q = p as Record<string, unknown>;
    if (!isFiniteIn(q.x) || !isFiniteIn(q.y)) continue;
    points.push({ x: q.x, y: q.y, p: isFiniteIn(q.p ?? -1) ? (q.p as number) : undefined });
  }
  if (points.length === 0) return null;
  return {
    id: r.id,
    kind: INK_KINDS.includes(r.kind as InkKind) ? (r.kind as InkKind) : 'pen',
    color: typeof r.color === 'string' ? r.color : '#1f2937',
    widthFrac: isFiniteIn(r.widthFrac as number, 0.0005, 0.2) ? (r.widthFrac as number) : 0.004,
    points,
    widths: Array.isArray(r.widths) ? (r.widths as number[]) : undefined,
    audioId: typeof r.audioId === 'string' ? r.audioId : undefined,
    t0: typeof r.t0 === 'number' ? r.t0 : undefined,
    t1: typeof r.t1 === 'number' ? r.t1 : undefined,
  };
}
