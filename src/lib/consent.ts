// Consent storage + Consent Mode v2 updates. localStorage only — no server,
// no cookies of our own. Version-stamped so a future policy change re-asks.

export interface ConsentChoice {
  personalizedAds: boolean;
  analytics: boolean;
  ts: number;
  version: number;
}

const KEY = 'pdfeditor-consent';
// v2: added the separate `analytics` purpose for Google Analytics.
const VERSION = 2;
const MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000; // 180 days

function gtag(...args: unknown[]) {
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push(args);
}

export function getConsent(): ConsentChoice | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConsentChoice;
    if (parsed.version !== VERSION || Date.now() - parsed.ts > MAX_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveConsent(personalizedAds: boolean, analytics: boolean): ConsentChoice {
  const choice: ConsentChoice = { personalizedAds, analytics, ts: Date.now(), version: VERSION };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(choice));
  } catch {
    // storage blocked — banner will simply reappear next visit
  }
  gtag('consent', 'update', {
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: personalizedAds ? 'granted' : 'denied',
    analytics_storage: analytics ? 'granted' : 'denied',
  });
  return choice;
}
