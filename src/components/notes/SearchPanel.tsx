'use client';

// SearchPanel — slide-over search across the current notebook. Typed text
// matches instantly; handwriting is OCR'd on demand (best-effort).

import { useEffect, useRef, useState } from 'react';
import { FileSearch, Loader2, X } from 'lucide-react';
import type { UseOcrSearch } from './hooks/useOcrSearch';

interface SearchPanelProps {
  ocr: UseOcrSearch;
  onJump(pageIndex: number): void;
  onClose(): void;
}

export function SearchPanel({ ocr, onJump, onClose }: SearchPanelProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div className="absolute right-0 top-0 z-20 flex h-full w-80 flex-col border-l border-slate-200 bg-white shadow-xl">
      <div className="flex items-center gap-2 border-b border-slate-200 p-3">
        <FileSearch className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void ocr.search(query);
          }}
          placeholder="Search this note…"
          aria-label="Search text"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close search"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        onClick={() => void ocr.search(query)}
        disabled={!query.trim() || ocr.status === 'working'}
        className="mx-3 mt-3 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
      >
        {ocr.status === 'working'
          ? `Reading handwriting… ${ocr.progress ? `${ocr.progress.done}/${ocr.progress.total}` : ''}`
          : 'Search'}
      </button>
      <p className="mt-2 px-3 text-[11px] text-slate-400">
        Typed text matches exactly. Handwriting is recognized best-effort.
      </p>
      <div className="mt-2 flex-1 overflow-y-auto px-3 pb-3">
        {ocr.hits.map((hit) => (
          <button
            key={hit.pageId}
            type="button"
            aria-label={`Jump to page ${hit.pageIndex + 1}`}
            onClick={() => {
              onJump(hit.pageIndex);
              onClose();
            }}
            className="mt-2 block w-full rounded-xl border border-slate-200 p-3 text-left hover:border-brand-300 hover:bg-brand-50"
          >
            <span className="text-xs font-semibold text-brand-700">Page {hit.pageIndex + 1}</span>
            <p className="mt-1 line-clamp-2 text-sm text-slate-600">{hit.snippet}</p>
          </button>
        ))}
        {ocr.status === 'done' && ocr.hits.length === 0 && (
          <p className="mt-4 text-center text-sm text-slate-400">No matches.</p>
        )}
      </div>
    </div>
  );
}
