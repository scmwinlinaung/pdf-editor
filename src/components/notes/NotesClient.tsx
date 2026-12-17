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
  // The token is memory-only, so a refresh ALWAYS needs a fresh token — but
  // GIS's popup needs a user gesture, which page load doesn't have. So:
  // try the gesture-less flow first (works in some browser states), and
  // when the popup is blocked, finish the reconnect on the FIRST click —
  // inside a click handler the popup is allowed and, with the grant
  // already remembered, flashes open and closed with no consent screen.
  useEffect(() => {
    let cancelled = false;
    const onReconnected = () => {
      if (cancelled) return;
      startAutoSync(); // kicks an immediate sweep
      announceAutoSync('Reconnected to Google Drive — backing up your notes…', true);
    };
    const kick = () => {
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
      void driveTrySilentConnect().then((ok) => {
        if (ok) onReconnected();
      });
    };
    const armGestureFallback = () => {
      window.addEventListener('pointerdown', kick);
      window.addEventListener('keydown', kick);
    };
    void (async () => {
      if (driveIsConnected()) {
        startAutoSync();
        return;
      }
      const ok = await driveTrySilentConnect();
      if (cancelled) return;
      if (ok) onReconnected();
      else armGestureFallback();
    })();
    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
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
