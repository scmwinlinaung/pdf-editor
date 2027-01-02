import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SITE } from '@/lib/site';
import { TOOLS } from '@/lib/tools';
import { fmt, getLocale } from '@/i18n';
import { isNonEnLocale, NON_EN_LOCALES, type NonEnLocale } from '@/i18n/tools';
import { HomePage } from '@/components/home/Sections';

export const dynamicParams = false;

export function generateStaticParams(): Array<{ locale: NonEnLocale }> {
  return NON_EN_LOCALES.map((locale) => ({ locale }));
}

const HOME_LANGUAGES: Record<string, string> = {
  en: `${SITE.url}/`,
  my: `${SITE.url}/my/`,
  es: `${SITE.url}/es/`,
  de: `${SITE.url}/de/`,
  ru: `${SITE.url}/ru/`,
  hi: `${SITE.url}/hi/`,
  zh: `${SITE.url}/zh/`,
  ja: `${SITE.url}/ja/`,
  'x-default': `${SITE.url}/`,
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isNonEnLocale(locale)) return {};
  const t = getLocale(locale);
  const title = t.home.toolsHeading;
  const fullTitle = `${title} — ${SITE.name}`;
  const description = fmt(t.home.heroSubtitle, { count: TOOLS.length });
  return {
    title,
    description,
    alternates: {
      canonical: `${SITE.url}/${locale}/`,
      languages: HOME_LANGUAGES,
    },
    openGraph: {
      title: fullTitle,
      description,
      url: `${SITE.url}/${locale}/`,
      siteName: SITE.name,
      type: 'website',
      images: [{ url: '/og/default.png', width: 1200, height: 630, alt: SITE.name }],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: ['/og/default.png'],
    },
  };
}

export default async function LocaleHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isNonEnLocale(locale)) notFound();
  return <HomePage />;
}
