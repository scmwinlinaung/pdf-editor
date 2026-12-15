// Pure sync decision logic — last-writer-wins on updatedAt, dirty local
// always survives as a conflict copy (nothing is ever auto-deleted).

export interface LocalSyncState {
  /** notebook updatedAt (epoch ms) */
  updatedAt: number;
  /** has local changes not yet pushed */
  dirty: boolean;
}

export interface RemoteSyncState {
  updatedAt: number;
}

export type SyncAction = 'push' | 'pull' | 'conflict-pull-keep-local' | 'none';

export function resolveSync(local: LocalSyncState, remote: RemoteSyncState | null): SyncAction {
  if (!remote) return 'push';
  if (local.updatedAt > remote.updatedAt) return 'push';
  if (remote.updatedAt > local.updatedAt) {
    return local.dirty ? 'conflict-pull-keep-local' : 'pull';
  }
  return local.dirty ? 'push' : 'none';
}
