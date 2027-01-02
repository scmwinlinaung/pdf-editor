import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE } from '@/lib/site';
import { ButtonLink } from '@/components/ui';
import { TOOLS } from '@/lib/tools';
import { JsonLd } from '@/components/seo/JsonLd';
import { infoHreflangPaths } from '@/i18n/infoLocales';

export const metadata: Metadata = {
  title: 'About',
  description:
    'About PDF Editor Asia — our zero-upload browser architecture, open-source PDF and post-quantum packages, editorial guides, and commitment to free private tools.',
  alternates: {
    canonical: `${SITE.url}/about/`,
    languages: infoHreflangPaths('about'),
  },
};

export default function AboutPage() {
  const aboutLd = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: `About ${SITE.name}`,
    url: `${SITE.url}/about/`,
    description:
      'How PDF Editor Asia builds client-side PDF tools, open-source packages, and practical PDF guides without uploading user documents.',
  };

  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-12">
      <JsonLd data={aboutLd} />
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">About {SITE.name}</h1>

      <div className="mt-8 space-y-6 text-sm leading-7 text-slate-600 [&_h2]:mt-9 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-slate-900 [&_a]:text-brand-600 [&_a:hover]:underline">
        <p className="text-base font-medium text-slate-800">{SITE.tagline}</p>

        <p>
          Most online PDF websites follow the same cloud model: you upload your document to a
          remote server, wait in a processing queue, and trust a retention banner promising your
          file will be deleted later. For everyday contracts, invoices, tax returns, national IDs,
          medical records, and internal reports, uploading unencrypted documents to someone
          else&apos;s server creates unnecessary exposure.
        </p>
        <p>
          {SITE.name} is engineered around a strict{' '}
          <strong>client-side, zero-upload architecture</strong>. Every tool on this site runs{' '}
          <strong>entirely inside your web browser</strong> using modern JavaScript, WebAssembly,
          WebCrypto, Web Workers, and WebGPU. When you open a PDF here, the bytes stay in your
          device&apos;s memory — nothing is transmitted to a backend server, nothing is stored in a
          cloud bucket, and no account profile tracks what documents you handle. You can verify
          this yourself using browser DevTools or by running core tools completely offline once the
          page has loaded.
        </p>

        <h2>What you can do here ({TOOLS.length} specialized PDF tools + Notes)</h2>
        <p>
          {SITE.name} covers the full document lifecycle without paywalls, daily quotas, or
          watermarks:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Organize &amp; optimize:</strong>{' '}
            <Link href="/merge-pdf/">Merge PDF</Link>, <Link href="/split-pdf/">Split PDF</Link>,{' '}
            <Link href="/organize-pdf/">Organize PDF</Link> (drag-and-drop plus keyboard
            reordering), and <Link href="/compress-pdf/">Compress PDF</Link>.
          </li>
          <li>
            <strong>Edit, sign &amp; fill forms:</strong>{' '}
            <Link href="/edit-pdf/">Edit PDF</Link> (in-place text editing that preserves embedded
            PDF fonts by default, images, stamps, redaction, and direct local printing),{' '}
            <Link href="/fill-pdf-forms/">Fill PDF Forms</Link> (native AcroForm fields with
            optional flattening), <Link href="/sign-pdf/">Sign PDF</Link>,{' '}
            <Link href="/watermark-pdf/">Watermark PDF</Link>, and{' '}
            <Link href="/page-numbers/">Page Numbers</Link>.
          </li>
          <li>
            <strong>Convert &amp; OCR:</strong>{' '}
            <Link href="/pdf-to-word/">PDF to Word</Link>,{' '}
            <Link href="/pdf-to-excel/">PDF to Excel</Link>,{' '}
            <Link href="/pdf-to-jpg/">PDF to JPG</Link>,{' '}
            <Link href="/jpg-to-pdf/">JPG to PDF</Link>, and{' '}
            <Link href="/ocr-pdf/">OCR PDF</Link> with self-hosted multilingual text recognition.
          </li>
          <li>
            <strong>On-device AI voice &amp; summarization:</strong>{' '}
            <Link href="/pdf-to-speech/">PDF to Speech</Link> (6 local Kokoro AI voices to MP3),{' '}
            <Link href="/speech-to-pdf/">Speech to PDF</Link> (local Whisper transcription), and{' '}
            <Link href="/summarize-pdf/">Summarize PDF</Link> (local WebGPU Qwen3 AI with instant
            extractive fallback when WebGPU is unavailable).
          </li>
          <li>
            <strong>Standard &amp; post-quantum security:</strong>{' '}
            <Link href="/protect-pdf/">Protect PDF</Link> (AES-256),{' '}
            <Link href="/unlock-pdf/">Unlock PDF</Link>, and{' '}
            <Link href="/post-quantum-encryption/">Post-Quantum Encryption</Link> (.pqc using
            ML-KEM-768, ML-KEM-1024, and hybrid X-Wing).
          </li>
          <li>
            <strong>Handwritten Notes:</strong> a dedicated <Link href="/notes/">Notes app</Link>{' '}
            with stylus palm rejection, folders, PDF import, and optional opt-in sync to your own
            Google Drive.
          </li>
        </ul>

        <h2>Open-source engines &amp; technical transparency</h2>
        <p>
          The core processing engines powering {SITE.name} are built and maintained as public
          open-source libraries so developers and security reviewers can inspect the code directly:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>@winlinaung/pdf-toolkit</strong> (npm) and <strong>pdf_toolkit</strong> (pub.dev)
            — lossless PDF manipulation, AcroForm inspection/filling/flattening, original-font
            re-embedding, DOCX/XLSX export, OCR pipelines, and local encryption.
          </li>
          <li>
            <strong>@winlinaung/post-quantum</strong> &amp;{' '}
            <strong>post_quantum_cryptography</strong> — pure TypeScript &amp; Dart NIST ML-KEM and
            hybrid X-Wing key encapsulation powering our <code>.pqc</code> envelope format.
          </li>
          <li>
            <strong>@winlinaung/ink-engine</strong> &amp; <strong>ink_engine</strong> — low-latency
            stylus ink rendering, palm rejection, and notebook storage powering Handwritten Notes.
          </li>
        </ul>

        <h2>Editorial standards &amp; ongoing maintenance</h2>
        <p>
          Alongside our tools, we publish original, practical documentation in our{' '}
          <Link href="/guides/">PDF Guides</Link> knowledge base and track every product release
          publicly in our <Link href="/changelog/">Changelog</Link>. Every guide is written directly
          from real PDF specification edge cases (font subsetting, AcroForm appearance streams,
          AES-256 vs. ML-KEM threat models, and OCR-vs-compression ordering) and tested against our
          live browser tools before publication.
        </p>

        <h2>How the site stays free</h2>
        <p>
          Because all files are static assets hosted without expensive cloud processing servers,
          our operating costs stay lean. Non-intrusive advertising keeps all {TOOLS.length} tools
          and guides free forever without locking essential features behind subscriptions. Read our{' '}
          <Link href="/privacy/">Privacy Policy</Link> for full details on advertising consent and
          analytics controls, or <Link href="/contact/">contact us</Link> with bug reports and
          feature suggestions.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <ButtonLink href="/">Explore all {TOOLS.length} tools</ButtonLink>
          <ButtonLink href="/guides/" variant="secondary">
            Read PDF guides
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
