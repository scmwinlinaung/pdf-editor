import Script from 'next/script';

// Google Analytics 4 — env-gated: renders nothing until NEXT_PUBLIC_GA_ID is
// set. The Consent Mode v2 defaults in AdSenseScript deny analytics_storage,
// so Google only receives cookieless pings until the visitor opts in through
// the consent banner (consent.ts flips analytics_storage on grant).
export function GoogleAnalytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  if (!gaId) return null;
  return (
    <>
      <Script
        strategy="afterInteractive"
        async
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${gaId}');`}
      </Script>
    </>
  );
}
