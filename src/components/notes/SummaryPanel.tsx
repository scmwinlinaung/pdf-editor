'use client';

// SummaryPanel — slide-over AI summary of the notebook. Runs fully on-device
// (distilbart via transformers.js, self-hosted assets); non-Latin notes fall
// back to an instant extractive summary. Outputs: copy, TXT/PDF download,
// insert-as-new-page.

import { useEffect, useRef, useState } from 'react';
import { Copy, FileDown, FilePlus, FileText, Loader2, Sparkles, X } from 'lucide-react';
import type { UseNoteSummarizer } from './hooks/useNoteSummarizer';
import { saveBlob } from '@/lib/download';
import { buildTranscriptPdf } from '@/lib/asr/transcript';
import { formatBytes, formatEta } from '@/lib/notes/summarizeText';

interface SummaryPanelProps {
  summarizer: UseNoteSummarizer;
  notebookName: string;
  /** create a page and place the summary on it (host owns the doc) */
  onInsertPage(): Promise<void>;
  onClose(): void;
}

export function SummaryPanel({ summarizer, notebookName, onInsertPage, onClose }: SummaryPanelProps) {
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'page' | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // download-speed sliding window ({ t, loaded } samples, last ~12 events)
  const dlSamplesRef = useRef<{ t: number; loaded: number }[]>([]);
  const [dlSpeed, setDlSpeed] = useState<number | null>(null);
  const [dlAt, setDlAt] = useState(0);

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  // model download speed — average over the recent progress events
  useEffect(() => {
    const mp = summarizer.modelProgress;
    if (summarizer.status === 'model' && mp && mp.phase === 'downloading' && mp.totalBytes > 0) {
      const now = performance.now();
      const samples = dlSamplesRef.current;
      samples.push({ t: now, loaded: mp.loadedBytes });
      while (samples.length > 12) samples.shift();
      if (samples.length >= 2) {
        const first = samples[0];
        const dt = (now - first.t) / 1000;
        if (dt >= 1) {
          setDlSpeed(Math.max(0, (mp.loadedBytes - first.loaded) / dt));
          setDlAt(now);
        }
      }
    } else if (summarizer.status !== 'model') {
      dlSamplesRef.current = [];
      setDlSpeed(null);
      setDlAt(0);
    }
  }, [summarizer.status, summarizer.modelProgress]);

  const working = summarizer.status === 'ocr' || summarizer.status === 'model' || summarizer.status === 'summarizing';
  const summary = summarizer.summary;
  const fileName = `${notebookName.replace(/[^\w-]+/g, '-') || 'note'}-summary`;

  // model phase — only meaningful while the model-load status is active
  const mp = summarizer.status === 'model' ? summarizer.modelProgress : null;
  const downloading = mp?.phase === 'downloading' && mp.totalBytes > 0;
  const preparing = summarizer.status === 'model' && !downloading; // includes cached loads
  const pct = mp && mp.totalBytes > 0 ? Math.min(100, Math.round((mp.loadedBytes / mp.totalBytes) * 100)) : 0;
  const speed = mp && dlSpeed !== null && performance.now() - dlAt < 8000 ? dlSpeed : null;
  const eta = speed && mp ? formatEta((mp.totalBytes - mp.loadedBytes) / speed) : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable — nothing sensible to do
    }
  };

  const downloadTxt = () => {
    saveBlob(new Blob([summary], { type: 'text/plain;charset=utf-8' }), `${fileName}.txt`);
  };

  const downloadPdf = async () => {
    setExporting('pdf');
    try {
      const pdf = await buildTranscriptPdf({
        title: `${notebookName || 'Note'} — Summary`,
        meta: `${summarizer.kind === 'extractive' ? 'Key-line summary' : 'AI summary'} · generated on your device · pdfeditor.asia notes`,
        text: summary,
      });
      saveBlob(new Blob([pdf], { type: 'application/pdf' }), `${fileName}.pdf`);
    } finally {
      setExporting(null);
    }
  };

  const insertPage = async () => {
    setExporting('page');
    try {
      await onInsertPage();
      onClose();
    } finally {
      setExporting(null);
    }
  };

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      className="absolute right-0 top-0 z-20 flex h-full w-80 flex-col border-l border-slate-200 bg-white shadow-xl focus:outline-none"
    >
      <div className="flex items-center gap-2 border-b border-slate-200 p-3">
        <Sparkles className="h-4 w-4 text-brand-600" aria-hidden="true" />
        <h2 className="flex-1 text-sm font-semibold text-slate-800">Summary</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close summary"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => void summarizer.run()}
        disabled={working}
        className="mx-3 mt-3 flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {working && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {summarizer.status === 'ocr' &&
          `Reading handwriting… ${summarizer.ocrProgress ? `${summarizer.ocrProgress.done}/${summarizer.ocrProgress.total}` : ''}`}
        {summarizer.status === 'model' && (downloading ? `Downloading model… ${pct}%` : 'Preparing model…')}
        {summarizer.status === 'summarizing' && 'Summarizing…'}
        {(summarizer.status === 'idle' || summarizer.status === 'done' || summarizer.status === 'error') && 'Summarize'}
      </button>

      {downloading && mp ? (
        // byte-accurate progress: bar + MB + speed + ETA
        <div className="mx-3 mt-3" role="status" aria-live="polite">
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand-600 transition-[width] duration-200"
              style={{ width: `${Math.max(3, pct)}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums text-slate-500">
            <span>
              {formatBytes(mp.loadedBytes)} of {formatBytes(mp.totalBytes)}
              {speed ? ` · ${formatBytes(speed)}/s` : ''}
            </span>
            {eta && <span>{eta}</span>}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            One-time download — after this, summaries run on your device, even offline.
          </p>
        </div>
      ) : preparing ? (
        // bytes are all here; ONNX session init fires no events, so show an
        // honest indeterminate state instead of a frozen 100%
        <div className="mx-3 mt-3" role="status" aria-live="polite">
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full w-full animate-pulse rounded-full bg-brand-500" />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Download complete — building the engine on your device. This part can take up to a minute.
          </p>
        </div>
      ) : (
        <p className="mt-2 px-3 text-[11px] text-slate-400">
          Summarizes typed text and handwriting from every page — nothing is uploaded. Long English notes use a
          ~287 MB AI model (downloaded once); handwriting pages may also load a ~64 MB handwriting reader. Short
          notes and non-English notes get key lines instantly.
        </p>
      )}

      {summarizer.status === 'summarizing' && !preparing && (
        <div className="mt-4 flex items-center justify-center gap-2 px-3 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Working on it…
        </div>
      )}

      {summarizer.error && (
        <p className="mx-3 mt-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-800">{summarizer.error}</p>
      )}

      {summary && (
        <div className="mt-3 flex-1 overflow-y-auto px-3 pb-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            {summarizer.kind === 'extractive' ? 'Key lines' : 'AI summary'}
          </p>
          {summarizer.kind === 'extractive' && (
            <p className="mt-1 text-[11px] text-slate-400">
              Picked from your note — instant, works in any language. The AI model only runs on longer English notes.
            </p>
          )}
          <div className="mt-2 rounded-xl border border-slate-200 p-3">
            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{summary}</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void copy()}
              aria-label="Copy summary"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-2 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={downloadTxt}
              aria-label="Download summary as TXT"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-2 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              TXT
            </button>
            <button
              type="button"
              onClick={() => void downloadPdf()}
              disabled={exporting !== null}
              aria-label="Download summary as PDF"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-2 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {exporting === 'pdf' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              PDF
            </button>
            <button
              type="button"
              onClick={() => void insertPage()}
              disabled={exporting !== null}
              aria-label="Add summary as new page"
              className="flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-2 py-2 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {exporting === 'page' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FilePlus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              New page
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
