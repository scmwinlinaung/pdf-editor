'use client';

// NotesClient — library ↔ editor state machine over a single /notes/ route.
// Deep links use location.hash (#n=<notebookId>) so they survive static
// hosting and refresh without dynamic routes. Also owns the Drive
// auto-backup lifecycle: returning visitors with a previous connection get a
// silent Google reconnect, then background sweeps keep every note backed up
// until they explicitly Disconnect.

import { useCallback, useEffect, useState } from 'react';
import { LibraryView } from './LibraryView';
import { NoteEditorHost } from './NoteEditorHost';
import { driveIsConnected, driveTrySilentConnect } from '@/lib/notes/sync/googleDrive';
import { announceAutoSync, startAutoSync, stopAutoSync } from '@/lib/notes/sync/autoSync';

function notebookIdFromHash(): string | null {
  const m = /^#n=([\w-]+)$/.exec(window.location.hash);
  return m ? m[1] : null;
}

export function NotesClient() {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    setActiveId(notebookIdFromHash());
    const onHash = () => setActiveId(notebookIdFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Drive lifecycle for this visit: resume the session silently when the
  // user connected before, then keep every note backed up in the background.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (driveIsConnected()) {
        startAutoSync();
        return;
      }
      const ok = await driveTrySilentConnect();
      if (cancelled) return;
      if (ok) {
        startAutoSync(); // kicks an immediate sweep
        announceAutoSync('Reconnected to Google Drive — backing up your notes…', true);
      }
    })();
    return () => {
      cancelled = true;
      stopAutoSync();
    };
  }, []);

  const open = useCallback((id: string) => {
    window.location.hash = `n=${id}`;
    setActiveId(id);
  }, []);

  const close = useCallback(() => {
    // replaceState keeps the back button from re-opening the just-closed editor
    history.replaceState(null, '', window.location.pathname + window.location.search);
    setActiveId(null);
  }, []);

  return activeId ? <NoteEditorHost notebookId={activeId} onClose={close} /> : <LibraryView onOpen={open} />;
}
