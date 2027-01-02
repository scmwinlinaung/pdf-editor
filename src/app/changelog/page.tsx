import type { Metadata } from 'next';
import { SITE } from '@/lib/site';
import { ButtonLink } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Changelog',
  description: `What's new on ${SITE.name} — recent tool launches, editor improvements, privacy features, and language support.`,
  alternates: { canonical: `${SITE.url}/changelog/` },
};

interface Release {
  date: string;
  title: string;
  highlight?: boolean;
  items: string[];
}

const RELEASES: Release[] = [
  {
    date: 'January 2027',
    title: 'Fill PDF Forms, instant Summarize fallback & localized tool pages',
    highlight: true,
    items: [
      'New Fill PDF Forms tool: fill text fields, checkboxes, radio buttons, and dropdowns right in your browser, with optional flattening before download.',
      'Summarize PDF now works in every browser — WebGPU browsers run the on-device Qwen3 AI model, while browsers without WebGPU automatically use instant local extractive summarization with zero download.',
      'Edit Text preserves original PDF fonts by default while letting you switch font family, bold, italic, size, and color whenever you want — with live WYSIWYG webfont preview.',
      'Added a Print button directly to the Edit PDF toolbar that flattens your current edits and opens your browser’s print dialog locally.',
      'Localized tool pages across 7 languages (Burmese, Spanish, German, Russian, Hindi, Chinese, and Japanese) with full hreflang SEO metadata.',
      'Keyboard and button page reordering in Organize PDF, skip-to-content navigation, and a public Changelog page.',
    ],
  },
  {
    date: 'December 2026',
    title: 'Multilingual Summarize PDF, 8 languages & Edit Text font preservation',
    items: [
      'Launched Summarize PDF powered by on-device Qwen3-0.6B via WebGPU — private, multilingual summaries with paragraph or bullet formatting.',
      'Added 7 new site languages (Burmese, Spanish, German, Russian, Hindi, Chinese, and Japanese) alongside English, with automatic script-aware typography.',
      'Edit Text now re-embeds your PDF’s own font program automatically so edited text matches the surrounding document.',
      'Added direct Export menu in the PDF Editor to download edits immediately as PDF, Word (.docx), or Excel (.xlsx).',
      'Added custom color picker for text annotations, drawings, and whiteout boxes.',
    ],
  },
  {
    date: 'December 2026',
    title: 'Post-Quantum PDF Encryption, Notes folders & Handwritten Notes upgrades',
    items: [
      'Launched Post-Quantum Encryption (.pqc) with hybrid ML-KEM KEM picker and authenticated encryption — all client-side.',
      'Added folders and drag-and-drop organization in Handwritten Notes, with matching Google Drive subfolder sync.',
      'Improved palm rejection for pen-less tablets and added PDF insert directly from the Notes toolbar.',
    ],
  },
  {
    date: 'November 2026',
    title: 'PDF to Voice, Voice to PDF & OCR PDF',
    items: [
      'Launched PDF to Speech (6 on-device Kokoro AI voices with downloadable MP3) and Speech to PDF (on-device Whisper voice dictation & audio transcription).',
      'Launched OCR PDF with fast-path text detection and self-hosted Tesseract recognition — zero CDN requests.',
      'Added in-editor Search, Sensitive-Info Redaction, Image Object editing, Rubber Stamps, and Voice Commands.',
    ],
  },
];

export default function ChangelogPage() {
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Changelog</h1>
      <p className="mt-2 text-sm text-slate-500">
        New tools, editor improvements, and privacy updates shipped to {SITE.name}.
      </p>

      <div className="mt-10 space-y-8">
        {RELEASES.map((rel) => (
          <section
            key={`${rel.date}-${rel.title}`}
            className={`rounded-2xl border p-6 ${
              rel.highlight
                ? 'border-brand-200 bg-brand-50/40 shadow-sm'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                {rel.date}
              </span>
              {rel.highlight && (
                <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                  Latest
                </span>
              )}
            </div>
            <h2 className="mt-3 text-lg font-bold text-slate-900">{rel.title}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
              {rel.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-10">
        <ButtonLink href="/">Try all tools — free &amp; private</ButtonLink>
      </div>
    </main>
  );
}
