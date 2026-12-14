import type { Metadata } from 'next';
import { SITE } from '@/lib/site';
import { ButtonLink } from '@/components/ui';
import { TOOLS } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'About',
  description:
    'About PDF Editor Asia — why we built free PDF tools that never upload your files, and how the site works.',
  alternates: { canonical: `${SITE.url}/about/` },
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-extrabold text-slate-900">About {SITE.name}</h1>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-600 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900">
        <p className="text-base font-medium text-slate-800">{SITE.tagline}</p>

        <p>
          Most online PDF tools work the same way: you upload your document to their server, wait
          for it to process, and hope it gets deleted afterwards. That never felt right to us —
          especially for contracts, invoices, IDs, and medical documents.
        </p>
        <p>
          {SITE.name} takes a different approach. Every tool on this site runs{' '}
          <strong>entirely inside your web browser</strong>. When you drop a PDF onto the page, it
          is opened and processed by JavaScript running on your own device. Nothing is uploaded,
          nothing is stored, and no one — including us — can see your documents. Close the tab and
          the file is gone from memory.
        </p>

        <h2>What you can do here</h2>
        <p>
          {TOOLS.length} free tools covering the whole life of a PDF: merge, split, and organize
          pages; compress large files; convert PDFs to Word, Excel, or images and back; add or
          remove passwords; sign documents; edit text and images; add watermarks and page numbers.
        </p>

        <h2>Our promises</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>Private:</strong> files never leave your device — this is an architectural fact, not a policy promise.</li>
          <li><strong>Free:</strong> every tool, unlimited use, full-quality output. Ads keep the lights on.</li>
          <li><strong>No signup:</strong> no accounts, no email, no installation.</li>
          <li><strong>Fast:</strong> processing starts instantly because there is no upload step.</li>
        </ul>

        <h2>Who it&apos;s for</h2>
        <p>
          Students combining research papers, professionals signing and protecting contracts,
          anyone shrinking scans to email limits, and everyone who simply doesn&apos;t want their
          documents on someone else&apos;s server.
        </p>

        <div className="pt-2">
          <ButtonLink href="/">Try the tools — no signup needed</ButtonLink>
        </div>
      </div>
    </main>
  );
}
