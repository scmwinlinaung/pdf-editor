// Notes persistence (IndexedDB). Notebooks, pages, binary assets (PDF
// underlays / audio recordings / thumbnails) and per-notebook sync metadata.
// Follows sessionStore.ts's philosophy: best-effort, silently degrades to an
// in-memory session when IndexedDB is unavailable (private-mode Safari).

import {
  migrateNotebook,
  migratePage,
  type AssetRecord,
  type NoteNotebook,
  type NotePage,
  type SyncMetaRecord,
} from './model';

export const NOTES_DB_NAME = 'pdfeditor-notes';
export const NOTES_DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NOTES_DB_NAME, NOTES_DB_VERSION);
    req.onupgradeneeded = (ev) => {
      const db = req.result;
      // version cascade — future versions add stores/indexes incrementally
      switch ((ev as IDBVersionChangeEvent).oldVersion) {
        case 0: {
          const notebooks = db.createObjectStore('notebooks', { keyPath: 'id' });
          notebooks.createIndex('by-updated', 'updatedAt');
          const pages = db.createObjectStore('pages', { keyPath: 'id' });
          pages.createIndex('by-notebook', 'notebookId');
          const assets = db.createObjectStore('assets', { keyPath: 'id' });
          assets.createIndex('by-notebook', 'notebookId');
          db.createObjectStore('syncMeta', { keyPath: 'notebookId' });
          break;
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB unavailable'));
  });
  return dbPromise;
}

// ---------------------------------------------------------------------------
// notebooks
// ---------------------------------------------------------------------------

export async function listNotebooks(): Promise<NoteNotebook[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('notebooks', 'readonly');
      const req = tx.objectStore('notebooks').getAll();
      req.onsuccess = () => {
        const out = (req.result as unknown[])
          .map(migrateNotebook)
          .filter((n): n is NoteNotebook => n !== null)
          .sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(out);
      };
      req.onerror = () => reject(req.error ?? new Error('read failed'));
    });
  } catch {
    return [];
  }
}

export async function getNotebook(id: string): Promise<NoteNotebook | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('notebooks', 'readonly');
      const req = tx.objectStore('notebooks').get(id);
      req.onsuccess = () => resolve(req.result ? migrateNotebook(req.result) : null);
      req.onerror = () => reject(req.error ?? new Error('read failed'));
    });
  } catch {
    return null;
  }
}

export async function putNotebook(nb: NoteNotebook): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('notebooks', 'readwrite');
      tx.objectStore('notebooks').put(nb);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('write failed'));
    });
  } catch {
    // persistence is best-effort — the editor keeps working without it
  }
}

/** Delete a notebook and everything belonging to it (pages, assets, syncMeta). */
export async function deleteNotebookCascade(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['notebooks', 'pages', 'assets', 'syncMeta'], 'readwrite');
      const pages = tx.objectStore('pages').index('by-notebook');
      const pageReq = pages.openCursor(IDBKeyRange.only(id));
      pageReq.onsuccess = () => {
        const cursor = pageReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      const assets = tx.objectStore('assets').index('by-notebook');
      const assetReq = assets.openCursor(IDBKeyRange.only(id));
      assetReq.onsuccess = () => {
        const cursor = assetReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.objectStore('notebooks').delete(id);
      tx.objectStore('syncMeta').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('delete failed'));
    });
  } catch {
    // ignore — see philosophy above
  }
}

// ---------------------------------------------------------------------------
// pages
// ---------------------------------------------------------------------------

export async function listPages(notebookId: string): Promise<NotePage[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('pages', 'readonly');
      const req = tx.objectStore('pages').index('by-notebook').getAll(notebookId);
      req.onsuccess = () => {
        const out = (req.result as unknown[])
          .map(migratePage)
          .filter((p): p is NotePage => p !== null)
          .sort((a, b) => a.order - b.order);
        resolve(out);
      };
      req.onerror = () => reject(req.error ?? new Error('read failed'));
    });
  } catch {
    return [];
  }
}

export async function putPage(page: NotePage): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('pages', 'readwrite');
      tx.objectStore('pages').put(page);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('write failed'));
    });
  } catch {
    // ignore
  }
}

export async function putPages(pages: NotePage[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('pages', 'readwrite');
      const store = tx.objectStore('pages');
      for (const page of pages) store.put(page);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('write failed'));
    });
  } catch {
    // ignore
  }
}

export async function deletePage(pageId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('pages', 'readwrite');
      tx.objectStore('pages').delete(pageId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('delete failed'));
    });
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// assets (immutable once written)
// ---------------------------------------------------------------------------

export async function putAsset(rec: AssetRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('assets', 'readwrite');
      tx.objectStore('assets').put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('write failed'));
    });
  } catch {
    // ignore
  }
}

export async function getAsset(id: string): Promise<AssetRecord | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('assets', 'readonly');
      const req = tx.objectStore('assets').get(id);
      req.onsuccess = () => resolve((req.result as AssetRecord | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('read failed'));
    });
  } catch {
    return null;
  }
}

export async function deleteAssets(ids: string[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('assets', 'readwrite');
      const store = tx.objectStore('assets');
      for (const id of ids) store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('delete failed'));
    });
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// syncMeta
// ---------------------------------------------------------------------------

export async function getSyncMeta(notebookId: string): Promise<SyncMetaRecord | undefined> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('syncMeta', 'readonly');
      const req = tx.objectStore('syncMeta').get(notebookId);
      req.onsuccess = () => resolve(req.result as SyncMetaRecord | undefined);
      req.onerror = () => reject(req.error ?? new Error('read failed'));
    });
  } catch {
    return undefined;
  }
}

export async function putSyncMeta(rec: SyncMetaRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('syncMeta', 'readwrite');
      tx.objectStore('syncMeta').put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('write failed'));
    });
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// debounced page saver
// ---------------------------------------------------------------------------

export interface PageSaver {
  /** schedule a page write; the latest version always wins */
  schedule(page: NotePage): void;
  /** write immediately (page switch / editor close / pagehide) */
  flush(): Promise<void>;
}

export function createPageSaver(
  delayMs = 600,
  /** injectable writer for tests (defaults to IndexedDB putPage) */
  write: (page: NotePage) => Promise<void> = putPage,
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

/** Rough storage pressure check — surfaced as a soft warning past ~100MB. */
export async function storageUsage(): Promise<{ usage: number; quota: number } | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
    const est = await navigator.storage.estimate();
    return est.usage != null && est.quota != null ? { usage: est.usage, quota: est.quota } : null;
  } catch {
    return null;
  }
}
