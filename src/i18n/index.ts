// Locale registry + merge + interpolation. Each locale's dictionary is
// merged with English once at module load; components just read
// `t.<area>.<key>` off the context — missing keys come back as their
// English original.

import { en, type Dictionary } from './locales/en';
import { my } from './locales/my';
import { es } from './locales/es';
import { de } from './locales/de';
import { ru } from './locales/ru';
import { hi } from './locales/hi';
import { zh } from './locales/zh';
import { ja } from './locales/ja';

export type Locale = 'en' | 'my' | 'es' | 'de' | 'ru' | 'hi' | 'zh' | 'ja';
export const LOCALES: Locale[] = ['en', 'my', 'es', 'de', 'ru', 'hi', 'zh', 'ja'];
export const LOCALE_KEY = 'pdfeditor-locale';

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends string
    ? string
    : T[K] extends readonly (infer U)[]
      ? DeepPartial<U>[]
      : DeepPartial<T[K]>;
};

export type LocaleDictionary = DeepPartial<Dictionary>;

/** English wins wherever the locale dict omits or type-narrows a value. */
function merge<T>(base: T, override: unknown): T {
  if (Array.isArray(base)) {
    const over = Array.isArray(override) ? override : [];
    return base.map((item, i) => (over[i] !== undefined ? merge(item, over[i]) : item)) as unknown as T;
  }
  if (base !== null && typeof base === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(base as Record<string, unknown>)) {
      const overVal = (override as Record<string, unknown>)?.[key];
      out[key] = overVal !== undefined ? merge((base as Record<string, unknown>)[key], overVal) : (base as Record<string, unknown>)[key];
    }
    return out as T;
  }
  return (override !== undefined ? override : base) as T;
}

/** `{name}` interpolation for dictionary strings. */
export function fmt(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : match,
  );
}

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  my: merge(en, my),
  es: merge(en, es),
  de: merge(en, de),
  ru: merge(en, ru),
  hi: merge(en, hi),
  zh: merge(en, zh),
  ja: merge(en, ja),
};

/** Read the stored locale choice (SSR-safe; returns null when unset). */
export function readStoredLocale(): Locale | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCALE_KEY);
    return (LOCALES as string[]).includes(raw ?? '') ? (raw as Locale) : null;
  } catch {
    return null;
  }
}

export function getLocale(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}

/** Prefix a site-relative path ('/about/', '/merge-pdf/', '/') for a locale. */
export function localePath(path: string, locale: Locale): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (locale === 'en') return normalized;
  return normalized === '/' ? `/${locale}/` : `/${locale}${normalized}`;
}

export { en, type Dictionary };
