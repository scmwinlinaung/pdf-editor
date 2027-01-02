import { AdSlot } from '@/components/ads/AdSlot';

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_300px]">
        <main id="main-content" className="min-w-0">{children}</main>
        <aside className="hidden xl:block">
          <div className="sticky top-24">
            <AdSlot slotEnvKey="SIDEBAR" format="rectangle" minHeight={250} />
          </div>
        </aside>
      </div>
    </div>
  );
}
