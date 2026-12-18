'use client';

// Install-as-app affordance for the notes app. iOS/iPadOS Safari has no
// programmatic install API (beforeinstallprompt is Chromium-only), so there
// the button opens a guided Share → Add to Home Screen popover; on
// Chromium browsers it fires the real install dialog. Hidden when already
// running standalone or after the user dismisses it (persisted).

import { useCallback, useEffect, useState } from 'react';
import { Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'pdfeditor-pwa-banner-dismissed';

/** iOS/iPadOS detection — includes iPads in desktop mode (Macintosh UA +
 * multi-touch), which are exactly the devices where only the manual Safari
 * flow exists. */
function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function InstallAppButton() {
  const [mounted, setMounted] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIos(isIosDevice());
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === '1');
    } catch {
      // storage unavailable — just show the banner
    }
    const mq = window.matchMedia('(display-mode: standalone)');
    const check = () => setStandalone(mq.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    check();
    mq.addEventListener('change', check);
    const onBip = (e: Event) => {
      e.preventDefault(); // suppress Chrome's mini-infobar — our button owns the prompt
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBip);
    return () => {
      mq.removeEventListener('change', check);
      window.removeEventListener('beforeinstallprompt', onBip);
    };
  }, []);

  const dismiss = useCallback(() => {
    setDismissed(true);
    setStepsOpen(false);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // storage unavailable — dismissal is session-only
    }
  }, []);

  const install = useCallback(() => {
    if (deferred) {
      void deferred.prompt().then(() => deferred.userChoice);
      setStepsOpen(false);
    } else {
      setStepsOpen((v) => !v); // iOS — show the guided steps
    }
  }, [deferred]);

  // nothing to offer: standalone (installed), dismissed, or a platform with
  // neither prompt support nor the Safari flow (e.g. Firefox desktop)
  if (!mounted || standalone || dismissed || (!deferred && !ios)) return null;

  return (
    <div className="relative mt-4 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3">
      <div className="flex items-center gap-3">
        <Smartphone className="h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm text-slate-700">
          <span className="font-semibold text-slate-900">Install the notes app</span> — full screen,
          works offline, ready for Apple Pencil.
        </p>
        <button
          type="button"
          onClick={install}
          className="shrink-0 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          {deferred ? 'Install' : 'How to install'}
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install suggestion"
          className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-brand-100 hover:text-slate-600"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {stepsOpen && (
        <div className="absolute left-0 right-0 top-full z-10 mt-2 rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-xl">
          <p className="flex items-center gap-2 font-semibold text-slate-900">
            <Share className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Add to your Home Screen
          </p>
          <ol className="mt-2 list-inside list-decimal space-y-1 text-slate-600">
            <li>
              Tap the <strong>Share</strong> button in Safari — the square with the arrow pointing
              up.
            </li>
            <li>
              Scroll down and tap <strong>Add to Home Screen</strong>.
            </li>
            <li>
              Tap <strong>Add</strong> — the app icon appears on your Home Screen and opens full
              screen.
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}
