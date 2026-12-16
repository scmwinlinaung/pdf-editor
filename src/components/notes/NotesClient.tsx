'use client';

// NotesClient — library ↔ editor state machine over a single /notes/ route.
// Deep links use location.hash (#n=<notebookId>) so they survive static
// hosting and refresh without dynamic routes.

import { useCallback, useEffect, useState } from 'react';
import { LibraryView } from './LibraryView';
import { NoteEditorHost } from './NoteEditorHost';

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
