import Link from 'next/link';
import { Download, FileEdit, Mic, MousePointerClick, Ban, Gauge, WifiOff, ShieldCheck, Volume2, Wallet } from 'lucide-react';
import { TOOLS } from '@/lib/tools';
import { ToolCard } from '@/components/tools/ToolCard';
import { AdSlot } from '@/components/ads/AdSlot';
import { HomeDropzone } from './HomeDropzone';
import { HomeFAQ } from './HomeFAQ';

const STEPS = [
  {
    icon: MousePointerClick,
    title: '1. Drop your file',
    text: 'Drag a PDF into any tool or pick one from your device. Nothing is uploaded — the file opens directly in your browser.',
  },
  {
    icon: FileEdit,
    title: '2. Edit & master it',
    text: 'Merge, split, compress, sign, edit, protect — choose your tool and adjust the options to fit the job.',
  },
  {
    icon: Download,
    title: '3. Download instantly',
    text: 'Your finished file is generated on your device and saves immediately. No waiting queue, no email links.',
  },
];

const WHY = [
  {
    icon: ShieldCheck,
    title: 'Secure & private by design',
    text: 'Files are processed on your device — there is no server to upload to. Secure PDF editing, safe even for confidential documents.',
  },
  {
    icon: Wallet,
    title: 'Free forever',
    text: `All ${TOOLS.length} tools, unlimited use, full-quality output. No premium tier hiding the features you need.`,
  },
  {
    icon: Ban,
    title: 'No signup',
    text: 'No account, no email, no installation. Open a tool and start working immediately.',
  },
  {
    icon: Gauge,
    title: 'Fast',
    text: 'No upload wait. Processing starts the moment your file is dropped and runs at your device speed.',
  },
  {
    icon: WifiOff,
    title: 'Works anywhere',
    text: 'Runs in every modern browser — desktop, tablet, or phone. Once the page is loaded, even a flaky connection cannot interrupt your work.',
  },
];

export function HomePage() {
  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50/70 via-white to-white">
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-14 text-center sm:pt-20">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Your files never leave your device
          </p>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            100% free, private, AI-powered PDF editor —{' '}
            <span className="text-brand-600">edit and master your PDFs easily, quickly, securely</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            {TOOLS.length} free tools to merge, split, compress, convert, OCR, sign, edit, and protect
            PDF documents — with AI narration and voice commands built in. Everything runs 100% in
            your browser, so your files stay private.
          </p>
          <HomeDropzone />
        </div>
      </section>

      {/* Tool grid */}
      <section className="mx-auto max-w-6xl px-4 pt-16" aria-labelledby="tools-heading">
        <h2 id="tools-heading" className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
          All PDF tools
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-sm text-slate-500">
          Every tool is free, unlimited, and private — pick what you need.
        </p>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {TOOLS.map((t) => (
            <ToolCard key={t.slug} tool={t} />
          ))}
        </div>
      </section>

      {/* Voice spotlight — PDF to voice & voice to PDF */}
      <section className="mx-auto max-w-6xl px-4 pt-20" aria-labelledby="voice-heading">
        <h2 id="voice-heading" className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
          PDF to voice, voice to PDF
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-sm text-slate-500">
          Two tools you will not find anywhere else with this level of privacy — both run 100% in
          your browser.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link
            href="/pdf-to-speech/"
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
              <Volume2 className="h-5.5 w-5.5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-bold text-slate-900">Convert PDF to voice</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Turn any document into natural spoken audio. Six AI voices, adjustable speed, and a
              downloadable MP3 — generated on your device.
            </p>
          </Link>
          <Link
            href="/speech-to-pdf/"
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
              <Mic className="h-5.5 w-5.5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-bold text-slate-900">Turn voice into PDF</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Record your voice or drop in an audio file and get a tidy transcript PDF — speech
              recognition runs entirely on your device.
            </p>
          </Link>
        </div>
      </section>

      {/* How it works */}
      <AdSlot slotEnvKey="INCONTENT" format="horizontal" minHeight={280} className="mx-auto mt-16 max-w-4xl px-4" />
      <section className="mx-auto max-w-6xl px-4 pt-20" aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
          How it works
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map((s) => (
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
          Why choose PDF Editor Asia
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WHY.map((w) => (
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

      <div className="mx-auto max-w-3xl px-4">
        <HomeFAQ />
      </div>
    </main>
  );
}
