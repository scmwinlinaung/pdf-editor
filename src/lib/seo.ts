import type { Metadata } from 'next';
import { SITE } from './site';
import type { ToolConfig } from './tools';

export function toolMetadata(t: ToolConfig): Metadata {
  const url = `${SITE.url}/${t.slug}/`;
  const title = t.seoTitle ?? `${t.name} — Free & Private`;
  return {
    title,
    ...(t.keywords?.length ? { keywords: t.keywords } : {}),
    description: t.metaDescription,
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | ${SITE.name}`,
      description: t.metaDescription,
      url,
      siteName: SITE.name,
      type: 'website',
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

export function webAppJsonLd(t: ToolConfig) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: t.name,
    url: `${SITE.url}/${t.slug}/`,
    description: t.metaDescription,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any (web browser)',
    browserRequirements: 'Requires a modern browser with JavaScript enabled.',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    isAccessibleForFree: true,
    ...(t.keywords?.length ? { keywords: t.keywords.join(', ') } : {}),
  };
}

export function howToJsonLd(t: ToolConfig) {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: t.h1,
    description: t.metaDescription,
    step: t.howTo.map((text, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      text,
    })),
  };
}

export function faqJsonLd(t: ToolConfig) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: t.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function breadcrumbJsonLd(t: ToolConfig) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE.url}/` },
      { '@type': 'ListItem', position: 2, name: t.name, item: `${SITE.url}/${t.slug}/` },
    ],
  };
}
