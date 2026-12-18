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
import { driveCompleteRedirectAuth, driveIsConnected, driveTrySilentConnect } from '@/lib/notes/sync/googleDrive';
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

  // Google redirects back to /notes/?code=… in two shapes. POPUP flow: this
  // app mounts inside the popup (window.opener set) — hand the code to the
  // opener tab (waiting inside driveConnect) and close ourselves. REDIRECT
  // flow: an installed standalone app can't open popups, so the whole
  // window navigated there and returned — finish the token exchange here.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const error = params.get('error');
    if (!code && !error) return;
    if (window.opener) {
      window.history.replaceState(null, '', window.location.pathname);
      window.opener.postMessage(
        { source: 'pdfeditor-drive-auth', code, error, state: params.get('state') },
        window.location.origin,
      );
      window.close();
      return;
    }
    // Standalone: the params stay in the URL here — driveCompleteRedirectAuth
    // reads them itself (and cleans the URL once it owns the completion).
    void (async () => {
      try {
        if (await driveCompleteRedirectAuth()) {
          startAutoSync(); // sweep pushes every not-yet-backed-up note
          announceAutoSync('Connected to Google Drive — backing up your notes…', true);
        } else {
          // stale ?code= URL with no stored verifier — just clean it up
          window.history.replaceState(null, '', window.location.pathname);
        }
      } catch (err) {
        announceAutoSync(err instanceof Error ? err.message : 'Drive sign-in failed.', false);
      }
    })();
  }, []);

  // Drive lifecycle for this visit: resume the session silently when the
  // user connected before, then keep every note backed up in the background.
  // Reconnecting is a refresh-token fetch — no popup, no gesture — so page
  // load and mid-visit token expiry (the sweep's 401 fires
  // 'notes-drive-expired') both self-heal invisibly. When the refresh token
  // is missing or dead (revoked in Google settings, storage cleared), the
  // panel shows Connect again and the interactive connect restores it.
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
    const onExpired = () => {
      void attempt().then((ok) => {
        if (!ok && !cancelled) {
          announceAutoSync('Drive session ended — tap Connect Google Drive to resume backups.', false);
        }
      });
    };
    // silent retry on the first interaction — covers an offline page load
    // (the refresh fetch itself needs no gesture, unlike the old popup)
    const kick = () => {
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
      void attempt();
    };
    void (async () => {
      if (driveIsConnected()) {
        startAutoSync();
        return;
      }
      const ok = await attempt();
      if (!ok && !cancelled) {
        window.addEventListener('pointerdown', kick);
        window.addEventListener('keydown', kick);
        announceAutoSync('Google Drive reconnect failed — will retry on your next tap. Connect to re-authorize.', false);
      }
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
