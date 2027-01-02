import type { Metadata } from 'next';
import { SITE } from '@/lib/site';
import { infoHreflangPaths } from '@/i18n/infoLocales';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Privacy policy for PDF Editor Asia — how we handle (and do not handle) your files, the optional Google Drive notes backup, cookies, and Google AdSense advertising data.',
  alternates: {
    canonical: `${SITE.url}/privacy/`,
    languages: infoHreflangPaths('privacy'),
  },
};

const UPDATED = 'January 2027';

export default function PrivacyPage() {
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-extrabold text-slate-900">Privacy Policy</h1>
      <p className="mt-2 text-sm text-slate-400">Last updated: {UPDATED}</p>

      <div className="prose-sm mt-8 space-y-6 text-sm leading-relaxed text-slate-600 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_a]:text-brand-600">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          The short version: your documents are processed entirely inside your browser and are
          never uploaded, stored, or seen by us. There is no account system and we do not collect
          your documents. The one exception is the optional Google Drive backup for notes, which
          only runs if you explicitly connect it and saves to your own Drive — see section 6.
        </div>

        <h2>1. Who we are</h2>
        <p>
          {SITE.name} ({SITE.domain}) is a free online PDF toolkit operated as a static website.
          Contact: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
        </p>

        <h2>2. Your files</h2>
        <p>
          All document processing — merging, splitting, organizing, compressing, converting, OCR,
          form filling, signing, editing, printing, AI voice/summarization, watermarking,
          encryption, and decryption — happens locally in your web browser using client-side
          JavaScript, WebAssembly, WebCrypto, and WebGPU. When you use on-device AI tools (PDF to
          Speech, Speech to PDF, or Summarize PDF with WebGPU), model weights are downloaded once
          from our static host and cached locally by your browser; your document text is never sent
          to an AI API. Your files are:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Never uploaded to any server (the optional Drive backup in section 6 saves to your own Google Drive, not to us);</li>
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

        <h2>6. Google Drive backup (optional, notes app only)</h2>
        <p>
          The notes feature includes an optional backup to Google Drive. It is completely opt-in:
          nothing touches your Google account unless you press &quot;Connect Google Drive&quot;.
          When you do:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            You sign in directly with Google (OAuth). We never see your Google password, and the
            app requests no profile information — we don&apos;t learn your email address or name.
          </li>
          <li>
            The app requests only the <code>drive.file</code> scope: the narrowest Drive
            permission, which gives access exclusively to files the app itself created. It cannot
            see, read, or modify any other file in your Drive.
          </li>
          <li>
            Backups of your notebooks are saved to a <code>pdfeditor-notes</code> folder in{' '}
            <strong>your own Google Drive</strong> — not on our infrastructure (we have no
            servers). They stay yours: accessible on any device you sign into, and deletable by
            you at any time.
          </li>
          <li>
            The Drive access token is held in your browser&apos;s memory for the session only. It
            is never stored, never sent to us (this feature is fully client-side), and is cleared
            when you disconnect or close the tab.
          </li>
        </ul>
        <p>
          To remove backups entirely, disconnect in the app and delete the{' '}
          <code>pdfeditor-notes</code> folder in your Google Drive. Google&apos;s own handling of
          your Drive data is described in{' '}
          <a
            href="https://policies.google.com/privacy"
            rel="noopener noreferrer"
            target="_blank"
          >
            Google&apos;s privacy policy
          </a>
          .
        </p>

        <h2>7. Your rights (GDPR / CCPA)</h2>
        <p>
          Because we do not collect personal data beyond the advertising and analytics data
          described above, there is generally nothing for us to access, correct, export, or
          delete. For questions about Google&apos;s processing of advertising or analytics data,
          use the Google opt-out links above or consult Google&apos;s privacy policy. You may
          contact us at <a href={`mailto:${SITE.email}`}>{SITE.email}</a> with any privacy request.
        </p>

        <h2>8. Children&apos;s privacy</h2>
        <p>
          This site is not directed at children under 13 and we do not knowingly collect personal
          information from children.
        </p>

        <h2>9. Changes to this policy</h2>
        <p>
          We may update this policy as the service evolves. The &quot;Last updated&quot; date above
          reflects the current version.
        </p>
      </div>
    </main>
  );
}
