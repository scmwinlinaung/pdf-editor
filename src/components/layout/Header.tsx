import Link from 'next/link';
import { Logo } from './Logo';
import { ToolsMenu } from './ToolsMenu';
import { NotebookPen, ShieldCheck } from 'lucide-react';

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo />
        <div className="hidden items-center gap-1 md:flex">
          <ToolsMenu />
          {/* Notes is a standalone feature — deliberately outside ToolsMenu */}
          <Link
            href="/notes/"
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <NotebookPen className="h-4 w-4" aria-hidden="true" />
            Notes
          </Link>
          <Link
            href="/about/"
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            About
          </Link>
          <span className="ml-2 hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 lg:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            100% private — files stay on your device
          </span>
        </div>
        <div className="flex items-center gap-1 md:hidden">
          <Link
            href="/notes/"
            className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-slate-600"
          >
            <NotebookPen className="h-4 w-4" aria-hidden="true" />
            Notes
          </Link>
          <ToolsMenu />
        </div>
      </div>
    </header>
  );
}
