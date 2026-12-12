import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';
import { TOOLS } from '@/lib/tools';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticPages = ['', 'about', 'contact', 'privacy', 'terms'].map((p) => ({
    url: `${SITE.url}/${p && p + '/'}`,
    lastModified: now,
    changeFrequency: 'monthly' as const,
    priority: p === '' ? 1 : 0.3,
  }));
  const toolPages = TOOLS.map((t) => ({
    url: `${SITE.url}/${t.slug}/`,
    lastModified: now,
    changeFrequency: 'monthly' as const,
    priority: 0.9,
  }));
  return [...staticPages, ...toolPages];
}
