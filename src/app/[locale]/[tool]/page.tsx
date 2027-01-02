import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TOOLS } from '@/lib/tools';
import { localizedToolMetadata } from '@/lib/seo';
import {
  getLocalizedTool,
  isNonEnLocale,
  NON_EN_LOCALES,
  type NonEnLocale,
} from '@/i18n/tools';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { AdSlot } from '@/components/ads/AdSlot';
import { ToolClientRenderer, type SupportedToolSlug } from './ToolClientRenderer';

export const dynamicParams = false;

export function generateStaticParams(): { locale: NonEnLocale; tool: SupportedToolSlug }[] {
  const params: { locale: NonEnLocale; tool: SupportedToolSlug }[] = [];
  for (const locale of NON_EN_LOCALES) {
    for (const t of TOOLS) {
      params.push({ locale, tool: t.slug as SupportedToolSlug });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; tool: string }>;
}): Promise<Metadata> {
  const { locale, tool } = await params;
  if (!isNonEnLocale(locale)) return {};
  const config = getLocalizedTool(tool, locale);
  if (!config) return {};
  return localizedToolMetadata(config);
}

export default async function LocalizedToolPage({
  params,
}: {
  params: Promise<{ locale: string; tool: string }>;
}) {
  const { locale, tool } = await params;
  if (!isNonEnLocale(locale)) notFound();
  const config = getLocalizedTool(tool, locale);
  if (!config) notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_300px]">
        <main id="main-content" className="min-w-0">
          <ToolPageShell slug={tool} locale={locale}>
            <ToolClientRenderer slug={tool as SupportedToolSlug} />
          </ToolPageShell>
        </main>
        <aside className="hidden xl:block">
          <div className="sticky top-24">
            <AdSlot slotEnvKey="SIDEBAR" format="rectangle" minHeight={250} />
          </div>
        </aside>
      </div>
    </div>
  );
}
