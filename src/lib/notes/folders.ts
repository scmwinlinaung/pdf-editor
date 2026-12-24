// Library-folder helpers — pure (Node-smoke-tested) decision logic plus thin
// wrappers over the /web store extras. Drive mirroring is NAME-keyed: local
// folder ids don't survive cross-device restore (fresh ids are minted), so
// restore re-resolves by folder NAME and Drive subfolders are found by name
// under the backup root.

import { createFolder, type NoteFolder, type NoteNotebook } from '@winlinaung/ink-engine/core';
import { listFolders as storeListFolders, putFolder as storePutFolder } from '@winlinaung/ink-engine/web';

export const MAX_FOLDER_NAME = 60;

/** Trim + length-cap a user-typed folder name (Drive-safe — subfolder names
 * are the sync identity, so no character mangling beyond the trim). */
export function normalizeFolderName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_FOLDER_NAME);
}

/** Create a folder locally (IndexedDB via the /web store extras). */
export async function createLibraryFolder(rawName: string): Promise<NoteFolder> {
  const folder = createFolder(normalizeFolderName(rawName));
  await storePutFolder(folder);
  return folder;
}

export async function listLibraryFolders(): Promise<NoteFolder[]> {
  return storeListFolders();
}

/** Pure: which existing folder (if any) matches a bundle's folder name —
 * case-insensitive on the normalized name, mirroring Drive's behavior of
 * allowing like-named folders but keeping our library single-copy. */
export function pickRestoreFolder(folderName: string | undefined, folders: NoteFolder[]): NoteFolder | null {
  if (!folderName) return null;
  const wanted = normalizeFolderName(folderName).toLowerCase();
  if (!wanted) return null;
  return folders.find((f) => f.name.toLowerCase() === wanted) ?? null;
}

/** A Drive subfolder under the backup root, as listed by
 * `listDriveSubFolders` (id + raw Drive name). Kept here so the pure
 * helpers below stay decoupled from the sync module. */
export interface DriveSubFolderRef {
  id: string;
  name: string;
}

/** Pure: local folder records to write so every Drive subfolder under the
 * backup root exists locally — the reverse of pickFolderEnsures. Matching
 * is the same NAME-keyed, case-insensitive rule as pickRestoreFolder:
 *  - match WITH a driveFileId → skipped (a live mirror is never clobbered;
 *    a Drive-side like-named twin is adopted by ensureSubFolder on push);
 *  - match WITHOUT → attached, with driveName = the LOCAL name (the
 *    syncService.ts convention) so pickFolderEnsures flags no rename;
 *  - no match → fresh record with driveFileId + driveName preset, so the
 *    upload-side sweep sees it as fully materialized and does not
 *    re-create/rename it on Drive (empty Drive folders reappear too). */
export function pickFolderImports(subFolders: DriveSubFolderRef[], folders: NoteFolder[]): NoteFolder[] {
  const byName = new Map(folders.map((f) => [f.name.toLowerCase(), f]));
  const out: NoteFolder[] = [];
  for (const sub of subFolders) {
    const name = normalizeFolderName(sub.name);
    if (!name) continue;
    const existing = byName.get(name.toLowerCase());
    if (existing) {
      if (existing.driveFileId) continue;
      out.push({ ...existing, driveFileId: sub.id, driveName: existing.name });
    } else {
      out.push({ ...createFolder(name), driveFileId: sub.id, driveName: name });
    }
  }
  return out;
}

// Single-flight per normalized folder name: two concurrent restores of the
// same folder (or a pull racing a manual restore) must not mint two
// like-named library folders — putFolder is id-keyed, so both writes would
// stick as duplicates. Same in-flight-promise pattern as the token refresh
// in sync/googleDrive.
const pendingCreates = new Map<string, Promise<NoteFolder | null>>();

/** Like pickRestoreFolder, but a bundle folder name with NO local match
 * CREATES the folder — the missing half of cross-device restore (fresh
 * devices have an empty folder list, so every name-miss used to drop the
 * note in the library root). No name → null (root, unchanged). */
export async function resolveOrCreateFolder(folderName?: string): Promise<NoteFolder | null> {
  const name = normalizeFolderName(folderName ?? '');
  if (!name) return null;
  const key = name.toLowerCase();
  let pending = pendingCreates.get(key);
  if (!pending) {
    pending = (async () => {
      const folders = await listLibraryFolders();
      return pickRestoreFolder(name, folders) ?? (await createLibraryFolder(name));
    })();
    pendingCreates.set(key, pending);
  }
  try {
    return await pending;
  } finally {
    // settled — later callers must re-list (folders may have changed since)
    if (pendingCreates.get(key) === pending) pendingCreates.delete(key);
  }
}

export interface FolderMoveOp {
  fileId: string;
  addParentId: string;
  removeParentId: string;
}

/** Pure: which Drive backups need a parents-move to land where their note's
 * folder says. Notes without a folderId target the backup ROOT (a note
 * moved out of a folder pulls its backup back to the root). Only files whose
 * CURRENT parent is known participate — unknown parents are left alone
 * (legacy flat backups migrate lazily on the next push instead). */
export function pickFolderMoves(args: {
  notebooks: NoteNotebook[];
  folders: NoteFolder[];
  rootId: string;
  backups: Array<{ fileId: string; notebookId: string; parentFolderId?: string }>;
}): FolderMoveOp[] {
  const targetOf = new Map<string, string | null>();
  const folderById = new Map(args.folders.map((f) => [f.id, f]));
  for (const nb of args.notebooks) {
    if (!nb.folderId) {
      targetOf.set(nb.id, args.rootId);
      continue;
    }
    const drive = folderById.get(nb.folderId)?.driveFileId;
    targetOf.set(nb.id, drive ?? null); // subfolder not ensured yet — wait
  }
  const ops: FolderMoveOp[] = [];
  for (const b of args.backups) {
    if (!b.parentFolderId) continue;
    const target = targetOf.get(b.notebookId);
    if (!target || target === b.parentFolderId) continue;
    ops.push({ fileId: b.fileId, addParentId: target, removeParentId: b.parentFolderId });
  }
  return ops;
}

/** Pure: folder records whose Drive mirror still needs creating or renaming
 * (driveFileId missing, or the local name differs from what we last
 * materialized on Drive). Input for the sweep's reconcile pass. */
export function pickFolderEnsures(
  folders: NoteFolder[],
): Array<{ folder: NoteFolder; needsCreate: boolean; needsRename: boolean }> {
  return folders
    .filter((f) => !f.driveFileId || (f.driveName !== undefined && f.driveName !== f.name))
    .map((folder) => ({
      folder,
      needsCreate: !folder.driveFileId,
      needsRename: Boolean(folder.driveFileId && folder.driveName !== undefined && folder.driveName !== folder.name),
    }));
}
