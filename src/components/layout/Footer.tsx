'use client';

import Link from 'next/link';
import { SITE } from '@/lib/site';
import { toolsByCategory } from '@/lib/tools';
import { Logo } from './Logo';
import { AdSlot } from '@/components/ads/AdSlot';
import { useLocale } from '@/i18n/LocaleProvider';

const categories = toolsByCategory();

export function Footer() {
  const { t, toolText, localePath } = useLocale();
  return (
    <footer className="mt-20 border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-7">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-3 max-w-xs text-sm text-slate-500">{t.footer.tagline}</p>
            <p className="mt-3 text-sm font-medium text-emerald-700">
              {t.footer.browserPromise}
            </p>
          </div>
          {categories.map(({ category, tools }) => (
            <nav key={category} aria-label={t.categories[category] as string}>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {t.categories[category] as string}
              </div>
              <ul className="mt-3 space-y-2">
                {tools.map((tool) => {
                  const loc = toolText(tool.slug, tool);
                  return (
                    <li key={tool.slug}>
                      <Link
                        href={localePath(`/${tool.slug}/`)}
                        className="text-sm text-slate-600 hover:text-brand-600"
                      >
                        {loc.name}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          ))}
          {/* Notes is a standalone feature — its own column, outside the tools */}
          <nav aria-label={t.common.notes}>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.common.notes}
            </div>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href="/notes/" className="text-sm text-slate-600 hover:text-brand-600">
                  {t.footer.handwrittenNotes}
                </Link>
              </li>
            </ul>
          </nav>
          <nav aria-label={t.footer.company}>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.footer.company}
            </div>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href={localePath('/about/')} className="text-sm text-slate-600 hover:text-brand-600">
                  {t.common.about}
                </Link>
              </li>
              <li>
                <Link href="/guides/" className="text-sm text-slate-600 hover:text-brand-600">
                  {t.footer.guides}
                </Link>
              </li>
              <li>
                <Link href={localePath('/contact/')} className="text-sm text-slate-600 hover:text-brand-600">
                  {t.footer.contact}
                </Link>
              </li>
              <li>
                <Link href="/changelog/" className="text-sm text-slate-600 hover:text-brand-600">
                  {t.footer.changelog}
                </Link>
              </li>
              <li>
                <Link href={localePath('/privacy/')} className="text-sm text-slate-600 hover:text-brand-600">
                  {t.footer.privacyPolicy}
                </Link>
              </li>
              <li>
                <Link href={localePath('/terms/')} className="text-sm text-slate-600 hover:text-brand-600">
                  {t.footer.termsOfService}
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
          <p>{t.footer.freeForever}</p>
        </div>
      </div>
    </footer>
  );
}
