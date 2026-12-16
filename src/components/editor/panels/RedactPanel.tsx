'use client';

import { X as XIcon } from 'lucide-react';
import { Button } from '@/components/ui';
import { REDACT_CATEGORIES, redactMatchKey, type RedactCategory, type RedactMatch } from '@/lib/tools/redactScan';

interface RedactPanelProps {
  scanning: boolean;
  scanned: boolean;
  matches: RedactMatch[];
  dismissed: ReadonlySet<string>;
  categories: RedactCategory[];
  onToggleCategory(c: RedactCategory): void;
  onScan(): void;
  onToggleDismiss(key: string): void;
  onRedactSelected(): void;
  onClose(): void;
}

/** Intelligent-redaction panel: pick categories, scan on-device, review each
 * match (click a row to keep it), then apply. True redaction — pages with
 * redact boxes are flattened at download so the covered text is really gone. */
export function RedactPanel({
  scanning,
  scanned,
  matches,
  dismissed,
  categories,
  onToggleCategory,
  onScan,
  onToggleDismiss,
  onRedactSelected,
  onClose,
}: RedactPanelProps) {
  const active = matches.filter((m) => !dismissed.has(redactMatchKey(m)));
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-bold text-slate-700">Intelligent redaction</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close redaction panel"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <XIcon className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <p className="mb-3 text-xs text-slate-500">
        Scans every page on your device for sensitive content. Review the matches, then apply —
        nothing is uploaded anywhere.
      </p>
      <div className="mb-3 grid gap-1.5 sm:grid-cols-2">
        {REDACT_CATEGORIES.map(({ id, label, hint }) => (
          <label key={id} className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={categories.includes(id)}
              onChange={() => onToggleCategory(id)}
              className="h-3.5 w-3.5 accent-rose-600"
            />
            <span className="font-medium text-slate-700">{label}</span>
            <span className="truncate text-slate-400">{hint}</span>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="md" onClick={onScan} disabled={scanning || categories.length === 0}>
          {scanning ? 'Scanning…' : 'Scan document'}
        </Button>
        <Button
          size="md"
          onClick={onRedactSelected}
          disabled={scanning || active.length === 0}
          className="bg-rose-600 hover:bg-rose-700"
        >
          {active.length > 0 ? `Redact selected (${active.length})` : 'Redact selected'}
        </Button>
        {scanned && !scanning && (
          <span className="text-xs text-slate-500">
            {active.length === 0
              ? 'No matches for the selected categories.'
              : `${active.length} match${active.length > 1 ? 'es' : ''} ready — click a row below to keep that match (skip it).`}
          </span>
        )}
      </div>
      {matches.length > 0 && (
        <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto" aria-label="Redaction matches">
          {matches.map((m) => {
            const key = redactMatchKey(m);
            const kept = dismissed.has(key);
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => onToggleDismiss(key)}
                  aria-pressed={kept}
                  title={kept ? 'Include this match again' : 'Keep this text (skip redacting it)'}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-xs ${
                    kept ? 'border-slate-200 bg-slate-50 text-slate-400 line-through' : 'border-rose-200 bg-white text-slate-700'
                  }`}
                >
                  <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 font-medium text-rose-700">
                    page {m.pageIndex + 1}
                  </span>
                  <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-medium uppercase text-slate-500">
                    {m.category}
                  </span>
                  <span className="truncate">{m.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs text-slate-500">
        Redacted pages are flattened at download: the covered text is genuinely removed, and those
        pages stop being selectable or searchable. That is what makes redaction permanent —
        white-out boxes alone never remove anything.
      </p>
    </div>
  );
}
