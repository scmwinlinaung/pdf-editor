import Link from 'next/link';
import type { ToolConfig } from '@/lib/tools';
import { ToolIcon } from '@/components/layout/ToolIcon';

export function ToolCard({ tool }: { tool: ToolConfig }) {
  return (
    <Link
      href={`/${tool.slug}/`}
      className="group flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
        <ToolIcon icon={tool.icon} className="h-5.5 w-5.5" />
      </span>
      <span className="text-sm font-bold text-slate-900">{tool.name}</span>
      <span className="text-xs leading-relaxed text-slate-500">{tool.tagline}</span>
    </Link>
  );
}
