import type { Metadata } from 'next';
import { SITE } from '@/lib/site';
import { TOOLS } from '@/lib/tools';
import { JsonLd } from '@/components/seo/JsonLd';
import { HomePage } from '@/components/home/Sections';

export const metadata: Metadata = {
  title: `${SITE.name} — Free Online PDF Tools`,
  description: SITE.description,
  alternates: { canonical: `${SITE.url}/` },
  openGraph: {
    title: `${SITE.name} — Free Online PDF Tools`,
    description: SITE.description,
    url: `${SITE.url}/`,
    siteName: SITE.name,
    type: 'website',
    images: [{ url: '/og/default.png', width: 1200, height: 630, alt: SITE.name }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE.name} — Free Online PDF Tools`,
    description: SITE.description,
    images: ['/og/default.png'],
  },
};

export default function Page() {
  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    url: `${SITE.url}/`,
    description: SITE.description,
  };
  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE.name,
    url: `${SITE.url}/`,
    email: SITE.email,
  };
  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'All PDF tools',
    itemListElement: TOOLS.map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: t.name,
      url: `${SITE.url}/${t.slug}/`,
    })),
  };
  return (
    <>
      <JsonLd data={[websiteJsonLd, orgJsonLd, itemListJsonLd]} />
      <HomePage />
    </>
  );
}
