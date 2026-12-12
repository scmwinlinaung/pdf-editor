// Browser globals used by AdSense / Consent Mode v2.

interface Window {
  dataLayer: unknown[];
  adsbygoogle?: unknown[];
}

// Consent Mode gtag shim — arguments are intentionally untyped.
type GtagFn = (...args: unknown[]) => void;
