import {
  migrateNotebook,
  migratePage
} from "./chunk-XE2K2QRU.js";

// src/web/noteStore.ts
var NOTES_DB_NAME = "pdfeditor-notes";
var NOTES_DB_VERSION = 1;
var dbPromise = null;
function openDb() {
  dbPromise ?? (dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(NOTES_DB_NAME, NOTES_DB_VERSION);
    req.onupgradeneeded = (ev) => {
      const db = req.result;
      switch (ev.oldVersion) {
        case 0: {
          const notebooks = db.createObjectStore("notebooks", { keyPath: "id" });
          notebooks.createIndex("by-updated", "updatedAt");
          const pages = db.createObjectStore("pages", { keyPath: "id" });
          pages.createIndex("by-notebook", "notebookId");
          const assets = db.createObjectStore("assets", { keyPath: "id" });
          assets.createIndex("by-notebook", "notebookId");
          db.createObjectStore("syncMeta", { keyPath: "notebookId" });
          break;
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB unavailable"));
  }));
  return dbPromise;
}
async function listNotebooks() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("notebooks", "readonly");
      const req = tx.objectStore("notebooks").getAll();
      req.onsuccess = () => {
        const out = req.result.map(migrateNotebook).filter((n) => n !== null).sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(out);
      };
      req.onerror = () => reject(req.error ?? new Error("read failed"));
    });
  } catch {
    return [];
  }
}
async function getNotebook(id) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("notebooks", "readonly");
      const req = tx.objectStore("notebooks").get(id);
      req.onsuccess = () => resolve(req.result ? migrateNotebook(req.result) : null);
      req.onerror = () => reject(req.error ?? new Error("read failed"));
    });
  } catch {
    return null;
  }
}
async function putNotebook(nb) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("notebooks", "readwrite");
      tx.objectStore("notebooks").put(nb);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("write failed"));
    });
  } catch {
  }
}
async function deleteNotebookCascade(id) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(["notebooks", "pages", "assets", "syncMeta"], "readwrite");
      const pages = tx.objectStore("pages").index("by-notebook");
      const pageReq = pages.openCursor(IDBKeyRange.only(id));
      pageReq.onsuccess = () => {
        const cursor = pageReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      const assets = tx.objectStore("assets").index("by-notebook");
      const assetReq = assets.openCursor(IDBKeyRange.only(id));
      assetReq.onsuccess = () => {
        const cursor = assetReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.objectStore("notebooks").delete(id);
      tx.objectStore("syncMeta").delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("delete failed"));
    });
  } catch {
  }
}
async function listPages(notebookId) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("pages", "readonly");
      const req = tx.objectStore("pages").index("by-notebook").getAll(notebookId);
      req.onsuccess = () => {
        const out = req.result.map(migratePage).filter((p) => p !== null).sort((a, b) => a.order - b.order);
        resolve(out);
      };
      req.onerror = () => reject(req.error ?? new Error("read failed"));
    });
  } catch {
    return [];
  }
}
async function putPage(page) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("pages", "readwrite");
      tx.objectStore("pages").put(page);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("write failed"));
    });
  } catch {
  }
}
async function putPages(pages) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("pages", "readwrite");
      const store = tx.objectStore("pages");
      for (const page of pages) store.put(page);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("write failed"));
    });
  } catch {
  }
}
async function deletePage(pageId) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("pages", "readwrite");
      tx.objectStore("pages").delete(pageId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("delete failed"));
    });
  } catch {
  }
}
async function putAsset(rec) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("assets", "readwrite");
      tx.objectStore("assets").put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("write failed"));
    });
  } catch {
  }
}
async function getAsset(id) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("assets", "readonly");
      const req = tx.objectStore("assets").get(id);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error ?? new Error("read failed"));
    });
  } catch {
    return null;
  }
}
async function deleteAssets(ids) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("assets", "readwrite");
      const store = tx.objectStore("assets");
      for (const id of ids) store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("delete failed"));
    });
  } catch {
  }
}
async function getSyncMeta(notebookId) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("syncMeta", "readonly");
      const req = tx.objectStore("syncMeta").get(notebookId);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error("read failed"));
    });
  } catch {
    return void 0;
  }
}
async function putSyncMeta(rec) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("syncMeta", "readwrite");
      tx.objectStore("syncMeta").put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("write failed"));
    });
  } catch {
  }
}
async function storageUsage() {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) return null;
    const est = await navigator.storage.estimate();
    return est.usage != null && est.quota != null ? { usage: est.usage, quota: est.quota } : null;
  } catch {
    return null;
  }
}
var defaultNoteStore = {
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
  putSyncMeta
};

export {
  NOTES_DB_NAME,
  NOTES_DB_VERSION,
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
  getSyncMeta,
  putSyncMeta,
  storageUsage,
  defaultNoteStore
};
//# sourceMappingURL=chunk-27UE2GIG.js.map