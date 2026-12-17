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
  // The token is memory-only and Google expires it after ~1 h, so a session
  // may need a fresh token at page load OR mid-visit (the sweep's 401
  // fires 'notes-drive-expired'). GIS's popup needs a user gesture, which
  // neither page load nor a timer has: try the gesture-less flow first
  // (works in some browser states), and when the popup is blocked, finish
  // the reconnect on the FIRST click — inside a click handler the popup is
  // allowed and, with the grant already remembered, flashes open and
  // closed with no consent screen.
  useEffect(() => {
    let cancelled = false;
    let busy = false;
    const onReconnected = () => {
      if (cancelled) return;
      startAutoSync(); // kicks an immediate sweep (no-op if already sweeping)
      announceAutoSync('Reconnected to Google Drive — backing up your notes…', true);
    };
    const attempt = async () => {
      if (busy || cancelled) return;
      busy = true;
      try {
        const ok = await driveTrySilentConnect();
        if (ok && !cancelled) onReconnected();
        return ok;
      } finally {
        busy = false;
      }
    };
    const kick = () => {
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
      void attempt();
    };
    const armGestureFallback = () => {
      window.addEventListener('pointerdown', kick);
      window.addEventListener('keydown', kick);
    };
    const onExpired = () => {
      void attempt().then((ok) => {
        if (!ok) armGestureFallback();
      });
    };
    void (async () => {
      if (driveIsConnected()) {
        startAutoSync();
        return;
      }
      const ok = await attempt();
      if (cancelled) return;
      if (!ok) armGestureFallback();
    })();
    window.addEventListener('notes-drive-expired', onExpired);
    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
      window.removeEventListener('notes-drive-expired', onExpired);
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
