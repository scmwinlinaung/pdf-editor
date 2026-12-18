'use client';

// LibraryView — the notes home: notebook grid with create/rename/duplicate/
// delete + thumbnails. Import PDF / backup / sync arrive in later phases.

import { useCallback, useEffect, useRef, useState } from 'react';
import { Archive, Clock, FileText, FilePlus2, HardDriveUpload, MoreVertical, Pencil, Plus, Copy, Trash2 } from 'lucide-react';
import {
  createNotebook,
  createPage,
  PAPER_ASPECTS,
  type NoteNotebook,
  type NotePage,
} from '@winlinaung/ink-engine/core';
import {
  deleteNotebookCascade,
  listNotebooks,
  listPages,
  putNotebook,
  putPages,
} from '@winlinaung/ink-engine/web';
import { renderPageThumb } from '@winlinaung/ink-engine/web';
import { importPdfAsNotebook } from '@/lib/notes/importPdf';
import { parseBackupZip, restoreBackup } from '@/lib/notes/backup';
import { DriveSyncSection } from './DriveSyncSection';
import { InstallAppButton } from './InstallAppButton';
import { driveConnect, driveDisconnect, driveIsConnected, driveListBackups, drivePull, hasDriveClientId, removeDuplicateBackups, type DriveBackupInfo } from '@/lib/notes/sync/googleDrive';
import { startAutoSync, stopAutoSync } from '@/lib/notes/sync/autoSync';
import { syncNotebookToDrive } from '@/lib/notes/sync/syncService';

function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export function LibraryView({ onOpen }: { onOpen(id: string): void }) {
  const [notebooks, setNotebooks] = useState<NoteNotebook[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [menuId, setMenuId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    const list = await listNotebooks();
    setNotebooks(list);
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
        const id = await restoreBackup(parsed);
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
        const id = await importPdfAsNotebook(file);
        await reload();
        onOpen(id);
      } catch {
        window.alert('Could not import that PDF. Try a different file.');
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

  /** Back up every notebook (sequential, one Drive query per note).
   * Connecting counts as consent — driveToggle runs this right after OAuth. */
  const syncAllNotes = useCallback(async () => {
    setDriveBusy(true);
    try {
      let pushed = 0;
      let current = 0;
      let restored = 0;
      let conflicts = 0;
      const failures: string[] = [];
      for (let i = 0; i < notebooks.length; i += 1) {
        const nb = notebooks[i];
        setDriveMsg(`Backing up “${nb.name}” (${i + 1}/${notebooks.length})…`);
        try {
          const res = await syncNotebookToDrive(nb);
          if (res.action === 'push') pushed += 1;
          else if (res.action === 'none') current += 1;
          else if (res.action === 'pull') restored += 1;
          else conflicts += 1;
        } catch (err) {
          failures.push(`“${nb.name}”: ${err instanceof Error ? err.message : 'sync failed'}`);
        }
      }
      if (restored + conflicts > 0) await reload();
      const parts: string[] = [];
      if (pushed) parts.push(`${pushed} note${pushed === 1 ? '' : 's'} backed up`);
      if (current) parts.push(`${current} already up to date`);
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
        const id = await restoreBackup(await parseBackupZip(blob));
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
      await putNotebook(nb);
      await putPages([page]);
      onOpen(nb.id);
    } finally {
      setCreating(false);
    }
  }, [creating, onOpen]);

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
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Your notes</h1>
          <p className="mt-1 text-sm text-slate-500">
            Handwritten notes stored privately on this device — nothing is uploaded.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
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
            {importing ? 'Importing…' : 'Import PDF'}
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
                {driveConnected && notebooks.length > 0 && (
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

      {notebooks.length === 0 ? (
        <div className="mt-16 rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
          <p className="mt-3 font-medium text-slate-600">No notes yet</p>
          <p className="mt-1 text-sm text-slate-400">
            Create your first note and write with a pen, finger, or mouse.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {notebooks.map((nb) => (
            <div
              key={nb.id}
              className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => onOpen(nb.id)}
                className="block w-full text-left"
                aria-label={`Open ${nb.name}`}
              >
                <div className="aspect-[3/4] w-full overflow-hidden bg-slate-50">
                  {thumbs[nb.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumbs[nb.id]} alt="" className="h-full w-full object-cover object-top" />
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
              <button
                type="button"
                aria-label={`Options for ${nb.name}`}
                aria-expanded={menuId === nb.id}
                onClick={() => setMenuId((v) => (v === nb.id ? null : nb.id))}
                className="absolute right-2 top-2 rounded-lg bg-white/90 p-1.5 text-slate-500 opacity-0 shadow transition-opacity hover:text-slate-900 focus:opacity-100 group-hover:opacity-100"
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
