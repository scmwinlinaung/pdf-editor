import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { SITE } from '@/lib/site';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { AdSenseScript } from '@/components/ads/AdSenseScript';
import { ConsentBanner } from '@/components/ads/ConsentBanner';
import { GoogleAnalytics } from '@/components/analytics/GoogleAnalytics';
import { ServiceWorkerRegistration } from '@/components/pwa/ServiceWorkerRegistration';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col bg-white font-sans text-slate-900 antialiased">
        <AdSenseScript />
        <GoogleAnalytics />
        <Header />
        <div className="flex-1">{children}</div>
        <Footer />
        <ConsentBanner />
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
