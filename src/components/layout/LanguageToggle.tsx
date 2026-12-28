'use client';

import { Languages } from 'lucide-react';
import { LOCALES, type Locale } from '@/i18n';
import { useLocale } from '@/i18n/LocaleProvider';

const LABELS: Record<Locale, string> = {
  en: 'EN',
  my: 'မြန်မာ',
  es: 'ES',
  de: 'DE',
  ru: 'RU',
  hi: 'हिन्दी',
  zh: '中文',
  ja: '日本語',
};

/** Language switcher — a compact dropdown (8 locales don't fit as a pill
 * row) that works in both the desktop header and the mobile drawer. Native
 * <details> keeps it framework-free and export-safe; selecting an option
 * closes it. Native-name labels stay readable regardless of active locale. */
export function LanguageToggle() {
  const { locale, setLocale, t } = useLocale();
  return (
    <details className="relative" data-testid="language-toggle">
      <summary
        aria-label={t.language.label}
        title={t.language.label}
        className="flex cursor-pointer list-none items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-900 [&::-webkit-details-marker]:hidden"
      >
        <Languages className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        {LABELS[locale]}
      </summary>
      <div
        data-testid="language-menu"
        className="absolute right-0 top-full z-50 mt-1 w-36 rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
        style={{
          // mixed-script menu — chain every site font so native names render
          fontFamily:
            'var(--font-inter), var(--font-noto-myanmar), var(--font-noto-sc), var(--font-noto-jp), var(--font-noto-devanagari), sans-serif',
        }}
      >
        {LOCALES.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={locale === l}
            onClick={(e) => {
              setLocale(l);
              e.currentTarget.closest('details')?.removeAttribute('open');
            }}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
              locale === l ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <span>{LABELS[l]}</span>
            <span className="text-[10px] uppercase tracking-wide text-slate-400">{l}</span>
          </button>
        ))}
      </div>
    </details>
  );
}
