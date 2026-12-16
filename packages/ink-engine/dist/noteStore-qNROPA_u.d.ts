import { e as NoteStore, l as SyncMetaRecord, a as AssetRecord, b as NoteNotebook, c as NotePage } from './store-BY7mkCgr.js';

declare const NOTES_DB_NAME = "pdfeditor-notes";
declare const NOTES_DB_VERSION = 1;
declare function listNotebooks(): Promise<NoteNotebook[]>;
declare function getNotebook(id: string): Promise<NoteNotebook | null>;
declare function putNotebook(nb: NoteNotebook): Promise<void>;
/** Delete a notebook and everything belonging to it (pages, assets, syncMeta). */
declare function deleteNotebookCascade(id: string): Promise<void>;
declare function listPages(notebookId: string): Promise<NotePage[]>;
declare function putPage(page: NotePage): Promise<void>;
declare function putPages(pages: NotePage[]): Promise<void>;
declare function deletePage(pageId: string): Promise<void>;
declare function putAsset(rec: AssetRecord): Promise<void>;
declare function getAsset(id: string): Promise<AssetRecord | null>;
declare function deleteAssets(ids: string[]): Promise<void>;
declare function getSyncMeta(notebookId: string): Promise<SyncMetaRecord | undefined>;
declare function putSyncMeta(rec: SyncMetaRecord): Promise<void>;
/** Rough storage pressure check — surfaced as a soft warning past ~100MB. */
declare function storageUsage(): Promise<{
    usage: number;
    quota: number;
} | null>;
/** The web NoteStore implementation (IndexedDB) as a single object — hand
 * this to useNoteDoc. getSyncMeta/putSyncMeta are web-only extras (Drive
 * sync metadata stays app-side). */
declare const defaultNoteStore: NoteStore & {
    getSyncMeta(notebookId: string): Promise<SyncMetaRecord | undefined>;
    putSyncMeta(rec: SyncMetaRecord): Promise<void>;
};

export { NOTES_DB_NAME as N, NOTES_DB_VERSION as a, deleteAssets as b, deleteNotebookCascade as c, defaultNoteStore as d, deletePage as e, getNotebook as f, getAsset as g, getSyncMeta as h, listPages as i, putNotebook as j, putPage as k, listNotebooks as l, putPages as m, putSyncMeta as n, putAsset as p, storageUsage as s };
