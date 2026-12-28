'use client';

import { Loader2 } from 'lucide-react';
import type { Progress } from '@/lib/tools/types';
import { useLocale } from '@/i18n/LocaleProvider';

export function ProgressBar({ progress, onCancel }: { progress: Progress; onCancel: () => void }) {
  const { t } = useLocale();
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
        <p className="text-sm font-semibold text-slate-800">
          {progress.label ?? t.common.workingOnFile}
        </p>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-brand-600 transition-[width] duration-200"
          style={{ width: `${Math.min(100, Math.max(2, progress.percent))}%` }}
        />
      </div>
      <div className="mt-3 flex items-center justify-between">
        <p className="text-xs tabular-nums text-slate-400">{Math.round(progress.percent)}%</p>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-slate-500 hover:text-red-600"
        >
          {t.common.cancel}
        </button>
      </div>
    </div>
  );
}
