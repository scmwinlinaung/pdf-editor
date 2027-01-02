import { notFound } from 'next/navigation';
import { isNonEnLocale, NON_EN_LOCALES, type NonEnLocale } from '@/i18n/tools';
import { SyncRouteLocale } from './SyncRouteLocale';

export const dynamicParams = false;

export function generateStaticParams(): { locale: NonEnLocale }[] {
  return NON_EN_LOCALES.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isNonEnLocale(locale)) {
    notFound();
  }

  return (
    <div lang={locale} data-locale={locale} className="min-h-screen">
      <SyncRouteLocale locale={locale} />
      {children}
    </div>
  );
}
