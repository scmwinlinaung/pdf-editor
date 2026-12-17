// Sync orchestration — per-notebook, on demand. bundle → compare with the
// remote backup (appProperties.updatedAt) → push / pull / conflict-copy.
// Lean: no continuous background sync; the user triggers "Sync now".

import { buildBackupZip, collectNotebookAssets, parseBackupZip, restoreBackup } from '../backup';
import { contentFingerprint } from '../fingerprint';
import { listPages, putSyncMeta } from '@winlinaung/ink-engine/web';
import type { PageSaver } from '@winlinaung/ink-engine/core';
import type { NoteNotebook } from '@winlinaung/ink-engine/core';
import { resolveSync, type SyncAction } from './conflict';
import { driveListBackups, drivePull, drivePush, type DriveBackupInfo } from './googleDrive';

export interface SyncResult {
  action: SyncAction;
  message: string;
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
    const restoredId = await restoreBackup(parsed);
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
    await restoreBackup(parsed);
  }

  const fileId = await pushBundle(nb, pages, assets, fingerprint, remote?.fileId);
  return { action: 'push', message: 'Backup pushed to Google Drive.' };

  async function pushBundle(nbInner: NoteNotebook, pagesInner: Awaited<ReturnType<typeof listPages>>, assetsInner: Awaited<ReturnType<typeof collectNotebookAssets>>, fingerprintInner: string, existingFileId?: string): Promise<string> {
    const bundle = await buildBackupZip(nbInner, pagesInner, assetsInner);
    const fileId = await drivePush(bundle, nbInner.id, nbInner.name, nbInner.updatedAt, existingFileId, fingerprintInner);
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
