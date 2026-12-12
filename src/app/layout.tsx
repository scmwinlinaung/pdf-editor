import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { SITE } from '@/lib/site';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { AdSenseScript } from '@/components/ads/AdSenseScript';
import { ConsentBanner } from '@/components/ads/ConsentBanner';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} — Free Online PDF Tools`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  // Google AdSense site-ownership verification — server-rendered into <head>
  // so the crawler sees it without executing JavaScript.
  ...(process.env.NEXT_PUBLIC_ADSENSE_CLIENT
    ? { other: { 'google-adsense-account': process.env.NEXT_PUBLIC_ADSENSE_CLIENT } }
    : {}),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col bg-white font-sans text-slate-900 antialiased">
        <AdSenseScript />
        <Header />
        <div className="flex-1">{children}</div>
        <Footer />
        <ConsentBanner />
      </body>
    </html>
  );
}
