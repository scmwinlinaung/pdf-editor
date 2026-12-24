'use client';

// useNoteDoc — loads a notebook + its pages into memory and owns ALL writes
// through the injected NoteStore. mutatePage is the single mutation path:
// snapshot → apply → rev bump → debounced save. Undo/redo history is per
// active page and lives here so there is exactly one owner of document state.
// Web hosts pass the IndexedDB store (the default); React Native hosts pass
// their NoteStore adapter.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clonePage,
  createPage,
  newId,
  PAPER_ASPECTS,
  type NoteNotebook,
  type NotePage,
} from '../core/model';
import { createPageSaver, type NoteStore } from '../core/store';
import { defaultNoteStore } from '../web/noteStore';

const UNDO_CAP = 49;

/** max interval between notebook updatedAt persists during writing — the
 * Drive auto-sync sweep's 15s quiet guard reads updatedAt from IndexedDB
 * (not React state), so without this the record stays stale while the user
 * writes and sweeps fire mid-stroke */
const NB_PERSIST_MS = 5000;

export interface UseNoteDoc {
  ready: boolean;
  notebook: NoteNotebook | null;
  pages: NotePage[];
  pageIndex: number;
  activePage: NotePage | null;
  canUndo: boolean;
  canRedo: boolean;
  setPageIndex(i: number): void;
  mutatePage(pageId: string, fn: (draft: NotePage) => NotePage, opts?: { undo?: 'snapshot' | 'none' }): void;
  undo(): void;
  redo(): void;
  /** create a page, navigate to it, and resolve with its id (null without a notebook) */
  addPage(): Promise<string | null>;
  /** append host-prepared pages (e.g. PDF-underlay pages), navigate to the
   * first one, and resolve with its id (null without a notebook) */
  addPages(newPages: NotePage[]): Promise<string | null>;
  duplicatePage(pageId: string): Promise<void>;
  removePage(pageId: string): Promise<void>;
  rename(name: string): Promise<void>;
  /** register a finished recording on the notebook */
  attachAudio(assetId: string): Promise<void>;
  flush(): Promise<void>;
}

export function useNoteDoc(
  notebookId: string | null,
  enabled: boolean,
  store: NoteStore = defaultNoteStore,
): UseNoteDoc {
  const [notebook, setNotebook] = useState<NoteNotebook | null>(null);
  const [pages, setPages] = useState<NotePage[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);
  const pastRef = useRef<NotePage[]>([]);
  const futureRef = useRef<NotePage[]>([]);
  const storeRef = useRef(store);
  storeRef.current = store;
  const saverRef = useRef(createPageSaver(600, (p) => storeRef.current.putPage(p)));
  const activeIdRef = useRef<string | null>(null);
  const notebookRef = useRef<NoteNotebook | null>(null);
  notebookRef.current = notebook;
  const nbPersistedAtRef = useRef(0);

  // load notebook + pages
  useEffect(() => {
    if (!enabled || !notebookId) {
      setReady(false);
      setNotebook(null);
      setPages([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      const nb = await storeRef.current.getNotebook(notebookId);
      if (cancelled) return;
      if (!nb) {
        setReady(true);
        return;
      }
      let loaded = await storeRef.current.listPages(nb.id);
      if (loaded.length === 0) {
        const first = createPage(nb.id, 0, PAPER_ASPECTS[nb.paper]);
        loaded = [first];
        await storeRef.current.putPages([first]);
        nb.pageCount = 1;
        await storeRef.current.putNotebook(nb);
      }
      if (cancelled) return;
      pastRef.current = [];
      futureRef.current = [];
      activeIdRef.current = loaded[0].id;
      setNotebook(nb);
      setPages(loaded);
      setPageIndex(0);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, notebookId]);

  const touchNotebook = useCallback(
    (nb: NoteNotebook): NoteNotebook => {
      const next = { ...nb, updatedAt: Date.now() };
      setNotebook(next);
      void storeRef.current.putNotebook(next);
      return next;
    },
    [],
  );

  const mutatePage = useCallback(
    (pageId: string, fn: (draft: NotePage) => NotePage, opts?: { undo?: 'snapshot' | 'none' }) => {
      setPages((prev) => {
        const idx = prev.findIndex((p) => p.id === pageId);
        if (idx === -1) return prev;
        const current = prev[idx];
        if (opts?.undo !== 'none') {
          pastRef.current = [...pastRef.current.slice(-UNDO_CAP + 1), current];
          futureRef.current = [];
        }
        // mutators are immutable (spread/filter/map — they never touch the
        // draft in place), so the draft and the undo snapshot share object
        // identity: no structuredClone per commit, which cost O(page ink) on
        // every pen-up and broke the stage's append-only repaint fast path.
        // The spread below keeps `next` a fresh object even when fn returns
        // the draft unchanged (snapshot-only mutations).
        const next = { ...fn(current), rev: current.rev + 1, updatedAt: Date.now() };
        saverRef.current.schedule(next);
        const out = prev.slice();
        out[idx] = next;
        return out;
      });
      setNotebook((nb) => (nb ? { ...nb, updatedAt: Date.now() } : nb));
      // persist the touched notebook on a throttle so IndexedDB's updatedAt
      // tracks writing — see NB_PERSIST_MS
      const nb = notebookRef.current;
      if (nb && Date.now() - nbPersistedAtRef.current > NB_PERSIST_MS) {
        nbPersistedAtRef.current = Date.now();
        void storeRef.current.putNotebook({ ...nb, updatedAt: Date.now() });
      }
      setHistoryVersion((v) => v + 1);
    },
    [],
  );

  const undo = useCallback(() => {
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.id === activeIdRef.current);
      if (idx === -1 || pastRef.current.length === 0) return prev;
      const past = pastRef.current;
      const snapshot = past[past.length - 1];
      const current = prev[idx];
      pastRef.current = past.slice(0, -1);
      futureRef.current = [current, ...futureRef.current.slice(0, UNDO_CAP - 1)];
      const restored = { ...snapshot, rev: current.rev + 1, updatedAt: Date.now() };
      saverRef.current.schedule(restored);
      const out = prev.slice();
      out[idx] = restored;
      return out;
    });
    setHistoryVersion((v) => v + 1);
  }, []);

  const redo = useCallback(() => {
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.id === activeIdRef.current);
      if (idx === -1 || futureRef.current.length === 0) return prev;
      const [next, ...rest] = futureRef.current;
      const current = prev[idx];
      futureRef.current = rest;
      pastRef.current = [...pastRef.current.slice(-UNDO_CAP), current];
      const restored = { ...next, rev: current.rev + 1, updatedAt: Date.now() };
      saverRef.current.schedule(restored);
      const out = prev.slice();
      out[idx] = restored;
      return out;
    });
    setHistoryVersion((v) => v + 1);
  }, []);

  const setPageIndexSafe = useCallback(
    (i: number) => {
      void saverRef.current.flush();
      setPages((prev) => {
        if (prev[i]) activeIdRef.current = prev[i].id;
        return prev;
      });
      pastRef.current = [];
      futureRef.current = [];
      setPageIndex(i);
    },
    [],
  );

  const addPage = useCallback(async (): Promise<string | null> => {
    if (!notebook) return null;
    await saverRef.current.flush();
    const next = createPage(notebook.id, pages.length, PAPER_ASPECTS[notebook.paper]);
    setPages((prev) => [...prev, next]);
    activeIdRef.current = next.id;
    await storeRef.current.putPages([next]);
    const nb = { ...notebook, pageCount: pages.length + 1, updatedAt: Date.now() };
    setNotebook(nb);
    void storeRef.current.putNotebook(nb);
    pastRef.current = [];
    futureRef.current = [];
    setPageIndex(pages.length);
    return next.id;
  }, [notebook, pages.length]);

  const addPages = useCallback(async (newPages: NotePage[]): Promise<string | null> => {
    if (!notebook || newPages.length === 0) return null;
    await saverRef.current.flush();
    // re-anchor to THIS notebook and continue the page order
    const appended = newPages.map((p, i) => ({ ...p, notebookId: notebook.id, order: pages.length + i }));
    setPages((prev) => [...prev, ...appended]);
    activeIdRef.current = appended[0].id;
    await storeRef.current.putPages(appended);
    const nb = { ...notebook, pageCount: pages.length + appended.length, updatedAt: Date.now() };
    setNotebook(nb);
    void storeRef.current.putNotebook(nb);
    pastRef.current = [];
    futureRef.current = [];
    setPageIndex(pages.length);
    return appended[0].id;
  }, [notebook, pages.length]);

  const duplicatePage = useCallback(
    async (pageId: string) => {
      if (!notebook) return;
      const idx = pages.findIndex((p) => p.id === pageId);
      if (idx === -1) return;
      await saverRef.current.flush();
      const copy = clonePage(pages[idx]);
      copy.id = newId();
      copy.notebookId = notebook.id;
      copy.rev = 1;
      copy.updatedAt = Date.now();
      const out = pages.slice();
      out.splice(idx + 1, 0, copy);
      // renumber orders
      const renumbered = out.map((p, i) => ({ ...p, order: i }));
      setPages(renumbered);
      await storeRef.current.putPages(renumbered);
      const nb = { ...notebook, pageCount: renumbered.length, updatedAt: Date.now() };
      setNotebook(nb);
      void storeRef.current.putNotebook(nb);
    },
    [notebook, pages],
  );

  const removePage = useCallback(
    async (pageId: string) => {
      if (!notebook) return;
      await saverRef.current.flush();
      const remaining = pages.filter((p) => p.id !== pageId).map((p, i) => ({ ...p, order: i }));
      await storeRef.current.deletePage(pageId);
      setPages(remaining);
      const nb = { ...notebook, pageCount: remaining.length, updatedAt: Date.now() };
      setNotebook(nb);
      void storeRef.current.putNotebook(nb);
      setPageIndex((i) => Math.max(0, Math.min(i, remaining.length - 1)));
      activeIdRef.current = remaining[Math.max(0, Math.min(pageIndex, remaining.length - 1))]?.id ?? null;
      pastRef.current = [];
      futureRef.current = [];
    },
    [notebook, pages, pageIndex],
  );

  const rename = useCallback(
    async (name: string) => {
      if (!notebook) return;
      // empty is allowed — clearing the field must not snap the old name back;
      // migrateNotebook normalizes '' to 'Untitled note' on next load
      touchNotebook({ ...notebook, name: name.trim() });
    },
    [notebook, touchNotebook],
  );

  const attachAudio = useCallback(
    async (assetId: string) => {
      if (!notebook || notebook.audioIds.includes(assetId)) return;
      touchNotebook({ ...notebook, audioIds: [...notebook.audioIds, assetId] });
    },
    [notebook, touchNotebook],
  );

  const flush = useCallback(async () => {
    await saverRef.current.flush();
    if (notebook) await storeRef.current.putNotebook(notebook);
  }, [notebook]);

  // flush pending writes when the tab hides or closes (web lifecycle; native
  // hosts call flush() on their own background/app-state events)
  useEffect(() => {
    const onHide = () => {
      void saverRef.current.flush();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  const activePage = useMemo(() => pages[pageIndex] ?? null, [pages, pageIndex]);
  // history stacks are refs — historyVersion bumps force these to re-evaluate
  const canUndo = useMemo(() => pastRef.current.length > 0, [historyVersion]);
  const canRedo = useMemo(() => futureRef.current.length > 0, [historyVersion]);

  return {
    ready,
    notebook,
    pages,
    pageIndex,
    activePage,
    canUndo,
    canRedo,
    setPageIndex: setPageIndexSafe,
    mutatePage,
    undo,
    redo,
    addPage,
    addPages,
    duplicatePage,
    removePage,
    rename,
    attachAudio,
    flush,
  };
}
