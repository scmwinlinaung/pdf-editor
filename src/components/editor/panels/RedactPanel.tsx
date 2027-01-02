'use client';

import { X as XIcon } from 'lucide-react';
import { Button } from '@/components/ui';
import { REDACT_CATEGORIES, redactMatchKey, type RedactCategory, type RedactMatch } from '@/lib/tools/redactScan';
import { useLocale } from '@/i18n/LocaleProvider';
import { EDITOR_TOOLS_UI } from '@/i18n/toolUi/editor';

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
  const { locale, fmt } = useLocale();
  const ui = EDITOR_TOOLS_UI[locale];
  const active = matches.filter((m) => !dismissed.has(redactMatchKey(m)));
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-bold text-slate-700">{ui.redactTitle}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label={ui.redactCloseAria}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <XIcon className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <p className="mb-3 text-xs text-slate-500">
        {ui.redactIntro}
      </p>
      <div className="mb-3 grid gap-1.5 sm:grid-cols-2">
        {REDACT_CATEGORIES.map(({ id, label, hint }) => {
          const cat = ui.redactCats[id];
          return (
            <label key={id} className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={categories.includes(id)}
                onChange={() => onToggleCategory(id)}
                className="h-3.5 w-3.5 accent-rose-600"
              />
              <span className="font-medium text-slate-700">{cat?.label ?? label}</span>
              <span className="truncate text-slate-400">{cat?.hint ?? hint}</span>
            </label>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="md" onClick={onScan} disabled={scanning || categories.length === 0}>
          {scanning ? ui.redactScanningBtn : ui.redactScanBtn}
        </Button>
        <Button
          size="md"
          onClick={onRedactSelected}
          disabled={scanning || active.length === 0}
          className="bg-rose-600 hover:bg-rose-700"
        >
          {active.length > 0 ? fmt(ui.redactApplyCountBtn, { count: active.length }) : ui.redactApplyBtn}
        </Button>
        {scanned && !scanning && (
          <span className="text-xs text-slate-500">
            {active.length === 0
              ? ui.redactNoMatches
              : fmt(active.length === 1 ? ui.redactReadyOne : ui.redactReadyMany, { count: active.length })}
          </span>
        )}
      </div>
      {matches.length > 0 && (
        <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto" aria-label={ui.redactMatchesAria}>
          {matches.map((m) => {
            const key = redactMatchKey(m);
            const kept = dismissed.has(key);
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => onToggleDismiss(key)}
                  aria-pressed={kept}
                  title={kept ? ui.redactIncludeTitle : ui.redactKeepTitle}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-xs ${
                    kept ? 'border-slate-200 bg-slate-50 text-slate-400 line-through' : 'border-rose-200 bg-white text-slate-700'
                  }`}
                >
                  <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 font-medium text-rose-700">
                    {ui.redactPageBadge} {m.pageIndex + 1}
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
        {ui.redactFooterNote}
      </p>
    </div>
  );
}
