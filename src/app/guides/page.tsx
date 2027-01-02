import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, Clock, ArrowRight } from 'lucide-react';
import { SITE } from '@/lib/site';
import { GUIDES } from '@/lib/guides';
import { getTool } from '@/lib/tools';
import { JsonLd } from '@/components/seo/JsonLd';
import { AdSlot } from '@/components/ads/AdSlot';

export const metadata: Metadata = {
  title: 'PDF Guides & Technical Resources',
  description: `In-depth, practical guides on PDF privacy, preserving original fonts when editing, AES-256 vs. post-quantum encryption, OCR scanning, and filling PDF forms safely on ${SITE.name}.`,
  alternates: { canonical: `${SITE.url}/guides/` },
  openGraph: {
    title: `PDF Guides & Technical Resources | ${SITE.name}`,
    description:
      'Original practical guides on browser-local PDF privacy, font preservation, post-quantum encryption, OCR workflows, and AcroForm filling.',
    url: `${SITE.url}/guides/`,
    siteName: SITE.name,
    type: 'website',
  },
};

export default function GuidesIndexPage() {
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE.url}/` },
      { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE.url}/guides/` },
    ],
  };

  return (
    <main id="main-content" className="mx-auto max-w-5xl px-4 py-12">
      <JsonLd data={breadcrumbLd} />

      <header className="max-w-3xl">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          PDF Knowledge Base
        </p>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Practical PDF guides &amp; privacy engineering notes
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Clear, technical guides written by the builders of {SITE.name} — explaining how
          browser-local PDF processing protects sensitive documents, how to edit text without
          losing fonts, when to choose post-quantum encryption, and how to handle scans and
          AcroForms cleanly.
        </p>
      </header>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {GUIDES.map((guide) => (
          <article
            key={guide.slug}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:border-brand-300 hover:shadow-md"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700">
                  {guide.category}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {guide.readingTime}
                </span>
                <span className="text-slate-400">· Updated {guide.updatedAt}</span>
              </div>
              <h2 className="mt-3 text-xl font-bold text-slate-900">
                <Link href={`/guides/${guide.slug}/`} className="hover:text-brand-600">
                  {guide.title}
                </Link>
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{guide.summary}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {guide.relatedTools.map((slug) => {
                  const t = getTool(slug);
                  if (!t) return null;
                  return (
                    <Link
                      key={slug}
                      href={`/${slug}/`}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-brand-300 hover:text-brand-700"
                    >
                      {t.name}
                    </Link>
                  );
                })}
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100">
              <Link
                href={`/guides/${guide.slug}/`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
              >
                Read guide
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>

      <AdSlot slotEnvKey="INCONTENT" format="horizontal" minHeight={250} className="mt-12" />
    </main>
  );
}
