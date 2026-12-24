// Sync orchestration — per-notebook, on demand. bundle → compare with the
// remote backup (appProperties.updatedAt) → push / pull / conflict-copy.
// Lean: no continuous background sync; the user triggers "Sync now".

import { buildBackupZip, collectNotebookAssets, parseBackupZip, restoreBackup } from '../backup';
import { resolveOrCreateFolder } from '../folders';
import { contentFingerprint } from '../fingerprint';
import { getFolder, listPages, putFolder, putSyncMeta } from '@winlinaung/ink-engine/web';
import type { PageSaver } from '@winlinaung/ink-engine/core';
import type { NoteNotebook } from '@winlinaung/ink-engine/core';
import { resolveSync, type SyncAction } from './conflict';
import { driveListBackups, drivePull, drivePush, ensureBackupRoot, ensureSubFolder, moveBackupFile, type DriveBackupInfo } from './googleDrive';

export interface SyncResult {
  action: SyncAction;
  message: string;
}

/** Pure: Drive backups whose notebookId is absent locally — the pull half of
 * one-click sync ("Sync all notes" on a fresh device, which has no local
 * notebooks to iterate). Only the ABSENT-id case pulls here: remote-newer
 * notes with a local twin go through syncNotebookToDrive's resolveSync, and
 * same-content twins were already pruned by removeDuplicateBackups. Rows
 * without a notebookId are not backups. */
export function pickRemotePulls(localNotebooks: Array<{ id: string }>, backups: DriveBackupInfo[]): DriveBackupInfo[] {
  const local = new Set(localNotebooks.map((nb) => nb.id));
  return backups.filter((b) => b.notebookId && !local.has(b.notebookId));
}

/** Sync one notebook with its Drive backup. Callers that sync several
 * notebooks in a row should fetch the backup list once and pass it as
 * `backups` — each entry here otherwise costs a Drive query. */
export async function syncNotebookToDrive(
  nb: NoteNotebook,
  flush?: PageSaver['flush'],
  backups?: DriveBackupInfo[],
): Promise<SyncResult> {
  const pages = await listPages(nb.id);
  const list = backups ?? (await driveListBackups());
  const remote = list.find((b) => b.notebookId === nb.id) ?? null;

  const action = resolveSync(
    { updatedAt: nb.updatedAt, dirty: true },
    remote ? { updatedAt: remote.updatedAt } : null,
  );

  if (action === 'none') {
    return { action, message: 'Backup is up to date.' };
  }

  if (action === 'pull') {
    const blob = await drivePull(remote!.fileId);
    const parsed = await parseBackupZip(blob);
    // creating resolver: a folder name not on this device is minted here, so
    // a pull on a fresh device lands filed instead of in the root
    const restoredId = await restoreBackup(parsed, resolveOrCreateFolder);
    await putSyncMeta({
      notebookId: restoredId,
      lastSyncedRev: 0,
      lastSyncedAt: Date.now(),
      driveFileId: remote!.fileId,
      dirty: false,
    });
    return { action, message: 'Remote backup restored as a new note.' };
  }

  // push and conflict-pull-keep-local both end in a push below
  await flush?.();
  const assets = await collectNotebookAssets(nb, pages);
  const fingerprint = await contentFingerprint(nb, pages, assets);
  // content-level dedupe: a restored copy carries a fresh notebookId, so id
  // matching can't see that Drive already holds this exact note. Pushing it
  // again would land a duplicate file — and adopting the twin's fileId
  // would thrash (two local notes fighting over one remote slot). Skipping
  // protects the content either way: the twin IS the backup.
  if (!remote) {
    const twin = list.find((b) => b.fingerprint && b.fingerprint === fingerprint);
    if (twin) return { action: 'none', message: 'Identical content is already backed up in Drive.' };
  }

  if (action === 'conflict-pull-keep-local') {
    // keep local untouched; import the remote as a separate conflict copy
    const blob = await drivePull(remote!.fileId);
    const parsed = await parseBackupZip(blob);
    await restoreBackup(parsed, resolveOrCreateFolder);
  }

  // Resolve the note's folder to its Drive subfolder (find-or-create, cached
  // on the record) so NEW pushes land inside it and stale parents get moved.
  const folder = nb.folderId ? ((await getFolder(nb.folderId)) ?? null) : null;
  const parentFolderId = folder ? await ensureSubFolder(await ensureBackupRoot(), folder.name, folder.driveFileId) : undefined;
  if (folder && parentFolderId !== folder.driveFileId) {
    await putFolder({ ...folder, driveFileId: parentFolderId, driveName: folder.name });
  }

  const fileId = await pushBundle(nb, pages, assets, fingerprint, remote?.fileId, folder?.name, parentFolderId);
  // `parents` is creation-only — a file that already lives elsewhere (root,
  // or a subfolder the note left) moves via a metadata PATCH.
  if (remote?.fileId && remote.parentFolderId && remote.parentFolderId !== (parentFolderId ?? (await ensureBackupRoot()))) {
    await moveBackupFile(remote.fileId, parentFolderId ?? (await ensureBackupRoot()), remote.parentFolderId).catch(() => {});
  }
  return { action: 'push', message: 'Backup pushed to Google Drive.' };

  async function pushBundle(nbInner: NoteNotebook, pagesInner: Awaited<ReturnType<typeof listPages>>, assetsInner: Awaited<ReturnType<typeof collectNotebookAssets>>, fingerprintInner: string, existingFileId?: string, folderName?: string, parentFolderId?: string): Promise<string> {
    const bundle = await buildBackupZip(nbInner, pagesInner, assetsInner, folderName);
    const fileId = await drivePush(bundle, nbInner.id, nbInner.name, nbInner.updatedAt, existingFileId, fingerprintInner, parentFolderId);
    await putSyncMeta({
      notebookId: nbInner.id,
      lastSyncedRev: 0,
      lastSyncedAt: Date.now(),
      driveFileId: fileId,
      dirty: false,
    });
    return fileId;
  }
}
