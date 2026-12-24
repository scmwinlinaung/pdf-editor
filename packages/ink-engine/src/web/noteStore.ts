// Notes persistence (IndexedDB). Notebooks, pages, binary assets (PDF
// underlays / audio recordings / thumbnails) and per-notebook sync metadata.
// Follows sessionStore.ts's philosophy: best-effort, silently degrades to an
// in-memory session when IndexedDB is unavailable (private-mode Safari).

import {
  migrateFolder,
  migrateNotebook,
  migratePage,
  type AssetRecord,
  type NoteFolder,
  type NoteNotebook,
  type NotePage,
  type SyncMetaRecord,
} from '../core/model';
import type { NoteStore } from '../core/store';

export const NOTES_DB_NAME = 'pdfeditor-notes';
export const NOTES_DB_VERSION = 3;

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
          // falls through: v1 upgrades also need the folders store
        }
        // v1 → v2: folders (library organization). `case 0` above intentionally
        // falls through so a fresh DB or a v1 upgrade both reach this block.
        case 1: {
          db.createObjectStore('folders', { keyPath: 'id' });
          // falls through: v2 upgrades also need the image-aspect data fix
        }
        // v2 → v3: ONE-TIME data fix — placed-image items shipped storing
        // aspect as w/h while all geometry consumes h/w, so every toolbar
        // photo rendered aspect-inverted. Invert each stored item exactly
        // once; fresh inserts (h/w) are unaffected on later loads.
        case 2: {
          const pages = req.transaction!.objectStore('pages');
          const cursorReq = pages.openCursor();
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (!cursor) return;
            const value = cursor.value as { images?: Array<{ aspect?: number }> | unknown };
            if (Array.isArray(value?.images)) {
              let changed = false;
              const images = (value.images as Array<{ aspect?: number }>).map((img) => {
                if (img && typeof img.aspect === 'number' && Number.isFinite(img.aspect) && img.aspect > 0) {
                  changed = true;
                  return { ...img, aspect: 1 / img.aspect };
                }
                return img;
              });
              if (changed) cursor.update({ ...value, images });
            }
            cursor.continue();
          };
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
// folders (web-only extra, like syncMeta — not in the DOM-free NoteStore)
// ---------------------------------------------------------------------------

export async function listFolders(): Promise<NoteFolder[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('folders', 'readonly');
      const req = tx.objectStore('folders').getAll();
      req.onsuccess = () => {
        const out = (req.result as unknown[])
          .map(migrateFolder)
          .filter((f): f is NoteFolder => f !== null)
          .sort((a, b) => a.createdAt - b.createdAt);
        resolve(out);
      };
      req.onerror = () => reject(req.error ?? new Error('read failed'));
    });
  } catch {
    return [];
  }
}

export async function putFolder(folder: NoteFolder): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('folders', 'readwrite');
      tx.objectStore('folders').put(folder);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('write failed'));
    });
  } catch {
    // ignore
  }
}

export async function getFolder(id: string): Promise<NoteFolder | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('folders', 'readonly');
      const req = tx.objectStore('folders').get(id);
      req.onsuccess = () => resolve(req.result ? migrateFolder(req.result) : null);
      req.onerror = () => reject(req.error ?? new Error('read failed'));
    });
  } catch {
    return null;
  }
}

export async function deleteFolder(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('folders', 'readwrite');
      tx.objectStore('folders').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('delete failed'));
    });
  } catch {
    // ignore
  }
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

/** The web NoteStore implementation (IndexedDB) as a single object — hand
 * this to useNoteDoc. getSyncMeta/putSyncMeta (Drive sync metadata) and the
 * folder CRUD are web-only extras that stay outside the DOM-free NoteStore. */
export const defaultNoteStore: NoteStore & {
  getSyncMeta(notebookId: string): Promise<SyncMetaRecord | undefined>;
  putSyncMeta(rec: SyncMetaRecord): Promise<void>;
  listFolders(): Promise<NoteFolder[]>;
  getFolder(id: string): Promise<NoteFolder | null>;
  putFolder(folder: NoteFolder): Promise<void>;
  deleteFolder(id: string): Promise<void>;
} = {
  listNotebooks,
  getNotebook,
  putNotebook,
  deleteNotebookCascade,
  listPages,
  putPage,
  putPages,
  deletePage,
  putAsset,
  getAsset,
  deleteAssets,
  storageUsage,
  getSyncMeta,
  putSyncMeta,
  listFolders,
  getFolder,
  putFolder,
  deleteFolder,
};
