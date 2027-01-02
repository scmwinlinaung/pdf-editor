'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, Clock, Download, FileEdit, Mic, MousePointerClick, Ban, Gauge, WifiOff, ShieldCheck, Volume2, Wallet } from 'lucide-react';
import { TOOLS } from '@/lib/tools';
import { GUIDES } from '@/lib/guides';
import { ToolCard } from '@/components/tools/ToolCard';
import { AdSlot } from '@/components/ads/AdSlot';
import { HomeDropzone } from './HomeDropzone';
import { HomeFAQ } from './HomeFAQ';
import { useLocale } from '@/i18n/LocaleProvider';

const STEP_ICONS = [MousePointerClick, FileEdit, Download];
const WHY_ICONS = [ShieldCheck, Wallet, Ban, Gauge, WifiOff];

export function HomePage() {
  const { t, fmt, toolText, localePath } = useLocale();
  const steps = t.home.steps.map((s, i) => ({ ...s, icon: STEP_ICONS[i] }));
  const why = t.home.why.map((w, i) => ({
    ...w,
    icon: WHY_ICONS[i],
    text: fmt(w.text, { count: TOOLS.length }),
  }));

  return (
    <main id="main-content">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50/70 via-white to-white">
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-14 text-center sm:pt-20">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {t.home.heroBadge}
          </p>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            {t.home.heroTitle}{' '}
            <span className="text-brand-600">{t.home.heroTitleHighlight}</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            {fmt(t.home.heroSubtitle, { count: TOOLS.length })}
          </p>
          <HomeDropzone />
        </div>
      </section>

      {/* Tool grid */}
      <section className="mx-auto max-w-6xl px-4 pt-16" aria-labelledby="tools-heading">
        <h2 id="tools-heading" className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
          {t.home.toolsHeading}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-sm text-slate-500">
          {t.home.toolsSub}
        </p>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {TOOLS.map((item) => {
            const loc = toolText(item.slug, item);
            return (
              <ToolCard
                key={item.slug}
                tool={{ ...item, name: loc.name, tagline: loc.tagline }}
                href={localePath(`/${item.slug}/`)}
              />
            );
          })}
        </div>
      </section>

      {/* Voice spotlight — PDF to voice & voice to PDF */}
      <section className="mx-auto max-w-6xl px-4 pt-20" aria-labelledby="voice-heading">
        <h2 id="voice-heading" className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
          {t.home.voiceHeading}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-sm text-slate-500">
          {t.home.voiceSub}
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link
            href={localePath('/pdf-to-speech/')}
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
              <Volume2 className="h-5.5 w-5.5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-bold text-slate-900">{t.home.voiceTtsTitle}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              {t.home.voiceTtsText}
            </p>
          </Link>
          <Link
            href={localePath('/speech-to-pdf/')}
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
              <Mic className="h-5.5 w-5.5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-bold text-slate-900">{t.home.voiceSttTitle}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              {t.home.voiceSttText}
            </p>
          </Link>
        </div>
      </section>

      {/* How it works */}
      <AdSlot slotEnvKey="INCONTENT" format="horizontal" minHeight={280} className="mx-auto mt-16 max-w-4xl px-4" />
      <section className="mx-auto max-w-6xl px-4 pt-20" aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
          {t.home.howHeading}
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.title} className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <s.icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-bold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Why us */}
      <section className="mx-auto max-w-6xl px-4 pt-20" aria-labelledby="why-heading">
        <h2 id="why-heading" className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
          {t.home.whyHeading}
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {why.map((w) => (
            <div key={w.title} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <w.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{w.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{w.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* In-depth PDF Guides — original technical articles */}
      <section className="mx-auto max-w-6xl px-4 pt-20" aria-labelledby="guides-heading">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 id="guides-heading" className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {t.home.guidesHeading}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">{t.home.guidesSub}</p>
          </div>
          <Link
            href="/guides/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
          >
            {t.home.guidesAllLink}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {GUIDES.slice(0, 3).map((guide) => (
            <Link
              key={guide.slug}
              href={`/guides/${guide.slug}/`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700">
                    <BookOpen className="h-3 w-3" aria-hidden="true" />
                    {guide.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {guide.readingTime}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900 group-hover:text-brand-600">
                  {guide.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{guide.summary}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
                Read guide <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4">
        <HomeFAQ faqs={[...t.home.faqs]} title={t.home.faqTitle} />
      </div>
    </main>
  );
}
