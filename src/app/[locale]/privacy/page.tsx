import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isNonEnLocale, NON_EN_LOCALES, type NonEnLocale } from '@/i18n/tools';
import { getLocalizedInfoBundle } from '@/i18n/infoLocales';
import {
  getLocalizedInfoMetadata,
  LocalizedInfoPage,
} from '@/components/info/LocalizedInfoPage';

export const dynamicParams = false;

export function generateStaticParams(): Array<{ locale: NonEnLocale }> {
  return NON_EN_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isNonEnLocale(locale)) return {};
  return getLocalizedInfoMetadata('privacy', locale, getLocalizedInfoBundle(locale));
}

export default async function LocalePrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isNonEnLocale(locale)) notFound();
  return (
    <LocalizedInfoPage slug="privacy" locale={locale} bundle={getLocalizedInfoBundle(locale)} />
  );
}
