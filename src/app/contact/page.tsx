import type { Metadata } from 'next';
import { SITE } from '@/lib/site';
import { Mail } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Contact PDF Editor Asia — questions, bug reports, and feedback.',
  alternates: { canonical: `${SITE.url}/contact/` },
};

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-3xl font-extrabold text-slate-900">Contact us</h1>

      <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-600">
        <p>
          Questions, bug reports, tool suggestions, or privacy requests — we read everything.
          Since {SITE.name} has no accounts, email is the fastest way to reach us.
        </p>
        <a
          href={`mailto:${SITE.email}?subject=${encodeURIComponent(`${SITE.name} feedback`)}`}
          className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-brand-300"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-bold text-slate-900">{SITE.email}</span>
            <span className="text-xs text-slate-500">
              We typically reply within a few days.
            </span>
          </span>
        </a>
        <p className="text-xs text-slate-400">
          Please never attach confidential documents you would not share — although we cannot open
          files sent to us in normal operation, email itself is not end-to-end encrypted.
        </p>
      </div>
    </main>
  );
}
