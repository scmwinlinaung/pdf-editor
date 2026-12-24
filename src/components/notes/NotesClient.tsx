'use client';

// NotesClient — library ↔ editor state machine over a single /notes/ route.
// Deep links use location.hash (#n=<notebookId>) so they survive static
// hosting and refresh without dynamic routes. Also owns the Drive
// auto-backup lifecycle: returning visitors with a previous connection get a
// silent Google reconnect, then sweeps keep every note backed up while a
// note is OPEN (the editing session owns the recurring timer). With no note
// open there is no timer — connecting runs a one-shot sweep, and closing the
// editor pushes the just-edited note immediately (see NoteEditorHost).

import { useCallback, useEffect, useRef, useState } from 'react';
import { LibraryView } from './LibraryView';
import { NoteEditorHost } from './NoteEditorHost';
import { driveCompleteRedirectAuth, driveIsConnected, driveTrySilentConnect } from '@/lib/notes/sync/googleDrive';
import { announceAutoSync, runAutoSyncOnce, startAutoSync, stopAutoSync } from '@/lib/notes/sync/autoSync';

function notebookIdFromHash(): string | null {
  const m = /^#n=([\w-]+?)(?:&f=([\w-]+))?$/.exec(window.location.hash);
  return m ? m[1] : null;
}

/** current library folder from the hash (#f=<folderId>, exclusive of #n=) */
function folderIdFromHash(): string | null {
  if (/^#n=/.test(window.location.hash)) return null; // open editor owns the hash
  const m = /^#f=([\w-]+)$/.exec(window.location.hash);
  return m ? m[1] : null;
}

export function NotesClient() {
  const [activeId, setActiveId] = useState<string | null>(null);
  // the Drive effects below mount before this state's first render — a ref
  // lets them see the deep-linked editor without a stale closure
  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;

  /** resume background backups for the current view: an open editing session
   * gets the recurring sweep, the library gets a one-shot pass (no timer) */
  const resumeAutoSync = useCallback(() => {
    if (activeIdRef.current && driveIsConnected()) startAutoSync();
    else runAutoSyncOnce();
  }, []);

  // the recurring sweep exists only while a note is open — closing it (or
  // landing in the library) tears the timer down; the editor's close handler
  // pushes that note immediately either way
  useEffect(() => {
    if (activeId && driveIsConnected()) startAutoSync();
    else stopAutoSync();
  }, [activeId]);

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
          resumeAutoSync(); // sweep pushes every not-yet-backed-up note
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
      resumeAutoSync(); // kicks an immediate sweep (no-op if already sweeping)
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
        resumeAutoSync();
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

  // folder context around editor open/close: opening from inside a folder
  // keeps it in the hash so closing the editor lands back in that folder
  const folderAtOpenRef = useRef<string | null>(null);

  const open = useCallback((id: string, folderId?: string | null) => {
    folderAtOpenRef.current = folderId ?? null;
    window.location.hash = folderId ? `n=${id}&f=${folderId}` : `n=${id}`;
    setActiveId(id);
  }, []);

  const close = useCallback(() => {
    // replaceState keeps the back button from re-opening the just-closed
    // editor; restore the folder view the note was opened from
    const folderId = folderAtOpenRef.current;
    if (folderId) {
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}#f=${folderId}`);
    } else {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setActiveId(null);
  }, []);

  return activeId ? <NoteEditorHost notebookId={activeId} onClose={close} /> : <LibraryView onOpen={open} />;
}
