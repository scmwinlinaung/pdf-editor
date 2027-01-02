import type { Metadata } from 'next';
import { SITE } from '@/lib/site';
import { infoHreflangPaths } from '@/i18n/infoLocales';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description:
    'Terms of service for PDF Editor Asia — free, browser-based PDF tools provided as-is.',
  alternates: {
    canonical: `${SITE.url}/terms/`,
    languages: infoHreflangPaths('terms'),
  },
};

const UPDATED = 'January 2027';

export default function TermsPage() {
  return (
    <main id="main-content" className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-extrabold text-slate-900">Terms of Service</h1>
      <p className="mt-2 text-sm text-slate-400">Last updated: {UPDATED}</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-600 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_a]:text-brand-600">
        <h2>1. Acceptance</h2>
        <p>
          By using {SITE.name} ({SITE.domain}) you agree to these terms. If you do not agree,
          please do not use the site.
        </p>

        <h2>2. The service</h2>
        <p>
          {SITE.name} provides free, browser-based PDF tools. All processing happens on your own
          device; we never receive or store your documents. The service is provided free of charge
          and supported by advertising.
        </p>

        <h2>3. Acceptable use</h2>
        <p>You agree to use the tools only for documents you own or are authorized to process. You must not use the service to infringe others&apos; rights, including by removing passwords or protection from documents you do not have permission to access.</p>

        <h2>4. No warranty</h2>
        <p>
          The service is provided &quot;as is&quot; without warranties of any kind. We do not
          guarantee that tools will be uninterrupted, error-free, or suitable for any particular
          purpose. Always keep your original files and verify output documents before relying on
          them.
        </p>

        <h2>5. Limitation of liability</h2>
        <p>
          To the maximum extent permitted by law, {SITE.name} and its operator are not liable for
          any damages, data loss, or consequential harm arising from use of the service.
        </p>

        <h2>6. Electronic signatures</h2>
        <p>
          Electronic signatures created with the Sign PDF tool may have legal effect in many
          jurisdictions, but requirements vary by country and document type. You are responsible
          for confirming that a signature created here is valid for your intended use.
        </p>

        <h2>7. Advertising</h2>
        <p>
          The site displays advertising (currently via Google AdSense). Ad content is provided by
          third parties; we do not endorse and are not responsible for advertised products or
          sites.
        </p>

        <h2>8. Guides &amp; educational content</h2>
        <p>
          Technical guides and documentation published in our <a href="/guides/">PDF Guides</a>{' '}
          section are provided for general informational and educational purposes. Always keep
          backup copies of important documents and verify compatibility with the recipient&apos;s
          system before submitting official filings.
        </p>

        <h2>9. Changes</h2>
        <p>
          We may modify these terms or the service at any time. Continued use after changes
          constitutes acceptance. Contact: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
        </p>
      </div>
    </main>
  );
}
