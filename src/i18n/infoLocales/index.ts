import { LOCALES, localePath } from '../index';
import type { NonEnLocale } from '../tools';
import { deInfo } from './de';
import { esInfo } from './es';
import { hiInfo } from './hi';
import { jaInfo } from './ja';
import { myInfo } from './my';
import { ruInfo } from './ru';
import { zhInfo } from './zh';
import type {
  AboutLocaleContent,
  ContactLocaleContent,
  InfoPageSlug,
  LocaleInfoBundle,
  LocalizedInfoMap,
  PrivacyLocaleContent,
  TermsLocaleContent,
} from './types';

export type {
  AboutLocaleContent,
  ContactLocaleContent,
  InfoPageSlug,
  LocaleInfoBundle,
  LocalizedInfoMap,
  PrivacyLocaleContent,
  TermsLocaleContent,
};

export const INFO_PAGE_SLUGS: readonly InfoPageSlug[] = ['about', 'contact', 'privacy', 'terms'] as const;

export const INFO_LOCALES: LocalizedInfoMap = {
  my: myInfo,
  es: esInfo,
  de: deInfo,
  ru: ruInfo,
  hi: hiInfo,
  zh: zhInfo,
  ja: jaInfo,
};

export function infoLocalePath(slug: InfoPageSlug, locale: (typeof LOCALES)[number]): string {
  return localePath(`/${slug}/`, locale);
}

export function infoHreflangPaths(slug: InfoPageSlug): Record<string, string> {
  const out: Record<string, string> = {};
  for (const loc of LOCALES) {
    out[loc] = infoLocalePath(slug, loc);
  }
  out['x-default'] = infoLocalePath(slug, 'en');
  return out;
}

export function getLocalizedInfoBundle(locale: NonEnLocale): LocaleInfoBundle {
  return INFO_LOCALES[locale];
}
