'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Languages } from 'lucide-react';
import { LOCALES, LOCALE_KEY, type Locale } from '@/i18n';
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

// Keep tool-route detection tiny without pulling server-only SEO dictionaries
// (src/i18n/tools.ts) into the client bundle.
const NON_EN_SET = new Set<string>(['my', 'es', 'de', 'ru', 'hi', 'zh', 'ja']);
const NON_TOOL_SLUGS = new Set<string>([
  'notes',
  'about',
  'contact',
  'privacy',
  'terms',
  'changelog',
  'guides',
]);

const LOCALIZED_INFO_SLUGS = new Set<string>(['about', 'contact', 'privacy', 'terms']);

function localizedRouteHref(slug: string, locale: Locale): string {
  return locale === 'en' ? `/${slug}/` : `/${locale}/${slug}/`;
}

function detectRoutableSlug(pathname: string): string | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length === 1 && !NON_TOOL_SLUGS.has(parts[0])) {
    return parts[0];
  }
  if (parts.length === 1 && LOCALIZED_INFO_SLUGS.has(parts[0])) {
    return parts[0];
  }
  if (parts.length === 2 && NON_EN_SET.has(parts[0]) && parts[1] !== 'changelog' && parts[1] !== 'guides' && parts[1] !== 'notes') {
    return parts[1];
  }
  return null;
}

/** Language switcher — a compact dropdown (8 locales don't fit as a pill
 * row) that works in both the desktop header and the mobile drawer. Native
 * <details> keeps it framework-free and export-safe; selecting an option
 * closes it. On tool & localized info pages (/<slug>/ or /<locale>/<slug>/),
 * switching navigates directly to that language's static localized page; on
 * other pages it switches UI copy in place. */
export function LanguageToggle() {
  const { locale, setLocale, t } = useLocale();
  const pathname = usePathname() ?? '/';
  const router = useRouter();

  function handleSelect(next: Locale, detailsEl: HTMLDetailsElement | null) {
    detailsEl?.removeAttribute('open');
    const slug = detectRoutableSlug(pathname);
    if (slug) {
      try {
        localStorage.setItem(LOCALE_KEY, next);
      } catch {
        // ignore storage errors
      }
      setLocale(next);
      router.push(localizedRouteHref(slug, next));
      return;
    }
    setLocale(next);
  }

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
              handleSelect(l, e.currentTarget.closest('details'));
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
