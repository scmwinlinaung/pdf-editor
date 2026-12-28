import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Myanmar } from 'next/font/google';
import { SITE } from '@/lib/site';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { AdSenseScript } from '@/components/ads/AdSenseScript';
import { ConsentBanner } from '@/components/ads/ConsentBanner';
import { GoogleAnalytics } from '@/components/analytics/GoogleAnalytics';
import { ServiceWorkerRegistration } from '@/components/pwa/ServiceWorkerRegistration';
import { LocaleProvider } from '@/i18n/LocaleProvider';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
// Burmese glyphs — self-hosted/subset by next/font (works with output:'export').
const notoMyanmar = Noto_Sans_Myanmar({ subsets: ['myanmar'], weight: ['400', '600', '700'], variable: '--font-noto-myanmar' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} — Free & Secure Online PDF Tools`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'PDF Editor',
  },
  // Site-ownership verification tags (AdSense, Search Console) — server-
  // rendered into <head> so the crawler sees them without executing JavaScript.
  other: {
    ...(process.env.NEXT_PUBLIC_ADSENSE_CLIENT
      ? { 'google-adsense-account': process.env.NEXT_PUBLIC_ADSENSE_CLIENT }
      : {}),
    ...(process.env.NEXT_PUBLIC_GSC_VERIFICATION
      ? { 'google-site-verification': process.env.NEXT_PUBLIC_GSC_VERIFICATION }
      : {}),
  },
};

export const viewport: Viewport = {
  themeColor: '#dc2626',
};

// Runs before first paint: restores <html lang> from localStorage so a
// Burmese visitor never sees an English-flash or a font swap on the
// language-critical attributes. Plain script — no framework needed.
const localePrepaintScript = `try{if(localStorage.getItem('pdfeditor-locale')==='my')document.documentElement.lang='my'}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${notoMyanmar.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: localePrepaintScript }} />
      </head>
      <body className="flex min-h-screen flex-col bg-white font-sans text-slate-900 antialiased">
        <AdSenseScript />
        <GoogleAnalytics />
        <LocaleProvider>
          <Header />
          <div className="flex-1">{children}</div>
          <Footer />
        </LocaleProvider>
        <ConsentBanner />
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
