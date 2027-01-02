import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE } from '@/lib/site';
import { Bug, BookOpen, Mail, ShieldCheck } from 'lucide-react';
import { infoHreflangPaths } from '@/i18n/infoLocales';

export const metadata: Metadata = {
  title: 'Contact',
  description: `Contact ${SITE.name} for bug reports, tool requests, privacy questions, or security feedback.`,
  alternates: {
    canonical: `${SITE.url}/contact/`,
    languages: infoHreflangPaths('contact'),
  },
};

export default function ContactPage() {
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Contact us</h1>

      <div className="mt-6 space-y-6 text-sm leading-7 text-slate-600 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_a]:text-brand-600 [&_a:hover]:underline">
        <p>
          Questions, bug reports, language-localization corrections, new tool suggestions, or
          privacy inquiries — we read and review every message directly. Because {SITE.name} has no
          user accounts, email is the fastest way to reach the maintainer.
        </p>

        <a
          href={`mailto:${SITE.email}?subject=${encodeURIComponent(`${SITE.name} inquiry`)}`}
          className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-brand-300"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-bold text-slate-900">{SITE.email}</span>
            <span className="text-xs text-slate-500">
              Typical response time: 1–3 business days.
            </span>
          </span>
        </a>

        <h2>Helpful details to include</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Bug className="h-4 w-4 text-brand-600" aria-hidden="true" />
              Reporting a PDF bug
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Share the tool URL, your browser &amp; operating system (for example Chrome on Windows
              or Safari on iOS), steps to reproduce, and any error message shown on screen.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Privacy &amp; security questions
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              For security disclosures, open-source package questions, or GDPR/CCPA inquiries,
              email us directly with &ldquo;Security&rdquo; or &ldquo;Privacy&rdquo; in the subject
              line.
            </p>
          </div>
        </div>

        <h2>Quick answers before emailing</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Looking for how-to help?</strong> Check our{' '}
            <Link href="/guides/">PDF Guides</Link> for step-by-step walkthroughs on font
            preservation, OCR scanning, form flattening, and encryption.
          </li>
          <li>
            <strong>Missing a file you edited?</strong> Because processing runs 100% inside your
            browser, we do not store copies of uploaded or exported PDFs and cannot recover deleted
            local files.
          </li>
          <li>
            <strong>Please do not email confidential PDFs:</strong> standard email is not
            end-to-end encrypted. If you want to share a reproducible bug sample, create a small
            dummy test PDF with synthetic text instead.
          </li>
        </ul>

        <p className="flex items-center gap-2 text-xs text-slate-500">
          <BookOpen className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span>
            Maintainer &amp; technical architecture details are documented on our{' '}
            <Link href="/about/">About page</Link> and <Link href="/changelog/">Changelog</Link>.
          </span>
        </p>
      </div>
    </main>
  );
}
