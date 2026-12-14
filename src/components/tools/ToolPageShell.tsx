import { ShieldCheck } from 'lucide-react';
import type { ToolConfig } from '@/lib/tools';
import { getTool } from '@/lib/tools';
import { faqJsonLd, howToJsonLd, webAppJsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { JsonLd } from '@/components/seo/JsonLd';
import { FAQSection } from '@/components/faq/FAQSection';
import { ToolCard } from './ToolCard';
import { AdSlot } from '@/components/ads/AdSlot';
import type { ReactNode } from 'react';

export function HowToSection({ tool }: { tool: ToolConfig }) {
  return (
    <section className="mt-14" aria-labelledby="howto-heading">
      <h2 id="howto-heading" className="text-xl font-bold text-slate-900 sm:text-2xl">
        How to {tool.name.toLowerCase().replace(/^add /, '')} — in 3 steps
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

export function RelatedTools({ slugs }: { slugs: string[] }) {
  const tools = slugs.map(getTool).filter((t): t is ToolConfig => Boolean(t));
  if (tools.length === 0) return null;
  return (
    <section className="mt-14" aria-labelledby="related-heading">
      <h2 id="related-heading" className="text-xl font-bold text-slate-900 sm:text-2xl">
        Related tools
      </h2>
      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {tools.map((t) => (
          <ToolCard key={t.slug} tool={t} />
        ))}
      </div>
    </section>
  );
}

export function PrivacyNote() {
  return (
    <p className="mt-10 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
      <ShieldCheck className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
      100% private: this tool runs entirely in your browser. Your file is never uploaded to any
      server.
    </p>
  );
}

/** Keyword-rich intro copy — rendered below the tool UI, above the How-to steps. */
export function IntroSection({ tool }: { tool: ToolConfig }) {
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
 * Common scaffold for every tool page: JSON-LD, H1, workflow slot,
 * in-content ad, How-to steps, FAQ, related links.
 */
export function ToolPageShell({
  slug,
  children,
  howToTitle,
}: {
  slug: string;
  children: ReactNode;
  howToTitle?: string;
}) {
  const tool = getTool(slug);
  if (!tool) throw new Error(`Unknown tool slug: ${slug}`);
  return (
    <>
      <JsonLd data={[webAppJsonLd(tool), howToJsonLd(tool), faqJsonLd(tool), breadcrumbJsonLd(tool)]} />
      <article>
        <header>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{tool.h1}</h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">{tool.tagline}</p>
        </header>
        <div className="mt-8">{children}</div>
        <PrivacyNote />
        <AdSlot slotEnvKey="INCONTENT" format="horizontal" minHeight={280} className="mt-10" />
        <IntroSection tool={tool} />
        <HowToSection tool={tool} />
        <FAQSection faqs={tool.faqs} />
        <RelatedTools slugs={tool.related} />
      </article>
    </>
  );
}
