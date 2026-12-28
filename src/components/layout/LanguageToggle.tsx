'use client';

import { Languages } from 'lucide-react';
import { LOCALES, type Locale } from '@/i18n';
import { useLocale } from '@/i18n/LocaleProvider';

const LABELS: Record<Locale, string> = { en: 'EN', my: 'မြန်မာ' };

/** EN / မြန်မာ switcher — compact enough for both the desktop header and the
 * mobile drawer. Reads the label pair from the merged dictionary so both
 * options are always visible regardless of the active locale. */
export function LanguageToggle() {
  const { locale, setLocale, t } = useLocale();
  return (
    <div
      role="group"
      aria-label={t.language.label}
      className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5"
    >
      <Languages className="ml-1.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLocale(l)}
          aria-pressed={locale === l}
          className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
            locale === l ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {LABELS[l] ?? t.language[l]}
        </button>
      ))}
    </div>
  );
}
