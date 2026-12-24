'use client';

// LibraryView — the notes home: folder cards + notebook grid with create/
// rename/duplicate/delete/move-to-folder + thumbnails, mirrored 1:1 into
// Drive subfolders by the background sweep.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  ChevronRight,
  Clock,
  FileText,
  FilePlus2,
  FolderInput,
  FolderOpen,
  FolderPlus,
  HardDriveUpload,
  MoreVertical,
  Pencil,
  Plus,
  Copy,
  Trash2,
} from 'lucide-react';
import {
  createNotebook,
  createPage,
  PAPER_ASPECTS,
  type NoteFolder,
  type NoteNotebook,
  type NotePage,
} from '@winlinaung/ink-engine/core';
import {
  deleteFolder as storeDeleteFolder,
  deleteNotebookCascade,
  listNotebooks,
  listPages,
  putFolder as storePutFolder,
  putNotebook,
  putPages,
  putSyncMeta,
} from '@winlinaung/ink-engine/web';
import { renderPageThumb } from '@winlinaung/ink-engine/web';
import { importPdfAsNotebook, importImageAsNotebook, isImageImport } from '@/lib/notes/importPdf';
import { parseBackupZip, restoreBackup } from '@/lib/notes/backup';
import { createLibraryFolder, listLibraryFolders, normalizeFolderName, resolveOrCreateFolder } from '@/lib/notes/folders';
import { DriveSyncSection } from './DriveSyncSection';
import { InstallAppButton } from './InstallAppButton';
import { driveConnect, driveDisconnect, driveIsConnected, driveListBackups, drivePull, hasDriveClientId, removeDuplicateBackups, type DriveBackupInfo } from '@/lib/notes/sync/googleDrive';
import { reconcileDriveFoldersToLocal, startAutoSync, stopAutoSync } from '@/lib/notes/sync/autoSync';
import { pickRemotePulls, syncNotebookToDrive } from '@/lib/notes/sync/syncService';

function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export function LibraryView({ onOpen }: { onOpen(id: string, folderId?: string | null): void }) {
  const [notebooks, setNotebooks] = useState<NoteNotebook[]>([]);
  const [folders, setFolders] = useState<NoteFolder[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);
  // a note's ⋯ menu flips to a folder picker when this is set
  const [moveMenuFor, setMoveMenuFor] = useState<string | null>(null);
  // drag-and-drop filing: a dragged note card highlights the folder (or the
  // breadcrumb root) it hovers; drop = move. HTML5 DnD is desktop-only, so
  // the ⋯ "Move to folder…" menu stays as the touch-device fallback.
  const [dragNoteId, setDragNoteId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null); // folder id | 'root'
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [importing, setImporting] = useState(false);
  // current library location: null = root (hash #f=<folderId>; exclusive of
  // the editor's #n=, which this view never sees)
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  // folder navigation rides the hash so refresh/back keep the view
  useEffect(() => {
    const readHash = () => {
      const m = /^#f=([\w-]+)$/.exec(window.location.hash);
      setCurrentFolderId(m ? m[1] : null);
    };
    readHash();
    window.addEventListener('hashchange', readHash);
    return () => window.removeEventListener('hashchange', readHash);
  }, []);

  const navigateToFolder = useCallback((folderId: string | null) => {
    // updateStateOfHash — set the hash and let the listener sync state
    if (folderId) window.location.hash = `f=${folderId}`;
    else history.replaceState(null, '', window.location.pathname + window.location.search);
    setCurrentFolderId(folderId); // replaceState doesn't fire hashchange
  }, []);

  const reload = useCallback(async () => {
    const [list, folderList] = await Promise.all([listNotebooks(), listLibraryFolders()]);
    setNotebooks(list);
    setFolders(folderList);
    // thumbnails: first page of each notebook, rendered lazily after paint
    void (async () => {
      const next: Record<string, string> = {};
      for (const nb of list.slice(0, 24)) {
        const pages = await listPages(nb.id);
        if (pages[0]) next[nb.id] = renderPageThumb(pages[0]);
      }
      setThumbs((prev) => ({ ...prev, ...next }));
    })();
  }, []);

  const restoreBackupFile = useCallback(
    async (file: File) => {
      try {
        const parsed = await parseBackupZip(file);
        const id = await restoreBackup(parsed, resolveOrCreateFolder);
        await reload();
        onOpen(id);
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Could not restore that backup.');
      }
    },
    [reload, onOpen],
  );

  const importPdf = useCallback(
    async (file: File) => {
      if (importing) return;
      setImporting(true);
      try {
        const id = isImageImport(file) ? await importImageAsNotebook(file) : await importPdfAsNotebook(file);
        await reload();
        onOpen(id);
      } catch {
        window.alert('Could not import that file. PDFs and images (PNG/JPEG) work best.');
      } finally {
        setImporting(false);
      }
    },
    [importing, reload, onOpen],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  // Google Drive backup (opt-in; no-op unless a client id is configured)
  const [driveOpen, setDriveOpen] = useState(false);
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveMsg, setDriveMsg] = useState('');
  const [driveBackups, setDriveBackups] = useState<DriveBackupInfo[]>([]);
  // the access token lives in module memory, so it survives in-site
  // navigation (notes → tools → notes) even though this component remounts —
  // reflect that instead of showing a stale "Connect" state
  useEffect(() => {
    if (driveIsConnected()) setDriveConnected(true);
  }, []);
  // surface background auto-backup sweeps in the panel — the silent reconnect
  // can land after this component mounted, so refresh the connected state too
  useEffect(() => {
    const onAuto = (e: Event) => {
      const detail = (e as CustomEvent<{ summary: string }>).detail;
      setDriveConnected(driveIsConnected());
      if (detail?.summary) setDriveMsg(detail.summary);
    };
    window.addEventListener('notes-autosync', onAuto);
    return () => window.removeEventListener('notes-autosync', onAuto);
  }, []);

  /** Two-way sync: pull remote notes this device has never seen (one-click
   * restore on a fresh device), then back up every local notebook.
   * Connecting counts as consent — driveToggle runs this right after OAuth. */
  const syncAllNotes = useCallback(async () => {
    setDriveBusy(true);
    try {
      let pushed = 0;
      let current = 0;
      let restored = 0;
      let pulled = 0;
      let conflicts = 0;
      const failures: string[] = [];
      // folders first: pulled/restored notes file into records that already
      // carry their Drive mirror — empty Drive folders reappear here too
      try {
        await reconcileDriveFoldersToLocal();
      } catch (err) {
        failures.push(`Folders: ${err instanceof Error ? err.message : 'reconcile failed'}`);
      }
      // ONE backup-list query for the whole run (each syncNotebookToDrive
      // call below would otherwise cost its own full tree walk)
      const backups = await removeDuplicateBackups(await driveListBackups());
      // pull half: mirrors syncNotebookToDrive's pull path — notes whose
      // notebookId is unknown locally are imported (resolveOrCreateFolder
      // files them, minting the folder when needed); remote-newer notes
      // with a local twin are the loop below's conflict handling instead
      const pulls = pickRemotePulls(notebooks, backups);
      for (let i = 0; i < pulls.length; i += 1) {
        const remote = pulls[i];
        setDriveMsg(`Restoring “${remote.name.replace(/\.notes\.zip$/, '')}” (${i + 1}/${pulls.length})…`);
        try {
          const blob = await drivePull(remote.fileId);
          const parsed = await parseBackupZip(blob);
          const restoredId = await restoreBackup(parsed, resolveOrCreateFolder);
          // mark synced so the next sweep doesn't see the restored copy
          // (updatedAt = now) as local-newer and re-push it — the twin
          // fingerprint check backstops anyway, this keeps it clean
          await putSyncMeta({
            notebookId: restoredId,
            lastSyncedRev: 0,
            lastSyncedAt: Date.now(),
            driveFileId: remote.fileId,
            dirty: false,
          });
          pulled += 1;
        } catch (err) {
          failures.push(`“${remote.name}”: ${err instanceof Error ? err.message : 'restore failed'}`);
        }
      }
      for (let i = 0; i < notebooks.length; i += 1) {
        const nb = notebooks[i];
        setDriveMsg(`Backing up “${nb.name}” (${i + 1}/${notebooks.length})…`);
        try {
          const res = await syncNotebookToDrive(nb, undefined, backups);
          if (res.action === 'push') pushed += 1;
          else if (res.action === 'none') current += 1;
          else if (res.action === 'pull') restored += 1;
          else conflicts += 1;
        } catch (err) {
          failures.push(`“${nb.name}”: ${err instanceof Error ? err.message : 'sync failed'}`);
        }
      }
      if (restored + conflicts + pulled > 0) await reload();
      const parts: string[] = [];
      if (pushed) parts.push(`${pushed} note${pushed === 1 ? '' : 's'} backed up`);
      if (current) parts.push(`${current} already up to date`);
      if (pulled) parts.push(`${pulled} pulled from Drive`);
      if (restored) parts.push(`${restored} restored from Drive`);
      if (conflicts) parts.push(`${conflicts} conflict${conflicts === 1 ? '' : 's'} — both versions kept`);
      if (failures.length) parts.push(`Failed: ${failures.join('; ')}`);
      setDriveMsg(parts.join(' · ') || 'No notes to back up yet.');
      setDriveBackups(await removeDuplicateBackups(await driveListBackups()));
    } finally {
      setDriveBusy(false);
    }
  }, [notebooks, reload]);

  const driveToggle = useCallback(async () => {
    setDriveMsg('');
    if (driveConnected) {
      driveDisconnect();
      stopAutoSync(); // explicit off — no more background sweeps
      setDriveConnected(false);
      setDriveBackups([]);
      return;
    }
    if (!hasDriveClientId()) {
      setDriveMsg('Drive backup needs a Google OAuth client id (NEXT_PUBLIC_GOOGLE_CLIENT_ID) configured by the site owner.');
      return;
    }
    setDriveBusy(true);
    try {
      await driveConnect();
      setDriveConnected(driveIsConnected());
      setDriveBackups(await removeDuplicateBackups(await driveListBackups()));
      await syncAllNotes(); // connecting counts as consent to back up
      startAutoSync(); // then keep backing up every minute
    } catch (err) {
      setDriveMsg(err instanceof Error ? err.message : 'Drive connect failed.');
    } finally {
      setDriveBusy(false);
    }
  }, [driveConnected, syncAllNotes]);

  const syncNotebook = useCallback(
    async (nb: NoteNotebook) => {
      setMenuId(null);
      if (!driveIsConnected()) {
        setDriveMsg('Connect Google Drive first.');
        setDriveOpen(true);
        return;
      }
      setDriveBusy(true);
      setDriveMsg(`Syncing “${nb.name}”…`);
      try {
        const res = await syncNotebookToDrive(nb);
        setDriveMsg(res.message);
        setDriveBackups(await removeDuplicateBackups(await driveListBackups()));
      } catch (err) {
        setDriveMsg(err instanceof Error ? err.message : 'Sync failed.');
      } finally {
        setDriveBusy(false);
      }
    },
    [],
  );

  const restoreFromDrive = useCallback(
    async (fileId: string) => {
      setDriveBusy(true);
      try {
        const blob = await drivePull(fileId);
        const parsed = await parseBackupZip(blob);
        const id = await restoreBackup(parsed, resolveOrCreateFolder);
        await reload();
        onOpen(id);
      } catch (err) {
        setDriveMsg(err instanceof Error ? err.message : 'Restore failed.');
      } finally {
        setDriveBusy(false);
      }
    },
    [reload, onOpen],
  );

  const createNew = useCallback(async () => {
    if (creating) return;
    setCreating(true);
    try {
      const nb = createNotebook('Untitled note');
      const page = createPage(nb.id, 0, PAPER_ASPECTS[nb.paper]);
      nb.pageCount = 1;
      if (currentFolderId) nb.folderId = currentFolderId; // created inside the open folder
      await putNotebook(nb);
      await putPages([page]);
      onOpen(nb.id, currentFolderId);
    } finally {
      setCreating(false);
    }
  }, [creating, onOpen, currentFolderId]);

  // ---- folders ----

  const createFolderFlow = useCallback(async () => {
    const name = normalizeFolderName(newFolderName);
    if (!name) return;
    await createLibraryFolder(name);
    setNewFolderName('');
    setNewFolderOpen(false);
    await reload();
  }, [newFolderName, reload]);

  const renameFolder = useCallback(
    async (folder: NoteFolder, name: string) => {
      const next = { ...folder, name: normalizeFolderName(name) || folder.name, updatedAt: Date.now() };
      await storePutFolder(next); // Drive rename materializes on the next sweep
      setRenamingId(null);
      await reload();
    },
    [reload],
  );

  const removeFolder = useCallback(
    async (folder: NoteFolder) => {
      const inside = notebooks.filter((nb) => nb.folderId === folder.id);
      const warning =
        inside.length === 0
          ? `Delete the folder “${folder.name}”?`
          : inside.length === 1
            ? `Delete the folder “${folder.name}” and the 1 note inside it (“${inside[0].name}”)?\n\nThis permanently deletes the note and all its pages from this device. This cannot be undone.`
            : `Delete the folder “${folder.name}” and the ${inside.length} notes inside it?\n\nThis permanently deletes those notes and all their pages from this device. This cannot be undone.`;
      if (!window.confirm(warning)) return;
      // cascade: every note under the folder is deleted with it (their Drive
      // backups are intentionally kept — that's the recovery path)
      for (const nb of inside) {
        await deleteNotebookCascade(nb.id);
      }
      await storeDeleteFolder(folder.id);
      if (currentFolderId === folder.id) navigateToFolder(null);
      await reload();
    },
    [notebooks, currentFolderId, navigateToFolder, reload],
  );

  const moveToFolder = useCallback(
    async (nb: NoteNotebook | null, folderId: string | null) => {
      setMenuId(null);
      setMoveMenuFor(null);
      setDragNoteId(null);
      setDropTargetId(null);
      if (!nb) return;
      const { folderId: _old, ...rest } = nb;
      void _old;
      const next: NoteNotebook = folderId ? { ...rest, folderId } : rest;
      await putNotebook({ ...next, updatedAt: Date.now() });
      await reload();
    },
    [reload],
  );

  const duplicate = useCallback(
    async (nb: NoteNotebook) => {
      const copy = createNotebook(`${nb.name} (copy)`, nb.paper);
      const pages = await listPages(nb.id);
      const copies: NotePage[] = pages.map((p, i) => {
        const c = structuredClone(p);
        c.id = createPage(copy.id, i, p.aspect).id;
        c.notebookId = copy.id;
        c.order = i;
        c.rev = 1;
        c.ocr = undefined;
        return c;
      });
      copy.pageCount = copies.length;
      copy.createdAt = Date.now();
      copy.updatedAt = Date.now();
      if (nb.folderId) copy.folderId = nb.folderId; // stay in the source's folder
      await putNotebook(copy);
      await putPages(copies);
      await reload();
    },
    [reload],
  );

  const remove = useCallback(
    async (nb: NoteNotebook) => {
      if (!window.confirm(`Delete “${nb.name}” and all its pages? This cannot be undone.`)) return;
      await deleteNotebookCascade(nb.id);
      await reload();
    },
    [reload],
  );

  const rename = useCallback(
    async (nb: NoteNotebook, name: string) => {
      // empty is allowed — migrateNotebook normalizes it to 'Untitled note'
      const next = { ...nb, name: name.trim(), updatedAt: Date.now() };
      await putNotebook(next);
      setRenamingId(null);
      await reload();
    },
    [reload],
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Your notes</h1>
          <p className="mt-1 text-sm text-slate-500">
            Handwritten notes stored privately on this device — nothing is uploaded.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap sm:shrink-0">
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void importPdf(file);
            }}
          />
          <input
            ref={backupInputRef}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void restoreBackupFile(file);
            }}
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Archive className="h-4 w-4" aria-hidden="true" /> Restore backup
          </button>
          <button
            type="button"
            onClick={() => pdfInputRef.current?.click()}
            disabled={importing}
            className="flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            {importing ? 'Importing…' : 'Import PDF or image'}
          </button>
          <button
            type="button"
            onClick={() => { setNewFolderOpen((v) => !v); setNewFolderName(''); }}
            className="flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FolderPlus className="h-4 w-4" aria-hidden="true" /> New folder
          </button>
          <button
            type="button"
            onClick={() => void createNew()}
            disabled={creating}
            className="flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> New note
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setDriveOpen((v) => !v)}
              aria-expanded={driveOpen}
              aria-label="Google Drive backup"
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold ${
                driveConnected ? 'border-emerald-300 text-emerald-700' : 'border-slate-300 text-slate-700'
              } hover:bg-slate-50`}
            >
              <HardDriveUpload className="h-4 w-4" aria-hidden="true" />
              Drive
            </button>
            {driveOpen && (
              <div className="absolute right-0 top-full z-20 mt-1 w-80 rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-xl">
                <button
                  type="button"
                  onClick={() => void driveToggle()}
                  disabled={driveBusy}
                  className="w-full rounded-lg bg-brand-600 px-3 py-2 font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {driveBusy ? 'Working…' : driveConnected ? 'Disconnect Drive' : 'Connect Google Drive'}
                </button>
                {/* visible on a fresh device too — the pull half of sync is
                    the whole point there (notebooks.length is 0) */}
                {driveConnected && (notebooks.length > 0 || driveBackups.length > 0) && (
                  <button
                    type="button"
                    onClick={() => void syncAllNotes()}
                    disabled={driveBusy}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Sync all notes
                  </button>
                )}
                {driveMsg && <p className="mt-2 text-xs text-slate-500">{driveMsg}</p>}
                {driveConnected && (
                  <p className="mt-2 text-xs text-emerald-700">
                    Backups go to the “pdfeditor-notes” folder in your Drive and run automatically every minute while
                    connected. Disconnect stops them.
                  </p>
                )}
                {driveConnected && driveBackups.length > 0 && (
                  <div className="mt-2 border-t border-slate-100 pt-2">
                    <p className="text-xs font-semibold text-slate-400">Restore from Drive</p>
                    {driveBackups.map((b) => (
                      <button
                        key={b.fileId}
                        type="button"
                        disabled={driveBusy}
                        onClick={() => void restoreFromDrive(b.fileId)}
                        className="mt-1 block w-full truncate rounded-lg px-2 py-1.5 text-left text-xs text-slate-600 hover:bg-slate-50"
                      >
                        {b.name.replace(/\.notes\.zip$/, '')} · {new Date(b.updatedAt).toLocaleString()}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <InstallAppButton />

      {newFolderOpen && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3" data-testid="new-folder">
          <input
            autoFocus
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void createFolderFlow();
              if (e.key === 'Escape') setNewFolderOpen(false);
            }}
            placeholder="Folder name"
            aria-label="Folder name"
            className="w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void createFolderFlow()}
            disabled={!normalizeFolderName(newFolderName)}
            className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => setNewFolderOpen(false)}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      )}

      {currentFolderId && (
        <nav className="mt-6 flex items-center gap-1 text-sm" aria-label="Folder">
          <button
            type="button"
            onClick={() => navigateToFolder(null)}
            onDragOver={(e) => {
              if (!dragNoteId) return;
              e.preventDefault();
              setDropTargetId('root');
            }}
            onDragLeave={() => setDropTargetId((v) => (v === 'root' ? null : v))}
            onDrop={(e) => {
              e.preventDefault();
              void moveToFolder(notebooks.find((nb) => nb.id === dragNoteId) ?? null, null);
            }}
            className={`rounded px-2 py-1 font-medium text-slate-600 hover:bg-slate-100 ${
              dropTargetId === 'root' ? 'ring-2 ring-brand-400 bg-brand-50' : ''
            }`}
          >
            All notes
          </button>
          <ChevronRight className="h-4 w-4 text-slate-300" aria-hidden="true" />
          <span className="px-2 py-1 font-semibold text-slate-900">{folders.find((f) => f.id === currentFolderId)?.name ?? 'Folder'}</span>
        </nav>
      )}

      {/* folder cards (root view only — folders are single-level) */}
      {!currentFolderId && folders.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {folders.map((folder) => {
            const count = notebooks.filter((nb) => nb.folderId === folder.id).length;
            return (
              <div
                key={folder.id}
                onDragOver={(e) => {
                  if (!dragNoteId) return;
                  e.preventDefault(); // allow the drop
                  e.dataTransfer.dropEffect = 'move';
                  setDropTargetId(folder.id);
                }}
                onDragLeave={(e) => {
                  // only clear when leaving this card entirely (children re-fire)
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDropTargetId((v) => (v === folder.id ? null : v));
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  void moveToFolder(notebooks.find((nb) => nb.id === dragNoteId) ?? null, folder.id);
                }}
                className={`group relative overflow-hidden rounded-xl border bg-white shadow-sm transition-shadow hover:shadow-md ${
                  dropTargetId === folder.id ? 'border-brand-500 ring-2 ring-brand-400 bg-brand-50' : 'border-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => navigateToFolder(folder.id)}
                  className="block w-full p-4 text-left"
                  aria-label={`Open folder ${folder.name}`}
                >
                  <FolderOpen className="h-8 w-8 text-brand-600" aria-hidden="true" />
                  {renamingId === folder.id ? (
                    <input
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => void renameFolder(folder, renameValue)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void renameFolder(folder, renameValue);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2 w-full rounded border border-slate-300 px-1.5 py-0.5 text-sm focus:outline-none"
                      aria-label="Folder name"
                    />
                  ) : (
                    <p className="mt-2 truncate text-sm font-medium text-slate-900">{folder.name}</p>
                  )}
                  <p className="mt-1 text-xs text-slate-400">{count} {count === 1 ? 'note' : 'notes'}</p>
                </button>
                {/* ⋯ always visible below md — touch devices have no hover,
                    so a hover-reveal menu is undiscoverable there */}
                <button
                  type="button"
                  aria-label={`Options for folder ${folder.name}`}
                  aria-expanded={menuId === folder.id}
                  onClick={() => { setMoveMenuFor(null); setMenuId((v) => (v === folder.id ? null : folder.id)); }}
                  className="absolute right-2 top-2 rounded-lg bg-white/90 p-1.5 text-slate-500 opacity-100 shadow transition-opacity hover:text-slate-900 focus:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                >
                  <MoreVertical className="h-4 w-4" aria-hidden="true" />
                </button>
                {menuId === folder.id && (
                  <div className="absolute right-2 top-10 z-10 w-40 rounded-xl border border-slate-200 bg-white py-1 text-sm shadow-xl">
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                      onClick={() => {
                        setRenamingId(folder.id);
                        setRenameValue(folder.name);
                        setMenuId(null);
                      }}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" /> Rename
                    </button>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-rose-600 hover:bg-rose-50"
                      onClick={() => {
                        setMenuId(null);
                        void removeFolder(folder);
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete folder
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {(() => {
        const visible = notebooks.filter((nb) => (nb.folderId ?? null) === currentFolderId);
        if (notebooks.length > 0 && visible.length === 0 && (currentFolderId || folders.length > 0)) {
          return (
            <div className="mt-8 rounded-2xl border-2 border-dashed border-slate-200 p-10 text-center">
              <p className="font-medium text-slate-600">{currentFolderId ? 'No notes in this folder' : 'No unfiled notes'}</p>
              <p className="mt-1 text-sm text-slate-400">Notes you create here stay here.</p>
            </div>
          );
        }
        return null;
      })()}

      {notebooks.length === 0 && folders.length === 0 ? (
        <div className="mt-16 rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
          <p className="mt-3 font-medium text-slate-600">No notes yet</p>
          <p className="mt-1 text-sm text-slate-400">
            Create your first note and write with a pen, finger, or mouse.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {notebooks
            .filter((nb) => (nb.folderId ?? null) === currentFolderId)
            .map((nb) => (
            <div
              key={nb.id}
              draggable={renamingId !== nb.id}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', nb.id); // required for Firefox to start the drag
                setDragNoteId(nb.id);
              }}
              onDragEnd={() => {
                setDragNoteId(null);
                setDropTargetId(null);
              }}
              className={`group relative overflow-hidden rounded-xl border bg-white shadow-sm transition-shadow hover:shadow-md ${
                dragNoteId === nb.id ? 'border-slate-300 opacity-50' : 'border-slate-200'
              } ${dropTargetId === nb.id ? 'border-brand-500' : ''}`}
            >
              <button
                type="button"
                onClick={() => onOpen(nb.id, currentFolderId)}
                className="block w-full text-left"
                aria-label={`Open ${nb.name}`}
              >
                <div className="aspect-[3/4] w-full overflow-hidden bg-slate-50">
                  {thumbs[nb.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumbs[nb.id]} alt="" draggable={false} className="h-full w-full object-cover object-top" />
                  ) : (
                    <div className="h-full w-full animate-pulse bg-slate-100" />
                  )}
                </div>
                <div className="p-3">
                  {renamingId === nb.id ? (
                    <input
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => void rename(nb, renameValue)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void rename(nb, renameValue);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      className="w-full rounded border border-slate-300 px-1.5 py-0.5 text-sm focus:outline-none"
                      aria-label="Note name"
                    />
                  ) : (
                    <p className="truncate text-sm font-medium text-slate-900">{nb.name || 'Untitled note'}</p>
                  )}
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {timeAgo(nb.updatedAt)} · {nb.pageCount} {nb.pageCount === 1 ? 'page' : 'pages'}
                  </p>
                </div>
              </button>
              {/* ⋯ always visible below md — touch devices have no hover,
                  so a hover-reveal menu is undiscoverable there */}
              <button
                type="button"
                aria-label={`Options for ${nb.name}`}
                aria-expanded={menuId === nb.id}
                onClick={() => setMenuId((v) => (v === nb.id ? null : nb.id))}
                className="absolute right-2 top-2 rounded-lg bg-white/90 p-1.5 text-slate-500 opacity-100 shadow transition-opacity hover:text-slate-900 focus:opacity-100 md:opacity-0 md:group-hover:opacity-100"
              >
                <MoreVertical className="h-4 w-4" aria-hidden="true" />
              </button>
              {menuId === nb.id && (
                <div className="absolute right-2 top-10 z-10 w-40 rounded-xl border border-slate-200 bg-white py-1 text-sm shadow-xl">
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setRenamingId(nb.id);
                      setRenameValue(nb.name);
                      setMenuId(null);
                    }}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" /> Rename
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setMoveMenuFor((v) => (v === nb.id ? null : nb.id));
                    }}
                  >
                    <FolderInput className="h-4 w-4" aria-hidden="true" /> Move to folder…
                  </button>
                  {moveMenuFor === nb.id && (
                    <div className="max-h-52 overflow-y-auto border-y border-slate-100 bg-slate-50/60 py-1">
                      {(currentFolderId ?? null) !== null && (
                        <button
                          type="button"
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-100"
                          onClick={() => void moveToFolder(nb, null)}
                        >
                          <FolderOpen className="h-4 w-4" aria-hidden="true" /> Root (All notes)
                        </button>
                      )}
                      {folders
                        .filter((f) => f.id !== nb.folderId)
                        .map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            className="flex w-full items-center gap-2 truncate px-3 py-2 text-left text-slate-700 hover:bg-slate-100"
                            onClick={() => void moveToFolder(nb, f.id)}
                          >
                            <FolderOpen className="h-4 w-4" aria-hidden="true" /> {f.name}
                          </button>
                        ))}
                      {folders.length === 0 && (
                        <p className="px-3 py-2 text-xs text-slate-400">No folders yet — create one above.</p>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setMenuId(null);
                      void duplicate(nb);
                    }}
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" /> Duplicate
                  </button>
                  {driveConnected && (
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                      onClick={() => void syncNotebook(nb)}
                    >
                      <HardDriveUpload className="h-4 w-4" aria-hidden="true" /> Sync to Drive
                    </button>
                  )}
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-rose-600 hover:bg-rose-50"
                    onClick={() => {
                      setMenuId(null);
                      void remove(nb);
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <DriveSyncSection />
    </div>
  );
}
