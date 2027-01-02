import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen, Clock, ShieldCheck } from 'lucide-react';
import { SITE } from '@/lib/site';
import { GUIDES, getGuide, type GuideArticle } from '@/lib/guides';
import { getTool } from '@/lib/tools';
import { JsonLd } from '@/components/seo/JsonLd';
import { ToolCard } from '@/components/tools/ToolCard';
import { AdSlot } from '@/components/ads/AdSlot';

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return {};
  const url = `${SITE.url}/guides/${guide.slug}/`;
  return {
    title: guide.seoTitle,
    description: guide.description,
    alternates: { canonical: url },
    openGraph: {
      title: `${guide.title} | ${SITE.name}`,
      description: guide.description,
      url,
      siteName: SITE.name,
      type: 'article',
      publishedTime: guide.publishedAt,
      modifiedTime: guide.updatedAt,
    },
    twitter: {
      card: 'summary',
      title: `${guide.title} | ${SITE.name}`,
      description: guide.description,
    },
  };
}

function articleJsonLd(guide: GuideArticle) {
  return {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: guide.title,
    description: guide.description,
    datePublished: guide.publishedAt,
    dateModified: guide.updatedAt,
    inLanguage: 'en',
    author: { '@type': 'Organization', name: SITE.name, url: `${SITE.url}/about/` },
    publisher: { '@type': 'Organization', name: SITE.name, url: `${SITE.url}/` },
    mainEntityOfPage: `${SITE.url}/guides/${guide.slug}/`,
  };
}

function breadcrumbJsonLd(guide: GuideArticle) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE.url}/` },
      { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE.url}/guides/` },
      { '@type': 'ListItem', position: 3, name: guide.title, item: `${SITE.url}/guides/${guide.slug}/` },
    ],
  };
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();

  const tools = guide.relatedTools.map(getTool).filter((t): t is NonNullable<typeof t> => Boolean(t));
  const otherGuides = GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 3);

  return (
    <main id="main-content" className="mx-auto max-w-4xl px-4 py-10">
      <JsonLd data={[articleJsonLd(guide), breadcrumbJsonLd(guide)]} />

      <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
        <Link href="/" className="hover:text-brand-600">Home</Link>
        <span className="mx-1.5 text-slate-300">/</span>
        <Link href="/guides/" className="hover:text-brand-600">Guides</Link>
        <span className="mx-1.5 text-slate-300">/</span>
        <span className="text-slate-700">{guide.category}</span>
      </nav>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_240px]">
        <article>
          <header>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {guide.category}
              </span>
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {guide.readingTime}
              </span>
              <span className="text-slate-400">· Updated {guide.updatedAt}</span>
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {guide.title}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-600">{guide.summary}</p>
          </header>

          {/* Table of contents (compact on mobile, jump links everywhere) */}
          <nav
            aria-label="On this page"
            className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 lg:hidden"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">On this page</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {guide.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-slate-700 hover:text-brand-600">
                    {s.heading}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-8 space-y-10">
            {guide.sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-24">
                <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{section.heading}</h2>
                {section.paragraphs.map((p, idx) => (
                  <p key={idx} className="mt-3 text-sm leading-7 text-slate-600 sm:text-[15px]">
                    {p}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7 text-slate-600 sm:text-[15px]">
                    {section.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                )}
                {section.table && (
                  <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="bg-slate-50 text-slate-700">
                        <tr>
                          {section.table.headers.map((h) => (
                            <th key={h} className="border-b border-slate-200 px-4 py-2.5 font-semibold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white text-slate-600">
                        {section.table.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-4 py-2.5 ${cIdx === 0 ? 'font-medium text-slate-800' : ''}`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* Key takeaway box */}
          <aside className="mt-10 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-emerald-900">
              <ShieldCheck className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              Key takeaway
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-emerald-900/90">{guide.takeaway}</p>
          </aside>

          <AdSlot slotEnvKey="INCONTENT" format="horizontal" minHeight={250} className="mt-10" />

          {/* Try the related tools */}
          {tools.length > 0 && (
            <section className="mt-12" aria-labelledby="guide-tools-heading">
              <h2 id="guide-tools-heading" className="text-xl font-bold text-slate-900">
                Try these tools right in your browser
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {tools.map((t) => (
                  <ToolCard key={t.slug} tool={t} />
                ))}
              </div>
            </section>
          )}

          {/* Further reading */}
          <section className="mt-12 border-t border-slate-200 pt-8" aria-labelledby="more-guides-heading">
            <h2 id="more-guides-heading" className="text-lg font-bold text-slate-900">
              More PDF guides
            </h2>
            <ul className="mt-4 space-y-3">
              {otherGuides.map((g) => (
                <li key={g.slug} className="rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-300">
                  <Link href={`/guides/${g.slug}/`} className="block">
                    <span className="text-xs font-semibold text-brand-600">{g.category}</span>
                    <span className="mt-0.5 block text-sm font-bold text-slate-900">{g.title}</span>
                    <span className="mt-1 block text-xs text-slate-500">{g.summary}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <div className="mt-8">
            <Link
              href="/guides/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-600"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              All PDF guides
            </Link>
          </div>
        </article>

        {/* Sticky desktop TOC */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">On this page</p>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
              {guide.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="hover:text-brand-600">
                    {s.heading}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-5 border-t border-slate-100 pt-4">
              <Link href="/changelog/" className="text-xs font-semibold text-brand-600 hover:underline">
                View product changelog →
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
