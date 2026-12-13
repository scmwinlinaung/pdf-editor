import type { Metadata } from 'next';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Privacy policy for PDF Editor Asia — how we handle (and do not handle) your files, cookies, and Google AdSense advertising data.',
  alternates: { canonical: `${SITE.url}/privacy/` },
};

const UPDATED = 'December 2026';

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-extrabold text-slate-900">Privacy Policy</h1>
      <p className="mt-2 text-sm text-slate-400">Last updated: {UPDATED}</p>

      <div className="prose-sm mt-8 space-y-6 text-sm leading-relaxed text-slate-600 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_a]:text-brand-600">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          The short version: your documents are processed entirely inside your browser and are
          never uploaded, stored, or seen by us. There is no account system and we do not collect
          your documents.
        </div>

        <h2>1. Who we are</h2>
        <p>
          {SITE.name} ({SITE.domain}) is a free online PDF toolkit operated as a static website.
          Contact: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
        </p>

        <h2>2. Your files</h2>
        <p>
          All document processing — merging, splitting, compressing, converting, signing, editing,
          watermarking, encryption, and decryption — happens locally in your web browser using
          client-side JavaScript. Your files are:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Never uploaded to any server;</li>
          <li>Never stored on our infrastructure (we have no document storage);</li>
          <li>Never shared with third parties;</li>
          <li>Kept only in your browser&apos;s memory and deleted when you close or refresh the page.</li>
        </ul>

        <h2>3. Information we collect</h2>
        <p>
          We do not require accounts and do not collect names, email addresses, or documents. Our
          web host may keep standard, short-lived server logs (IP address, user agent, requested
          URL) for security and abuse prevention, as any website does. We also receive anonymous,
          aggregate usage statistics via Google Analytics, as described below.
        </p>

        <h2>4. Cookies, advertising, and analytics</h2>
        <p>
          This site is free and supported by advertising served through Google AdSense. Third-party
          vendors, including Google, use cookies to serve ads based on your prior visits to this
          and other websites.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Google&apos;s use of advertising cookies enables it and its partners to serve ads to
            you based on your visit to our site and/or other sites on the Internet.
          </li>
          <li>
            You may opt out of personalized advertising by visiting{' '}
            <a href="https://www.google.com/settings/ads" rel="noopener noreferrer" target="_blank">
              Google Ads Settings
            </a>
            , or opt out of third-party vendor cookies for personalized advertising at{' '}
            <a href="https://optout.aboutads.info/" rel="noopener noreferrer" target="_blank">
              aboutads.info
            </a>
            .
          </li>
          <li>
            Where required by law (including the EU/EEA and UK), advertising cookies are only set
            after you make a choice in our consent banner, in line with Google Consent Mode. If
            you decline, ads remain non-personalized.
          </li>
        </ul>
        <p>
          We also use Google Analytics to understand how the site is used in aggregate (which tool
          pages are visited, approximate region and device type). Until you allow analytics in the
          consent banner, Google Analytics runs in cookieless mode: no analytics cookies are set
          and measurement is modelled from cookieless pings. If you allow analytics, Google sets
          analytics cookies to distinguish visits. You can opt out of Google Analytics entirely
          with{' '}
          <a
            href="https://tools.google.com/dlpage/gaoptout"
            rel="noopener noreferrer"
            target="_blank"
          >
            Google&apos;s opt-out browser add-on
          </a>
          , or simply decline analytics in the banner.
        </p>

        <h2>5. Your consent choices</h2>
        <p>
          Your consent decision is stored locally in your browser (localStorage) — not in a cookie
          and not on our servers. You can change it at any time by clearing your browser storage
          for this site; the banner will reappear.
        </p>
        <p>
          When you edit or sign a document, a draft copy of your session (the file and your
          changes) is cached in your browser (IndexedDB) so an accidental refresh doesn&apos;t lose
          your work. It stays on your device only and is removed after you download the result or
          clear this site&apos;s data.
        </p>

        <h2>6. Your rights (GDPR / CCPA)</h2>
        <p>
          Because we do not collect personal data beyond the advertising and analytics data
          described above, there is generally nothing for us to access, correct, export, or
          delete. For questions about Google&apos;s processing of advertising or analytics data,
          use the Google opt-out links above or consult Google&apos;s privacy policy. You may
          contact us at <a href={`mailto:${SITE.email}`}>{SITE.email}</a> with any privacy request.
        </p>

        <h2>7. Children&apos;s privacy</h2>
        <p>
          This site is not directed at children under 13 and we do not knowingly collect personal
          information from children.
        </p>

        <h2>8. Changes to this policy</h2>
        <p>
          We may update this policy as the service evolves. The &quot;Last updated&quot; date above
          reflects the current version.
        </p>
      </div>
    </main>
  );
}
