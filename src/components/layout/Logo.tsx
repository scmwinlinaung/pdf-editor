import Link from 'next/link';
import { SITE } from '@/lib/site';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label={`${SITE.name} — home`}>
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="8" className="fill-brand-600" />
        <path
          d="M10 7h8l5 5v13a1.5 1.5 0 0 1-1.5 1.5h-11.5A1.5 1.5 0 0 1 8.5 25V8.5A1.5 1.5 0 0 1 10 7Z"
          className="fill-white/95"
        />
        <path d="M18 7v4.2c0 .44.36.8.8.8H23L18 7Z" className="fill-brand-200" />
        <text
          x="16"
          y="22.5"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="700"
          className="fill-brand-700"
          fontFamily="var(--font-inter), system-ui, sans-serif"
        >
          PDF
        </text>
      </svg>
      {!compact && (
        <span className="text-lg font-bold tracking-tight text-slate-900">
          PDF Editor <span className="text-brand-600">Asia</span>
        </span>
      )}
    </Link>
  );
}
