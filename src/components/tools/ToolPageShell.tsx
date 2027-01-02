import Link from 'next/link';
import { BookOpen, CheckCircle2, Clock } from 'lucide-react';
import type { Locale } from '@/i18n';
import {
  getLocalizedTool,
  LOCALE_LABELS,
  toolLocalePath,
  type LocalizedToolConfig,
} from '@/i18n/tools';
import { faqJsonLd, howToJsonLd, webAppJsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { guidesForTool } from '@/lib/guides';
import { TOOL_EDITORIAL_NOTES } from '@/lib/toolGuides';
import { JsonLd } from '@/components/seo/JsonLd';
import { FAQSection } from '@/components/faq/FAQSection';
import { PrivacyNote } from './PrivacyNote';
import { ToolCard } from './ToolCard';
import { AdSlot } from '@/components/ads/AdSlot';
import type { ReactNode } from 'react';

export function HowToSection({
  tool,
  title,
}: {
  tool: LocalizedToolConfig;
  title?: string;
}) {
  const heading =
    title ??
    tool.howToTitle ??
    `How to ${tool.name.toLowerCase().replace(/^add /, '')} — in 3 steps`;
  return (
    <section className="mt-14" aria-labelledby="howto-heading">
      <h2 id="howto-heading" className="text-xl font-bold text-slate-900 sm:text-2xl">
        {heading}
      </h2>
      <ol className="mt-5 space-y-3">
        {tool.howTo.map((step, i) => (
          <li key={i} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
              {i + 1}
            </span>
            <p className="text-sm leading-relaxed text-slate-600">{step}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PracticalTipsSection({ slug }: { slug: string }) {
  const notes = TOOL_EDITORIAL_NOTES[slug];
  if (!notes) return null;
  return (
    <section
      className="mt-14 max-w-3xl rounded-2xl border border-slate-200 bg-white p-6"
      aria-labelledby="tips-heading"
    >
      <h2 id="tips-heading" className="text-lg font-bold text-slate-900 sm:text-xl">
        {notes.heading}
      </h2>
      <ul className="mt-4 space-y-2.5">
        {notes.tips.map((tip, i) => (
          <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-600">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
              aria-hidden="true"
            />
            <span>{tip}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t border-slate-100 pt-3.5 text-xs leading-relaxed text-slate-500">
        <strong className="font-semibold text-slate-700">Compatibility &amp; output: </strong>
        {notes.compatibility}
      </p>
    </section>
  );
}

export function RelatedGuidesSection({ slug }: { slug: string }) {
  const guides = guidesForTool(slug);
  if (guides.length === 0) return null;
  return (
    <section className="mt-12 max-w-3xl" aria-labelledby="related-guides-heading">
      <div className="flex items-center justify-between gap-4">
        <h2
          id="related-guides-heading"
          className="flex items-center gap-2 text-lg font-bold text-slate-900 sm:text-xl"
        >
          <BookOpen className="h-5 w-5 text-brand-600" aria-hidden="true" />
          Related PDF guides
        </h2>
        <Link
          href="/guides/"
          className="text-xs font-semibold text-brand-600 hover:underline"
        >
          All guides →
        </Link>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {guides.map((g) => (
          <Link
            key={g.slug}
            href={`/guides/${g.slug}/`}
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-brand-300 hover:shadow-sm"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">
                {g.category}
              </p>
              <h3 className="mt-1 text-sm font-bold text-slate-900 group-hover:text-brand-700">
                {g.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{g.summary}</p>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {g.readingTime}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function RelatedTools({
  slugs,
  locale = 'en',
}: {
  slugs: string[];
  locale?: Locale;
}) {
  const tools = slugs
    .map((s) => getLocalizedTool(s, locale))
    .filter((t): t is LocalizedToolConfig => Boolean(t));
  if (tools.length === 0) return null;
  const labels = LOCALE_LABELS[locale];
  return (
    <section className="mt-14" aria-labelledby="related-heading">
      <h2 id="related-heading" className="text-xl font-bold text-slate-900 sm:text-2xl">
        {labels.relatedHeading}
      </h2>
      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {tools.map((t) => (
          <ToolCard key={t.slug} tool={t} href={toolLocalePath(t.slug, locale)} />
        ))}
      </div>
    </section>
  );
}

export { PrivacyNote };

/** Keyword-rich intro copy — rendered below the tool UI, above the How-to steps. */
export function IntroSection({ tool }: { tool: LocalizedToolConfig }) {
  if (!tool.intro) return null;
  return (
    <section className="mt-14 max-w-3xl" aria-labelledby="intro-heading">
      <h2 id="intro-heading" className="text-xl font-bold text-slate-900 sm:text-2xl">
        {tool.intro.heading}
      </h2>
      {tool.intro.paragraphs.map((p, i) => (
        <p key={i} className="mt-3 text-sm leading-relaxed text-slate-600">
          {p}
        </p>
      ))}
    </section>
  );
}

/**
 * Common scaffold for every tool page (English and localized /[locale]/[tool]/):
 * JSON-LD, H1, workflow slot, PrivacyNote, in-content ad, intro, How-to steps,
 * practical tips & related guides (English), FAQ, related links.
 */
export function ToolPageShell({
  slug,
  locale = 'en',
  children,
  howToTitle,
}: {
  slug: string;
  locale?: Locale;
  children: ReactNode;
  howToTitle?: string;
}) {
  const tool = getLocalizedTool(slug, locale);
  if (!tool) throw new Error(`Unknown tool slug: ${slug}`);
  const labels = LOCALE_LABELS[locale];
  const isEnglish = locale === 'en';

  return (
    <>
      <JsonLd
        data={[
          webAppJsonLd(tool, locale),
          howToJsonLd(tool, locale),
          faqJsonLd(tool, locale),
          breadcrumbJsonLd(tool, locale),
        ]}
      />
      <article>
        <header>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            {tool.h1}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">{tool.tagline}</p>
        </header>
        <div className="mt-8">{children}</div>
        <PrivacyNote />
        <AdSlot slotEnvKey="INCONTENT" format="horizontal" minHeight={280} className="mt-10" />
        <IntroSection tool={tool} />
        <HowToSection tool={tool} title={howToTitle ?? tool.howToTitle} />
        {isEnglish && <PracticalTipsSection slug={slug} />}
        {isEnglish && <RelatedGuidesSection slug={slug} />}
        <FAQSection faqs={tool.faqs} title={labels.faqTitle} />
        <RelatedTools slugs={tool.related} locale={locale} />
      </article>
    </>
  );
}
