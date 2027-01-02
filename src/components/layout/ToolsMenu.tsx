'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Menu, ShieldCheck, X } from 'lucide-react';
import { TOOLS, toolsByCategory } from '@/lib/tools';
import { ToolIcon } from './ToolIcon';
import { Logo } from './Logo';
import { LanguageToggle } from './LanguageToggle';
import { useLocale } from '@/i18n/LocaleProvider';

const categories = toolsByCategory();

function ToolsDropdown() {
  const { t, toolText, localePath } = useLocale();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="true"
        className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
      >
        {t.menu.allTools}
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute left-1/2 top-full z-50 mt-2 max-h-[calc(100vh-8rem)] w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
          <div className="grid grid-cols-2 gap-x-6">
            {categories.map(({ category, tools }) => (
              <div key={category} className="py-2">
                <div className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-slate-400">
                  {t.categories[category] as string}
                </div>
                {tools.map((tool) => {
                  const loc = toolText(tool.slug, tool);
                  return (
                    <Link
                      key={tool.slug}
                      href={localePath(`/${tool.slug}/`)}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-brand-50"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                        <ToolIcon icon={tool.icon} className="h-4.5 w-4.5" />
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-slate-800">{loc.name}</span>
                        <span className="block text-xs text-slate-500">{loc.tagline}</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, toolText, localePath } = useLocale();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!open || !mounted) return null;
  // portal to <body>: the sticky header's backdrop-blur makes it the
  // containing block for fixed descendants, which clamps this drawer to the
  // 64px header bar instead of the viewport (iPhone/Blink)
  return createPortal(
    <div className="fixed inset-0 z-50 md:hidden">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} aria-hidden="true" />
      <nav className="absolute inset-y-0 right-0 flex w-80 max-w-[85vw] flex-col overflow-y-auto bg-white p-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <Logo />
          <button
            type="button"
            onClick={onClose}
            aria-label={t.menu.closeMenu}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {categories.map(({ category, tools }) => (
          <div key={category} className="mt-4">
            <div className="px-1 pb-1 text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.categories[category] as string}
            </div>
            {tools.map((tool) => {
              const loc = toolText(tool.slug, tool);
              return (
                <Link
                  key={tool.slug}
                  href={localePath(`/${tool.slug}/`)}
                  onClick={onClose}
                  className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-brand-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                    <ToolIcon icon={tool.icon} className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-semibold text-slate-800">{loc.name}</span>
                </Link>
              );
            })}
          </div>
        ))}
        <div className="mt-6 space-y-1 border-t border-slate-200 pt-4">
          <LanguageToggle />
          <Link href={localePath('/about/')} onClick={onClose} className="block rounded-lg px-2 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
            {t.menu.about}
          </Link>
          <Link href={localePath('/privacy/')} onClick={onClose} className="block rounded-lg px-2 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
            {t.menu.privacy}
          </Link>
          <p className="flex items-center gap-1.5 px-2 pt-2 text-xs text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {t.menu.filesNeverLeave}
          </p>
        </div>
      </nav>
    </div>,
    document.body,
  );
}

export function ToolsMenu() {
  const { t } = useLocale();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  // close dropdown when navigating
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <>
      <div className="md:block">
        <span className="hidden md:block">
          <ToolsDropdown />
        </span>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label={t.menu.openMenu}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
        >
          <Menu className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
      <MobileDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </>
  );
}

export { TOOLS };
