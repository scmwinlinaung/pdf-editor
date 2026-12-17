// Background auto-backup — the "connect once" promise: while a Drive session
// is alive, sweep every minute and push anything local-newer or not yet
// backed up. Pulls and conflicts are deliberately left for explicit user
// action — importing a remote copy into the library is too surprising to do
// silently. Announces each sweep on window event 'notes-autosync' so any
// mounted view (library panel, editor) can surface progress.

import { listNotebooks } from '@winlinaung/ink-engine/web';
import { driveIsConnected, driveListBackups, removeDuplicateBackups, type DriveBackupInfo } from './googleDrive';
import { syncNotebookToDrive } from './syncService';

const INTERVAL_MS = 60_000;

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
 * sweep), and remote-newer notes are conflicts that stay user-driven. */
export function pickAutoPushes(
  notebooks: Array<{ id: string; updatedAt: number }>,
  backups: DriveBackupInfo[],
): string[] {
  return notebooks
    .filter((nb) => {
      const remote = backups.find((b) => b.notebookId === nb.id) ?? null;
      if (!remote) return true;
      return nb.updatedAt > remote.updatedAt;
    })
    .map((nb) => nb.id);
}

let timer: ReturnType<typeof setInterval> | null = null;
let chain: Promise<unknown> = Promise.resolve();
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

async function sweep(): Promise<void> {
  if (!driveIsConnected()) return;
  try {
    const notebooks = await listNotebooks();
    let backups = await driveListBackups(); // ONE query for the whole sweep
    backups = await removeDuplicateBackups(backups); // self-heal same-id / same-content dupes
    const ids = pickAutoPushes(notebooks, backups);
    let pushed = 0;
    let failed = 0;
    for (const id of ids) {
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

export function stopAutoSync(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
