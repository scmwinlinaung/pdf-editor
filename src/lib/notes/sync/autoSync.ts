// Background auto-backup — the "connect once" promise: while a Drive session
// is alive, sweep every minute and push anything local-newer or not yet
// backed up. Pulls and conflicts are deliberately left for explicit user
// action — importing a remote copy into the library is too surprising to do
// silently. Announces each sweep on window event 'notes-autosync' so any
// mounted view (library panel, editor) can surface progress.

import { listNotebooks, listFolders, putFolder } from '@winlinaung/ink-engine/web';
import { pickFolderEnsures, pickFolderImports, pickFolderMoves } from '../folders';
import { driveIsConnected, driveListBackups, ensureBackupRoot, ensureSubFolder, listDriveSubFolders, moveBackupFile, removeDuplicateBackups, renameDriveFolder, type DriveBackupInfo } from './googleDrive';
import { syncNotebookToDrive } from './syncService';

const INTERVAL_MS = 60_000;
/** a note edited this recently is still being written — pushing mid-stroke
 * snapshots half-drawn ink, and continuous writing would re-upload every
 * sweep; the next sweep picks it up once the pen rests */
const QUIET_MS = 15_000;

export interface AutoSyncEvent {
  detail: {
    summary: string;
    at: number;
    /** true on the silent reconnect notice at page load */
    reconnected?: boolean;
  };
}

/** notebooks the sweep will push — pure (smoke-tested). Strictly "no backup
 * yet OR local newer": equal timestamps mean the backup is current (a
 * resolveSync-style dirty flag would re-push every unchanged note every
 * sweep), and remote-newer notes are conflicts that stay user-driven. Notes
 * edited within QUIET_MS are skipped — they're mid-write. */
export function pickAutoPushes(
  notebooks: Array<{ id: string; updatedAt: number }>,
  backups: DriveBackupInfo[],
  now: number = Date.now(),
): string[] {
  return notebooks
    .filter((nb) => {
      if (now - nb.updatedAt < QUIET_MS) return false;
      const remote = backups.find((b) => b.notebookId === nb.id) ?? null;
      if (!remote) return true;
      return nb.updatedAt > remote.updatedAt;
    })
    .map((nb) => nb.id);
}

let timer: ReturnType<typeof setInterval> | null = null;
let chain: Promise<unknown> = Promise.resolve();
let running = false;
let lastRunAt = 0;
let lastError: string | null = null;

/** epoch ms of the last completed sweep (0 = none this session) */
export function lastAutoSyncAt(): number {
  return lastRunAt;
}

export function lastAutoSyncError(): string | null {
  return lastError;
}

function announce(detail: AutoSyncEvent['detail']): void {
  try {
    window.dispatchEvent(new CustomEvent<AutoSyncEvent['detail']>('notes-autosync', { detail }));
  } catch {
    // no window in a worker context — nothing to announce to
  }
}

/** Let hosts surface an auto-sync notice (e.g. the silent reconnect at page
 * load) through the same 'notes-autosync' event the sweeps use. */
export function announceAutoSync(summary: string, reconnected = false): void {
  announce({ summary, at: Date.now(), reconnected });
}

/** Best-effort folder reconcile inside the sweep: materialize new subfolders
 * on Drive, push renames, and move backups whose note changed folders.
 * Idempotent — every step keys off current Drive state and swallows errors
 * (the next sweep retries). */
export async function reconcileFoldersToDrive(): Promise<{ ensured: number; renamed: number; moved: number }> {
  const [folders, notebooks, backups, rootId] = await Promise.all([
    listFolders(),
    listNotebooks(),
    driveListBackups(),
    ensureBackupRoot(),
  ]);
  let ensured = 0;
  let renamed = 0;
  let moved = 0;
  // 1. create missing subfolders + push renames (record keeps the Drive id)
  for (const { folder, needsCreate, needsRename } of pickFolderEnsures(folders)) {
    try {
      if (needsCreate || !folder.driveFileId) {
        const id = await ensureSubFolder(rootId, folder.name, folder.driveFileId);
        await putFolder({ ...folder, driveFileId: id, driveName: folder.name });
        ensured += 1;
      } else if (needsRename && folder.driveFileId) {
        await renameDriveFolder(folder.driveFileId, folder.name);
        await putFolder({ ...folder, driveName: folder.name });
        renamed += 1;
      }
    } catch {
      // offline / quota / race — the next sweep retries
    }
  }
  // 2. move backups whose note's folder assignment changed (pickFolderMoves
  // only acts when the target subfolder is known, so ordering with step 1 is safe)
  const ops = pickFolderMoves({ notebooks, folders, rootId, backups });
  for (const op of ops) {
    try {
      await moveBackupFile(op.fileId, op.addParentId, op.removeParentId);
      moved += 1;
    } catch {
      // 404 (deleted elsewhere) / race — ignore, mirrors removeDuplicateBackups
    }
  }
  return { ensured, renamed, moved };
}

/** Reverse of reconcileFoldersToDrive: list the Drive subfolders under the
 * backup root and create/attach the local folder records (pickFolderImports)
 * so cross-device restores can file notes into them — including folders that
 * are empty on Drive. DELIBERATELY not part of the 60s sweep: Drive
 * subfolders are never deleted (their backups are the recovery path), so
 * sweep-time import would resurrect a folder the user deleted locally every
 * sweep. Like pulls, importing into the library stays an explicit user
 * action ("Sync all notes" runs this first). Drive errors propagate — the
 * caller decides whether that is fatal. */
export async function reconcileDriveFoldersToLocal(): Promise<number> {
  const [folders, subFolders] = await Promise.all([listFolders(), listDriveSubFolders()]);
  const records = pickFolderImports(subFolders, folders);
  for (const record of records) {
    await putFolder(record); // never rejects — store writes swallow internally
  }
  return records.length;
}

async function sweep(): Promise<void> {
  // in-flight guard: a stalled sweep (dead-connection upload) must not let
  // interval ticks queue a burst of sweeps behind it — later ticks no-op
  // until the active one settles
  if (running || !driveIsConnected()) return;
  running = true;
  try {
    const notebooks = await listNotebooks();
    let backups = await driveListBackups(); // ONE query for the whole sweep
    backups = await removeDuplicateBackups(backups); // self-heal same-id / same-content dupes
    await reconcileFoldersToDrive();
    const ids = pickAutoPushes(notebooks, backups);
    let pushed = 0;
    let failed = 0;
    for (const id of ids) {
      // user hit Disconnect mid-sweep — drop the rest, don't push with a
      // cleared token
      if (!driveIsConnected()) break;
      const nb = notebooks.find((n) => n.id === id);
      if (!nb) continue;
      try {
        const res = await syncNotebookToDrive(nb, undefined, backups);
        if (res.action === 'push') pushed += 1;
      } catch {
        failed += 1;
      }
    }
    lastRunAt = Date.now();
    lastError = failed > 0 ? `${failed} note${failed === 1 ? '' : 's'} failed this sweep` : null;
    if (pushed > 0 || failed > 0) {
      announce({
        summary: failed > 0 ? `Auto-backup: ${pushed} pushed, ${failed} failed` : `Auto-backup: ${pushed} note${pushed === 1 ? '' : 's'} backed up`,
        at: lastRunAt,
      });
    }
  } catch (err) {
    lastRunAt = Date.now();
    lastError = err instanceof Error ? err.message : 'Auto-backup failed';
  } finally {
    running = false;
  }
}

/** Begin sweeping (no-op when already running). Kicks one sweep immediately. */
export function startAutoSync(): void {
  if (timer) return;
  timer = setInterval(() => {
    chain = chain.then(sweep, sweep);
  }, INTERVAL_MS);
  chain = chain.then(sweep, sweep);
}

/** One-shot sweep with no recurring timer — the library view (no note open)
 * uses this instead of holding an interval for the page's lifetime. */
export function runAutoSyncOnce(): void {
  chain = chain.then(sweep, sweep);
}

export function stopAutoSync(): void {
  if (timer) clearInterval(timer);
  timer = null;
  chain = Promise.resolve(); // drop queued ticks — a restart starts clean
}
