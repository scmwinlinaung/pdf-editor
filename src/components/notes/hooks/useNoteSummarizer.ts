'use client';

// useNoteSummarizer — on-device AI summary of the whole notebook: OCR any
// rev-stale pages first (same loop/cache discipline as useOcrSearch), collect
// typed + recognized text, then run the self-hosted distilbart pipeline.
// Pages whose tesseract read is weak/marginal (cursive English) escalate to
// the self-hosted TrOCR handwriting model during the OCR pass — the download
// progress reuses the 'model' status UI. The transformers module is imported
// lazily so the notes page never loads it until the user actually summarizes.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { NotePage } from '@winlinaung/ink-engine/core';
import {
  disposeOcrWorker,
  recognizeCanvasHandwriting,
  recognizeCanvasRead,
  shouldEscalateToHandwriting,
  validHandwriting,
} from '@/lib/notes/ocrQueue';
import { renderPageToRasterCanvas, putPage } from '@winlinaung/ink-engine/web';
import { SUMMARY_AI_MIN_CHARS, collectNoteText, extractiveSummary, latinShare } from '@/lib/notes/summarizeText';
import type { ModelLoadProgress } from '@/lib/notes/summarizeModel';

export type SummaryStatus = 'idle' | 'ocr' | 'model' | 'summarizing' | 'done' | 'error';

export interface UseNoteSummarizer {
  status: SummaryStatus;
  ocrProgress: { done: number; total: number } | null;
  modelProgress: ModelLoadProgress | null;
  summary: string;
  /** how this summary was produced — 'extractive' when the note is non-Latin */
  kind: 'ai' | 'extractive' | null;
  error: string | null;
  run(): Promise<void>;
  reset(): void;
}

export function useNoteSummarizer(pages: NotePage[]): UseNoteSummarizer {
  const [status, setStatus] = useState<SummaryStatus>('idle');
  const [ocrProgress, setOcrProgress] = useState<{ done: number; total: number } | null>(null);
  const [modelProgress, setModelProgress] = useState<ModelLoadProgress | null>(null);
  const [summary, setSummary] = useState('');
  const [kind, setKind] = useState<'ai' | 'extractive' | null>(null);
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
    setKind(null);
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
            let read = await recognizeCanvasRead(canvas);
            if (shouldEscalateToHandwriting(read, page.strokes.length > 0)) {
              // tesseract couldn't read the handwriting — escalate to the
              // self-hosted TrOCR model (first use downloads ~64 MB; the
              // progress bar reuses the 'model' status UI)
              setStatus('model');
              try {
                const hw = (await recognizeCanvasHandwriting(canvas, (p) => {
                  if (alive()) setModelProgress(p);
                })).trim();
                if (validHandwriting(hw)) read = { ...read, text: hw };
              } catch {
                // handwriting model unavailable — the tesseract read stands
              }
              if (alive()) {
                setStatus('ocr');
                setModelProgress(null);
              }
            }
            const text = read.text.trim();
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

      // 3. Extractive routing: mostly non-Latin notes (the English-trained
      //    model can't read them) and short notes (below the model's quality
      //    floor it outputs paraphrase noise — measured, see
      //    SUMMARY_AI_MIN_CHARS) get instant key lines instead, no download.
      //    Language check uses the UNLABELED text: 'Page N:' labels are
      //    Latin and must never tip a Burmese note across the threshold.
      if (latinShare(collected.unlabeled) < 0.3 || collected.unlabeled.length < SUMMARY_AI_MIN_CHARS) {
        setStatus('summarizing');
        const text = extractiveSummary(collected.joined);
        if (!alive()) return;
        setSummary(text);
        setKind('extractive');
        setStatus('done');
        return;
      }

      // 4. AI model (lazy import keeps transformers off the notes page bundle)
      setStatus('model');
      const { getSummarizer, runSummary } = await import('@/lib/notes/summarizeModel');
      if (!alive()) return;
      const pipe = await getSummarizer((p) => {
        if (alive()) setModelProgress(p);
      });
      if (!alive()) return;

      // 5. Summarize (chunk → per-chunk → reduce)
      setStatus('summarizing');
      const text = await runSummary(pipe, collected.joined);
      if (!alive()) return;
      setSummary(text);
      setKind('ai');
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
    setKind(null);
    setStatus('idle');
    setOcrProgress(null);
    setModelProgress(null);
  }, []);

  return { status, ocrProgress, modelProgress, summary, kind, error, run, reset };
}
