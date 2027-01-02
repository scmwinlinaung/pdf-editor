import type { Metadata } from 'next';
import { SITE } from '@/lib/site';
import { TOOLS } from '@/lib/tools';
import { JsonLd } from '@/components/seo/JsonLd';
import { HomePage } from '@/components/home/Sections';

export const metadata: Metadata = {
  title: `${SITE.name} — Free & Secure Online PDF Tools`,
  description: SITE.description,
  keywords: [
    '100% free pdf editor',
    'free pdf editor',
    'private pdf editor',
    'ai powered pdf editor',
    'free pdf tools',
    'online pdf editor',
    'secure pdf editing',
    'edit pdf online',
    'pdf to voice',
    'voice to pdf',
    'pdf to speech',
    'speech to pdf',
    'pdf to word',
    'pdf to excel',
    'merge pdf',
    'compress pdf',
    'ocr pdf',
    'sign pdf online',
  ],
  alternates: {
    canonical: `${SITE.url}/`,
    languages: {
      en: `${SITE.url}/`,
      my: `${SITE.url}/my/`,
      es: `${SITE.url}/es/`,
      de: `${SITE.url}/de/`,
      ru: `${SITE.url}/ru/`,
      hi: `${SITE.url}/hi/`,
      zh: `${SITE.url}/zh/`,
      ja: `${SITE.url}/ja/`,
      'x-default': `${SITE.url}/`,
    },
  },
  openGraph: {
    title: `${SITE.name} — Free & Secure Online PDF Tools`,
    description: SITE.description,
    url: `${SITE.url}/`,
    siteName: SITE.name,
    type: 'website',
    images: [{ url: '/og/default.png', width: 1200, height: 630, alt: SITE.name }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE.name} — Free & Secure Online PDF Tools`,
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
    keywords: '100% free pdf editor, private pdf editor, ai powered pdf editor, secure pdf editing, pdf to word, pdf to excel, pdf to voice, voice to pdf, online pdf editor',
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
