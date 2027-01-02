'use client';

import { useEffect } from 'react';
import type { Locale } from '@/i18n';
import { useLocale } from '@/i18n/LocaleProvider';

/** Keeps client chrome (header, footer, PrivacyNote, language toggle) aligned
 * with the active static /[locale]/[tool]/ route without overwriting the user's
 * stored homepage preference. */
export function SyncRouteLocale({ locale }: { locale: Locale }) {
  const { syncRouteLocale } = useLocale();

  useEffect(() => {
    syncRouteLocale(locale);
  }, [locale, syncRouteLocale]);

  return null;
}
