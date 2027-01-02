// Server-only localized tool content for /[locale]/[tool]/ static pages.
// Keeps translated SEO copy, H1s, intros, 3-step how-tos, and FAQs out of
// client JS bundles while giving search engines and users native-language pages.

import { getTool, TOOLS, type Faq, type ToolCategory, type ToolConfig } from '@/lib/tools';
import { LOCALES, type Locale } from './index';
import { myTools, myLabels } from './toolLocales/my';
import { esTools, esLabels } from './toolLocales/es';
import { deTools, deLabels } from './toolLocales/de';
import { ruTools, ruLabels } from './toolLocales/ru';
import { hiTools, hiLabels } from './toolLocales/hi';
import { zhTools, zhLabels } from './toolLocales/zh';
import { jaTools, jaLabels } from './toolLocales/ja';

export type NonEnLocale = Exclude<Locale, 'en'>;
export const NON_EN_LOCALES: NonEnLocale[] = ['my', 'es', 'de', 'ru', 'hi', 'zh', 'ja'];

export interface ToolPageLabels {
  faqTitle: string;
  relatedHeading: string;
  homeLabel: string;
}

export interface LocalizedToolEntry {
  name: string;
  h1: string;
  tagline: string;
  metaDescription: string;
  intro: {
    heading: string;
    paragraphs: string[];
  };
  faqs: Faq[];
  howTo: string[];
  howToTitle: string;
}

export interface LocalizedToolConfig extends Omit<ToolConfig, 'faqs'> {
  slug: string;
  locale: Locale;
  name: string;
  h1: string;
  tagline: string;
  metaDescription: string;
  intro?: {
    heading: string;
    paragraphs: string[];
  };
  faqs: Faq[];
  howTo: string[];
  howToTitle: string;
  seoTitle?: string;
  keywords?: string[];
  icon: string;
  category: ToolCategory;
  related: string[];
}

export const EN_TOOL_LABELS: ToolPageLabels = {
  faqTitle: 'Frequently asked questions',
  relatedHeading: 'Related tools',
  homeLabel: 'Home',
};

const LOCALE_ENTRIES: Record<NonEnLocale, Record<string, LocalizedToolEntry>> = {
  my: myTools,
  es: esTools,
  de: deTools,
  ru: ruTools,
  hi: hiTools,
  zh: zhTools,
  ja: jaTools,
};

export const LOCALE_LABELS: Record<Locale, ToolPageLabels> = {
  en: EN_TOOL_LABELS,
  my: myLabels,
  es: esLabels,
  de: deLabels,
  ru: ruLabels,
  hi: hiLabels,
  zh: zhLabels,
  ja: jaLabels,
};

export const OG_LOCALES: Record<Locale, string> = {
  en: 'en_US',
  my: 'my_MM',
  es: 'es_ES',
  de: 'de_DE',
  ru: 'ru_RU',
  hi: 'hi_IN',
  zh: 'zh_CN',
  ja: 'ja_JP',
};

export function isNonEnLocale(value: string): value is NonEnLocale {
  return (NON_EN_LOCALES as readonly string[]).includes(value);
}

/** Path prefix for a tool in a given locale ('/merge-pdf/' vs '/es/merge-pdf/'). */
export function toolLocalePath(slug: string, locale: Locale): string {
  return locale === 'en' ? `/${slug}/` : `/${locale}/${slug}/`;
}

/** Full hreflang map for a tool slug across all 8 locales + x-default. */
export function toolHreflangPaths(slug: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const loc of LOCALES) {
    map[loc] = toolLocalePath(slug, loc);
  }
  map['x-default'] = `/${slug}/`;
  return map;
}

/** Resolve a tool with localized copy for `locale` (falls back to English). */
export function getLocalizedTool(slug: string, locale: Locale): LocalizedToolConfig | undefined {
  const base = getTool(slug);
  if (!base) return undefined;
  const labels = LOCALE_LABELS[locale];
  if (locale === 'en') {
    return {
      ...base,
      locale: 'en',
      howToTitle: `How to ${base.name.toLowerCase().replace(/^add /, '')} — in 3 steps`,
    };
  }
  const entry = LOCALE_ENTRIES[locale][slug];
  if (!entry) {
    return {
      ...base,
      locale,
      howToTitle: `How to ${base.name.toLowerCase().replace(/^add /, '')} — in 3 steps`,
    };
  }
  return {
    ...base,
    locale,
    name: entry.name,
    h1: entry.h1,
    seoTitle: entry.name,
    tagline: entry.tagline,
    metaDescription: entry.metaDescription,
    intro: entry.intro,
    faqs: entry.faqs,
    howTo: entry.howTo,
    howToTitle: entry.howToTitle,
  };
}

/** All localized tools for a given locale (used for related cards + sitemap). */
export function getLocalizedTools(locale: Locale): LocalizedToolConfig[] {
  return TOOLS.map((t) => getLocalizedTool(t.slug, locale)).filter(
    (t): t is LocalizedToolConfig => Boolean(t),
  );
}
