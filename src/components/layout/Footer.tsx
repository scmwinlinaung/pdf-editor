import Link from 'next/link';
import { SITE } from '@/lib/site';
import { CATEGORY_LABELS, toolsByCategory } from '@/lib/tools';
import { Logo } from './Logo';
import { AdSlot } from '@/components/ads/AdSlot';

const categories = toolsByCategory();

export function Footer() {
  return (
    <footer className="mt-20 border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-7">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-3 max-w-xs text-sm text-slate-500">{SITE.tagline}</p>
            <p className="mt-3 text-sm font-medium text-emerald-700">
              Every tool works 100% in your browser — your files are never uploaded.
            </p>
          </div>
          {categories.map(({ category, tools }) => (
            <nav key={category} aria-label={CATEGORY_LABELS[category]}>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {CATEGORY_LABELS[category]}
              </div>
              <ul className="mt-3 space-y-2">
                {tools.map((t) => (
                  <li key={t.slug}>
                    <Link
                      href={`/${t.slug}/`}
                      className="text-sm text-slate-600 hover:text-brand-600"
                    >
                      {t.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          {/* Notes is a standalone feature — its own column, outside the tools */}
          <nav aria-label="Notes">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Notes</div>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href="/notes/" className="text-sm text-slate-600 hover:text-brand-600">
                  Handwritten Notes
                </Link>
              </li>
            </ul>
          </nav>
          <nav aria-label="Company">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Company
            </div>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href="/about/" className="text-sm text-slate-600 hover:text-brand-600">
                  About
                </Link>
              </li>
              <li>
                <Link href="/contact/" className="text-sm text-slate-600 hover:text-brand-600">
                  Contact
                </Link>
              </li>
              <li>
                <Link href="/privacy/" className="text-sm text-slate-600 hover:text-brand-600">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms/" className="text-sm text-slate-600 hover:text-brand-600">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </nav>
        </div>
        <AdSlot slotEnvKey="FOOTER" format="horizontal" minHeight={250} className="mt-10" />
        <div className="mt-6 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-6 text-sm text-slate-400 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {SITE.name} · {SITE.domain}
          </p>
          <p>Free forever. No signup. No uploads.</p>
        </div>
      </div>
    </footer>
  );
}
