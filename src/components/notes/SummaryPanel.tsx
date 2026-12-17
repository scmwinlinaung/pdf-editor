'use client';

// SummaryPanel — slide-over AI summary of the notebook. Runs fully on-device
// (distilbart via transformers.js, self-hosted assets); offers copy, TXT/PDF
// download, and insert-as-new-page outputs.

import { useEffect, useRef, useState } from 'react';
import { Copy, FileDown, FilePlus, FileText, Loader2, Sparkles, X } from 'lucide-react';
import type { UseNoteSummarizer } from './hooks/useNoteSummarizer';
import { saveBlob } from '@/lib/download';
import { buildTranscriptPdf } from '@/lib/asr/transcript';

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
  const inputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const working = summarizer.status === 'ocr' || summarizer.status === 'model' || summarizer.status === 'summarizing';
  const summary = summarizer.summary;
  const fileName = `${notebookName.replace(/[^\w-]+/g, '-') || 'note'}-summary`;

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
        meta: 'AI summary · generated on your device · pdfeditor.asia notes',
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
      ref={inputRef}
      tabIndex={-1}
      className="absolute right-0 top-0 z-20 flex h-full w-80 flex-col border-l border-slate-200 bg-white shadow-xl focus:outline-none"
    >
      <div className="flex items-center gap-2 border-b border-slate-200 p-3">
        <Sparkles className="h-4 w-4 text-brand-600" aria-hidden="true" />
        <h2 className="flex-1 text-sm font-semibold text-slate-800">AI Summary</h2>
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
        className="mx-3 mt-3 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
      >
        {summarizer.status === 'ocr' &&
          `Reading handwriting… ${summarizer.ocrProgress ? `${summarizer.ocrProgress.done}/${summarizer.ocrProgress.total}` : ''}`}
        {summarizer.status === 'model' &&
          `Downloading summary model… ${summarizer.modelProgress ? `${Math.round(summarizer.modelProgress.frac * 100)}%` : ''}`}
        {summarizer.status === 'summarizing' && 'Summarizing…'}
        {(summarizer.status === 'idle' || summarizer.status === 'done' || summarizer.status === 'error') && 'Summarize'}
      </button>
      <p className="mt-2 px-3 text-[11px] text-slate-400">
        {summarizer.status === 'model'
          ? `${summarizer.modelProgress?.label ?? 'Loading model…'} (~287 MB, first use only)`
          : 'Summarizes typed text and handwriting from every page. Runs on your device — nothing is uploaded.'}
      </p>

      {summarizer.status === 'summarizing' && (
        <div className="mt-4 flex items-center justify-center gap-2 px-3 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Working on it…
        </div>
      )}

      {summarizer.error && (
        <p className="mx-3 mt-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-800">{summarizer.error}</p>
      )}

      {summarizer.sourceLatin < 0.3 && (summarizer.status === 'done' || working) && (
        <p className="mx-3 mt-3 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-500">
          The summary model is English-trained — this note looks mostly non-English, so results may be rough.
        </p>
      )}

      {summary && (
        <div className="mt-3 flex-1 overflow-y-auto px-3 pb-3">
          <div className="rounded-xl border border-slate-200 p-3">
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
