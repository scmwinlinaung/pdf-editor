// Persistence seam for the note engine — DOM-free so React Native hosts can
// implement it over AsyncStorage/SQLite, web hosts over IndexedDB (the
// provided implementation lives in the package's /web entry), and tests over
// an in-memory map. Contract: all methods are best-effort — implementations
// may swallow write errors; reads return null/[] on miss or failure.

import type { AssetRecord, NoteNotebook, NotePage } from './model';

export interface NoteStore {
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
  storageUsage(): Promise<{ usage: number; quota: number } | null>;
}

export interface PageSaver {
  /** schedule a page write; the latest version always wins */
  schedule(page: NotePage): void;
  /** write immediately (page switch / editor close / pagehide) */
  flush(): Promise<void>;
}

/** Debounced page writer — pure (setTimeout), platform-free. The writer is
 * injected: web hosts pass their IndexedDB putPage, tests an in-memory
 * collector, React Native hosts their adapter. */
export function createPageSaver(
  delayMs = 600,
  write: (page: NotePage) => Promise<void>,
): PageSaver {
  let pending: NotePage | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const doFlush = () => {
    timer = null;
    const page = pending;
    pending = null;
    if (page) void write(page);
  };
  return {
    schedule(page) {
      pending = page;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(doFlush, delayMs);
    },
    flush() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      const page = pending;
      pending = null;
      return page ? write(page) : Promise.resolve();
    },
  };
}
