// Draft-session persistence for the editors (IndexedDB). Lets a refresh or an
// accidental close keep the staged file + every edit — nothing ever leaves the
// browser. Silently degrades to a no-op if IndexedDB is unavailable.

import type { EditorItem } from './tools/annotate';

const DB_NAME = 'pdfeditor-sessions';
const STORE = 'sessions';

export interface EditorSession {
  slug: string;
  fileName: string;
  /** the staged PDF's bytes */
  bytes: ArrayBuffer;
  items: EditorItem[];
  savedAt: number;
  v: 1;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'slug' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB unavailable'));
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

export async function saveSession(
  slug: string,
  fileName: string,
  bytes: ArrayBuffer,
  items: EditorItem[],
): Promise<void> {
  try {
    const record: EditorSession = { slug, fileName, bytes, items, savedAt: Date.now(), v: 1 };
    await withStore('readwrite', (store) => store.put(record));
  } catch {
    // persistence is best-effort — the editor keeps working without it
  }
}

export async function loadSession(slug: string): Promise<EditorSession | null> {
  try {
    const record = await withStore<EditorSession | undefined>('readonly', (store) => store.get(slug));
    return record && record.v === 1 ? record : null;
  } catch {
    return null;
  }
}

export async function clearSession(slug: string): Promise<void> {
  try {
    await withStore('readwrite', (store) => store.delete(slug));
  } catch {
    // ignore
  }
}
