'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DICTIONARIES, LOCALE_KEY, fmt, readStoredLocale, type Dictionary, type Locale } from './index';
import { clientLocalePath, getToolCardText, type ToolCardText } from './toolCards';

interface LocaleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** Sync UI chrome to the active static route locale without overwriting stored preference. */
  syncRouteLocale: (locale: Locale) => void;
  /** The active (English-fallback-merged) dictionary. */
  t: Dictionary;
  /** `{name}` interpolation for dictionary strings. */
  fmt: typeof fmt;
  /** Localized tool name + tagline for client grids/menus (keeps SEO toolLocales server-only). */
  toolText: (slug: string, fallback: ToolCardText) => ToolCardText;
  /** Prefix tool/info routes with `/${locale}` when viewing a non-English locale. */
  localePath: (path: string) => string;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en',
  setLocale: () => {},
  syncRouteLocale: () => {},
  t: DICTIONARIES.en,
  fmt,
  toolText: (_slug, fallback) => fallback,
  localePath: (path) => path,
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  // English first — the pre-paint inline script in layout.tsx already set
  // <html lang> from localStorage, so the switch below only corrects text.
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    const stored = readStoredLocale();
    if (stored) setLocaleState(stored);
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem(LOCALE_KEY, next);
    } catch {
      // storage blocked — locale just resets next visit
    }
  }, []);

  const syncRouteLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
  }, []);

  const toolText = useCallback(
    (slug: string, fallback: ToolCardText) => getToolCardText(slug, locale, fallback),
    [locale],
  );

  const localePath = useCallback(
    (path: string) => clientLocalePath(path, locale),
    [locale],
  );

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      syncRouteLocale,
      t: DICTIONARIES[locale],
      fmt,
      toolText,
      localePath,
    }),
    [locale, setLocale, syncRouteLocale, toolText, localePath],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}
