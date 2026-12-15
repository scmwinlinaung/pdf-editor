'use client';

// Registers the service worker (production only). Renders nothing.

import { useEffect } from 'react';

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // SW is progressive enhancement — never surface failures
    });
  }, []);
  return null;
}
