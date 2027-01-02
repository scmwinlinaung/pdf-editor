import { execSync } from 'node:child_process';
import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';
import { TOOLS } from '@/lib/tools';
import { GUIDES } from '@/lib/guides';
import { NON_EN_LOCALES, toolHreflangPaths, toolLocalePath } from '@/i18n/tools';
import {
  INFO_PAGE_SLUGS,
  infoHreflangPaths,
  infoLocalePath,
  type InfoPageSlug,
} from '@/i18n/infoLocales';

export const dynamic = 'force-static';

// Date-only W3C datetime. Millisecond-precision ISO (a raw new Date()
// passed through by Next) made Search Console report "sitemap could not
// be read"; date-only is the bulletproof form. The last commit's date is
// the honest whole-site change signal — new Date() claimed every page
// changed on every deploy.
function siteLastmod(): string {
  try {
    return execSync('git log -1 --format=%cs').toString().trim();
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function toAbsLanguages(paths: Record<string, string>): { languages: Record<string, string> } {
  const languages: Record<string, string> = {};
  for (const [key, path] of Object.entries(paths)) {
    languages[key] = `${SITE.url}${path}`;
  }
  return { languages };
}

function toolAlternates(slug: string): { languages: Record<string, string> } {
  return toAbsLanguages(toolHreflangPaths(slug));
}

function homeAlternates(): { languages: Record<string, string> } {
  const languages: Record<string, string> = {
    en: `${SITE.url}/`,
  };
  for (const loc of NON_EN_LOCALES) {
    languages[loc] = `${SITE.url}/${loc}/`;
  }
  languages['x-default'] = `${SITE.url}/`;
  return { languages };
}

function isInfoSlug(p: string): p is InfoPageSlug {
  return (INFO_PAGE_SLUGS as readonly string[]).includes(p);
}

export default function sitemap(): MetadataRoute.Sitemap {
  const now = siteLastmod();
  const staticPages = ['', 'about', 'changelog', 'contact', 'privacy', 'terms'].map((p) => ({
    url: `${SITE.url}/${p && p + '/'}`,
    lastModified: now,
    changeFrequency: 'monthly' as const,
    priority: p === '' ? 1 : 0.4,
    ...(p === ''
      ? { alternates: homeAlternates() }
      : isInfoSlug(p)
        ? { alternates: toAbsLanguages(infoHreflangPaths(p)) }
        : {}),
  }));
  const localizedHomePages = NON_EN_LOCALES.map((locale) => ({
    url: `${SITE.url}/${locale}/`,
    lastModified: now,
    changeFrequency: 'monthly' as const,
    priority: 0.9,
    alternates: homeAlternates(),
  }));
  const localizedInfoPages = NON_EN_LOCALES.flatMap((locale) =>
    INFO_PAGE_SLUGS.map((slug) => ({
      url: `${SITE.url}${infoLocalePath(slug, locale)}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.35,
      alternates: toAbsLanguages(infoHreflangPaths(slug)),
    })),
  );
  const guidesIndex = {
    url: `${SITE.url}/guides/`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.85,
  };
  const guidePages = GUIDES.map((g) => ({
    url: `${SITE.url}/guides/${g.slug}/`,
    lastModified: g.updatedAt,
    changeFrequency: 'monthly' as const,
    priority: 0.8,
  }));
  // Notes is a standalone feature (not in the tools registry)
  const notesPage = {
    url: `${SITE.url}/notes/`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.9,
  };
  const toolPages = TOOLS.map((t) => ({
    url: `${SITE.url}/${t.slug}/`,
    lastModified: now,
    changeFrequency: 'monthly' as const,
    priority: 0.9,
    alternates: toolAlternates(t.slug),
  }));
  const localizedToolPages = NON_EN_LOCALES.flatMap((locale) =>
    TOOLS.map((t) => ({
      url: `${SITE.url}${toolLocalePath(t.slug, locale)}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
      alternates: toolAlternates(t.slug),
    })),
  );
  return [
    ...staticPages,
    ...localizedHomePages,
    ...localizedInfoPages,
    guidesIndex,
    ...guidePages,
    notesPage,
    ...toolPages,
    ...localizedToolPages,
  ];
}
