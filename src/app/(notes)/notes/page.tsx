// Handwritten Notes — standalone Notability-style feature (NOT part of the
// PDF tools registry). Library + full-screen editor over one static route;
// per-note deep links ride on the URL hash.

import type { Metadata } from 'next';
import { SITE } from '@/lib/site';
import { NotesClient } from '@/components/notes/NotesClient';

export const metadata: Metadata = {
  title: 'Handwritten Notes — Draw, Annotate & Record',
  description:
    'Notability-style handwriting notes in your browser: write with a pen or finger, annotate PDFs, and record audio synced to your ink. Free, private, nothing uploaded.',
  alternates: { canonical: '/notes/' },
  openGraph: {
    title: 'Handwritten Notes — Draw, Annotate & Record',
    description:
      'Write with a pen or finger, annotate PDFs, and record audio synced to your ink — 100% in your browser.',
    url: '/notes/',
    type: 'website',
    images: ['/og/notes.png'],
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Handwritten Notes',
  url: `${SITE.url}/notes/`,
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Any (browser)',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  description:
    'Free online handwritten notes app: ink with Apple Pencil or finger, PDF annotation, and audio recordings synced to your strokes. Works entirely in your browser.',
};

export default function NotesPage() {
  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <NotesClient />
    </>
  );
}
