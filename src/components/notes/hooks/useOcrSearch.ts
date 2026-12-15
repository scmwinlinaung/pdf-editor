'use client';

// useOcrSearch — lean on-demand handwriting search: when the user searches,
// pages whose OCR cache is rev-stale get rasterized + recognized (serialized,
// cached back into the page record without bumping rev), then everything is
// searched. No background scheduling — OCR runs only when needed.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { NotePage } from '@/lib/notes/model';
import { recognizeCanvas, disposeOcrWorker } from '@/lib/notes/ocrQueue';
import { renderPageToRasterCanvas } from '@/lib/notes/pageRaster';
import { putPage } from '@/lib/notes/store';
import { searchPages, type SearchHit } from '@/lib/notes/search';

export interface UseOcrSearch {
  status: 'idle' | 'working' | 'done';
  progress: { done: number; total: number } | null;
  hits: SearchHit[];
  search(query: string): Promise<void>;
  reset(): void;
}

export function useOcrSearch(pages: NotePage[]): UseOcrSearch {
  const [status, setStatus] = useState<'idle' | 'working' | 'done'>('idle');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  // recognized text per page (in-memory mirror of what we wrote to IndexedDB —
  // the React pages array doesn't reload on direct putPage)
  const ocrTextsRef = useRef<Record<string, { text: string; rev: number }>>({});

  useEffect(() => () => disposeOcrWorker(), []);

  const search = useCallback(async (query: string) => {
    const current = pagesRef.current;
    setHits([]);
    if (!query.trim()) {
      setStatus('idle');
      setProgress(null);
      return;
    }
    setStatus('working');
    const stale = current.filter((p) => {
      const cached = ocrTextsRef.current[p.id];
      if (cached && cached.rev === p.rev) return false;
      return !p.ocr || p.ocr.rev !== p.rev;
    });
    setProgress({ done: 0, total: stale.length });
    let done = 0;
    for (const page of stale) {
      try {
        const canvas = renderPageToRasterCanvas(page, 1000);
        const text = (await recognizeCanvas(canvas)).trim();
        ocrTextsRef.current[page.id] = { text, rev: page.rev };
        // cache back without rev bump (avoid self-retrigger)
        await putPage({ ...page, ocr: { text, rev: page.rev, doneAt: Date.now() } });
      } catch {
        // OCR failure — page just isn't searchable from ink
      }
      done++;
      setProgress({ done, total: stale.length });
    }
    const merged = pagesRef.current.map((p) => {
      const rec = ocrTextsRef.current[p.id];
      if (!rec) return p;
      const currentOcr = p.ocr;
      if (currentOcr && currentOcr.rev === p.rev) return p;
      return { ...p, ocr: { text: rec.text, rev: rec.rev, doneAt: Date.now() } };
    });
    setHits(searchPages(merged, query));
    setStatus('done');
    setProgress(null);
  }, []);

  const reset = useCallback(() => {
    setHits([]);
    setStatus('idle');
    setProgress(null);
  }, []);

  return { status, progress, hits, search, reset };
}
