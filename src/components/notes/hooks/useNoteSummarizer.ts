'use client';

// useNoteSummarizer — on-device AI summary of the whole notebook: OCR any
// rev-stale pages first (same loop/cache discipline as useOcrSearch), collect
// typed + recognized text, then run the self-hosted distilbart pipeline.
// The transformers module is imported lazily so the notes page never loads it
// until the user actually summarizes.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { NotePage } from '@winlinaung/ink-engine/core';
import { recognizeCanvas, disposeOcrWorker } from '@/lib/notes/ocrQueue';
import { renderPageToRasterCanvas, putPage } from '@winlinaung/ink-engine/web';
import { collectNoteText, latinShare } from '@/lib/notes/summarizeText';
import type { ModelLoadProgress } from '@/lib/notes/summarizeModel';

export type SummaryStatus = 'idle' | 'ocr' | 'model' | 'summarizing' | 'done' | 'error';

export interface UseNoteSummarizer {
  status: SummaryStatus;
  ocrProgress: { done: number; total: number } | null;
  modelProgress: ModelLoadProgress | null;
  summary: string;
  /** ASCII-letter share of the source text — flags non-English notes. */
  sourceLatin: number;
  error: string | null;
  run(): Promise<void>;
  reset(): void;
}

export function useNoteSummarizer(pages: NotePage[]): UseNoteSummarizer {
  const [status, setStatus] = useState<SummaryStatus>('idle');
  const [ocrProgress, setOcrProgress] = useState<{ done: number; total: number } | null>(null);
  const [modelProgress, setModelProgress] = useState<ModelLoadProgress | null>(null);
  const [summary, setSummary] = useState('');
  const [sourceLatin, setSourceLatin] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  // recognized text per page (in-memory mirror of what we wrote to IndexedDB —
  // the React pages array doesn't reload on direct putPage)
  const ocrTextsRef = useRef<Record<string, { text: string; rev: number }>>({});
  // supersedes in-flight runs when the user re-runs or resets
  const runIdRef = useRef(0);

  useEffect(() => () => disposeOcrWorker(), []);

  const run = useCallback(async () => {
    const runId = ++runIdRef.current;
    const alive = () => runIdRef.current === runId;
    const current = pagesRef.current;
    setError(null);
    setSummary('');
    try {
      // 1. OCR pass — pages whose cache is rev-stale get rasterized +
      //    recognized (serialized, cached back without bumping rev)
      const stale = current.filter((p) => {
        const cached = ocrTextsRef.current[p.id];
        if (cached && cached.rev === p.rev) return false;
        return !p.ocr || p.ocr.rev !== p.rev;
      });
      if (stale.length > 0) {
        setStatus('ocr');
        setOcrProgress({ done: 0, total: stale.length });
        let done = 0;
        for (const page of stale) {
          try {
            const canvas = renderPageToRasterCanvas(page, 1000);
            const text = (await recognizeCanvas(canvas)).trim();
            ocrTextsRef.current[page.id] = { text, rev: page.rev };
            // cache back without rev bump (avoid self-retrigger)
            await putPage({ ...page, ocr: { text, rev: page.rev, doneAt: Date.now() } });
          } catch {
            // OCR failure — page just contributes no handwriting text
          }
          done++;
          if (alive()) setOcrProgress({ done, total: stale.length });
        }
      }

      // 2. Collect typed + recognized text (freshest pages + OCR mirror)
      const merged = pagesRef.current.map((p) => {
        const rec = ocrTextsRef.current[p.id];
        if (!rec) return p;
        const currentOcr = p.ocr;
        if (currentOcr && currentOcr.rev === p.rev) return p;
        return { ...p, ocr: { text: rec.text, rev: rec.rev, doneAt: Date.now() } };
      });
      const collected = collectNoteText(merged);
      if (!collected.joined.trim()) {
        if (alive()) {
          setStatus('error');
          setError('Nothing to summarize yet — write or type something first.');
        }
        return;
      }
      setSourceLatin(latinShare(collected.joined));

      // 3. Model (lazy import keeps transformers off the notes page bundle)
      setStatus('model');
      const { getSummarizer, runSummary } = await import('@/lib/notes/summarizeModel');
      if (!alive()) return;
      const pipe = await getSummarizer((p) => {
        if (alive()) setModelProgress(p);
      });
      if (!alive()) return;

      // 4. Summarize (chunk → per-chunk → reduce)
      setStatus('summarizing');
      const text = await runSummary(pipe, collected.joined);
      if (!alive()) return;
      setSummary(text);
      setStatus('done');
    } catch (err) {
      if (alive()) {
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Summary failed.');
      }
    } finally {
      if (alive()) {
        setOcrProgress(null);
        setModelProgress(null);
      }
    }
  }, []);

  const reset = useCallback(() => {
    runIdRef.current++; // invalidate any in-flight run
    setSummary('');
    setError(null);
    setStatus('idle');
    setOcrProgress(null);
    setModelProgress(null);
  }, []);

  return { status, ocrProgress, modelProgress, summary, sourceLatin, error, run, reset };
}
