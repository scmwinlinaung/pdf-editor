import type { Metadata } from 'next';
import { SITE } from './site';
import type { ToolConfig } from './tools';
import { LOCALES, type Locale } from '@/i18n';
import {
  LOCALE_LABELS,
  OG_LOCALES,
  toolHreflangPaths,
  toolLocalePath,
  type LocalizedToolConfig,
} from '@/i18n/tools';

type AnyTool = ToolConfig | LocalizedToolConfig;

function resolveLocale(t: AnyTool, explicit?: Locale): Locale {
  if (explicit) return explicit;
  return 'locale' in t ? t.locale : 'en';
}

function resolveHowToTitle(t: AnyTool): string {
  if ('howToTitle' in t && t.howToTitle) return t.howToTitle;
  return `How to ${t.name.toLowerCase().replace(/^add /, '')} — in 3 steps`;
}

/** Full absolute URL alternates map for hreflang across all 8 locales + x-default. */
function toolLanguagesMap(slug: string): Record<string, string> {
  const paths = toolHreflangPaths(slug);
  const out: Record<string, string> = {};
  for (const [key, path] of Object.entries(paths)) {
    out[key] = `${SITE.url}${path}`;
  }
  return out;
}

export function toolMetadata(t: ToolConfig): Metadata {
  const url = `${SITE.url}/${t.slug}/`;
  const title = t.seoTitle ?? `${t.name} — Free & Private`;
  return {
    title,
    ...(t.keywords?.length ? { keywords: t.keywords } : {}),
    description: t.metaDescription,
    alternates: {
      canonical: url,
      languages: toolLanguagesMap(t.slug),
    },
    openGraph: {
      title: `${title} | ${SITE.name}`,
      description: t.metaDescription,
      url,
      siteName: SITE.name,
      type: 'website',
      locale: OG_LOCALES.en,
      alternateLocale: LOCALES.filter((l) => l !== 'en').map((l) => OG_LOCALES[l]),
      images: [{ url: `/og/${t.slug}.png`, width: 1200, height: 630, alt: `${t.name} — ${SITE.name}` }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | ${SITE.name}`,
      description: t.metaDescription,
      images: [`/og/${t.slug}.png`],
    },
  };
}

export function localizedToolMetadata(t: LocalizedToolConfig): Metadata {
  const locale = t.locale;
  const url = `${SITE.url}${toolLocalePath(t.slug, locale)}`;
  const title = t.seoTitle ?? `${t.name} — Free & Private`;
  return {
    title,
    ...(t.keywords?.length ? { keywords: t.keywords } : {}),
    description: t.metaDescription,
    alternates: {
      canonical: url,
      languages: toolLanguagesMap(t.slug),
    },
    openGraph: {
      title: `${title} | ${SITE.name}`,
      description: t.metaDescription,
      url,
      siteName: SITE.name,
      type: 'website',
      locale: OG_LOCALES[locale],
      alternateLocale: LOCALES.filter((l) => l !== locale).map((l) => OG_LOCALES[l]),
      images: [{ url: `/og/${t.slug}.png`, width: 1200, height: 630, alt: `${t.name} — ${SITE.name}` }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | ${SITE.name}`,
      description: t.metaDescription,
      images: [`/og/${t.slug}.png`],
    },
  };
}

export function webAppJsonLd(t: AnyTool, locale?: Locale) {
  const loc = resolveLocale(t, locale);
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: t.name,
    url: `${SITE.url}${toolLocalePath(t.slug, loc)}`,
    inLanguage: loc,
    description: t.metaDescription,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any (web browser)',
    browserRequirements: 'Requires a modern browser with JavaScript enabled.',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    isAccessibleForFree: true,
    ...(t.keywords?.length ? { keywords: t.keywords.join(', ') } : {}),
  };
}

export function howToJsonLd(t: AnyTool, locale?: Locale) {
  const loc = resolveLocale(t, locale);
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: resolveHowToTitle(t),
    inLanguage: loc,
    description: t.metaDescription,
    step: t.howTo.map((text, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      text,
    })),
  };
}

export function faqJsonLd(t: AnyTool, locale?: Locale) {
  const loc = resolveLocale(t, locale);
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: loc,
    mainEntity: t.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function breadcrumbJsonLd(t: AnyTool, locale?: Locale) {
  const loc = resolveLocale(t, locale);
  const labels = LOCALE_LABELS[loc];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: labels.homeLabel, item: `${SITE.url}/` },
      { '@type': 'ListItem', position: 2, name: t.name, item: `${SITE.url}${toolLocalePath(t.slug, loc)}` },
    ],
  };
}
