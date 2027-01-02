import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Devanagari, Noto_Sans_JP, Noto_Sans_Myanmar, Noto_Sans_SC } from 'next/font/google';
import { SITE } from '@/lib/site';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { AdSenseScript } from '@/components/ads/AdSenseScript';
import { ConsentBanner } from '@/components/ads/ConsentBanner';
import { GoogleAnalytics } from '@/components/analytics/GoogleAnalytics';
import { ServiceWorkerRegistration } from '@/components/pwa/ServiceWorkerRegistration';
import { LocaleProvider } from '@/i18n/LocaleProvider';
import './globals.css';

const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-inter' });
// Non-Latin glyph sets — self-hosted/subset by next/font (works with
// output:'export'). es/de/ru render from Inter (latin/cyrillic subsets).
const notoMyanmar = Noto_Sans_Myanmar({ subsets: ['myanmar'], weight: ['400', '600', '700'], variable: '--font-noto-myanmar' });
// CJK fonts take no `subsets` — Google serves them via automatic
// unicode-range slices, so next/font self-hosts only the used slices.
const notoSC = Noto_Sans_SC({ weight: ['400', '600', '700'], variable: '--font-noto-sc' });
const notoJP = Noto_Sans_JP({ weight: ['400', '600', '700'], variable: '--font-noto-jp' });
const notoDevanagari = Noto_Sans_Devanagari({ subsets: ['devanagari'], weight: ['400', '600', '700'], variable: '--font-noto-devanagari' });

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
// non-English visitor never sees an English-flash or a font swap on the
// language-critical attributes. Plain script — no framework needed.
const NON_EN_LOCALES = ['my', 'es', 'de', 'ru', 'hi', 'zh', 'ja'];
const localePrepaintScript = `try{var l=localStorage.getItem('pdfeditor-locale');if(${JSON.stringify(NON_EN_LOCALES)}.indexOf(l)>=0)document.documentElement.lang=l}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${notoMyanmar.variable} ${notoSC.variable} ${notoJP.variable} ${notoDevanagari.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: localePrepaintScript }} />
      </head>
      <body className="flex min-h-screen flex-col bg-white font-sans text-slate-900 antialiased">
        <AdSenseScript />
        <GoogleAnalytics />
        <LocaleProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-brand-600"
          >
            Skip to main content
          </a>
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
