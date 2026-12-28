'use client';

import { ShieldCheck } from 'lucide-react';
import { useLocale } from '@/i18n/LocaleProvider';

/** "100% private" reassurance under every tool's workflow. */
export function PrivacyNote() {
  const { t } = useLocale();
  return (
    <p className="mt-10 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
      <ShieldCheck className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
      {t.privacyNote}
    </p>
  );
}
