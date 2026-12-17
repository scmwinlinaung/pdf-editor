// Sync orchestration — per-notebook, on demand. bundle → compare with the
// remote backup (appProperties.updatedAt) → push / pull / conflict-copy.
// Lean: no continuous background sync; the user triggers "Sync now".

import { buildBackupZip, collectNotebookAssets, parseBackupZip, restoreBackup } from '../backup';
import { listPages, getSyncMeta, putSyncMeta } from '@winlinaung/ink-engine/web';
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
  const meta = await getSyncMeta(nb.id);
  const remote = (backups ?? (await driveListBackups())).find((b) => b.notebookId === nb.id) ?? null;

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

  if (action === 'conflict-pull-keep-local') {
    // keep local untouched; import the remote as a separate conflict copy
    const blob = await drivePull(remote!.fileId);
    const parsed = await parseBackupZip(blob);
    await restoreBackup(parsed);
    // then push local over the remote slot
    await pushBundle(nb, pages, remote?.fileId, meta?.lastSyncedAt);
    return { action, message: 'Both versions kept — local pushed, remote saved as a copy.' };
  }

  // push
  await flush?.();
  const fileId = await pushBundle(nb, pages, remote?.fileId, meta?.lastSyncedAt);
  return { action: 'push', message: 'Backup pushed to Google Drive.' };

  async function pushBundle(nbInner: NoteNotebook, pagesInner: Awaited<ReturnType<typeof listPages>>, existingFileId?: string, _lastSyncedAt?: number): Promise<string> {
    const assets = await collectNotebookAssets(nbInner, pagesInner);
    const bundle = await buildBackupZip(nbInner, pagesInner, assets);
    const fileId = await drivePush(bundle, nbInner.id, nbInner.name, nbInner.updatedAt, existingFileId);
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
