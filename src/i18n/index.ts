// Locale registry + merge + interpolation. The merged Burmese dictionary is
// computed once at module load; components just read `t.<area>.<key>` off
// the context — missing Burmese keys come back as their English original.

import { en, type Dictionary } from './locales/en';
import { my } from './locales/my';

export type Locale = 'en' | 'my';
export const LOCALES: Locale[] = ['en', 'my'];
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
};

/** Read the stored locale choice (SSR-safe; returns null when unset). */
export function readStoredLocale(): Locale | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCALE_KEY);
    return raw === 'my' || raw === 'en' ? raw : null;
  } catch {
    return null;
  }
}

export { en, type Dictionary };
