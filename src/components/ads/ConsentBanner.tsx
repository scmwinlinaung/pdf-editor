'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Cookie } from 'lucide-react';
import { getConsent, saveConsent } from '@/lib/consent';
import { Button } from '@/components/ui';

export function ConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [manage, setManage] = useState(false);
  const [personalized, setPersonalized] = useState(true);
  const [analytics, setAnalytics] = useState(true);

  useEffect(() => {
    if (!getConsent()) setVisible(true);
  }, []);

  if (!visible) return null;

  function decide(personalizedAds: boolean, analyticsOk: boolean) {
    saveConsent(personalizedAds, analyticsOk);
    setVisible(false);
  }

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-50 p-4 sm:p-6"
    >
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Cookie className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-900">About cookies on this site</h2>
            {manage ? (
              <div className="mt-2">
                <p className="text-xs text-slate-500">
                  Your documents are always processed on your device — cookies are only used for
                  advertising and anonymous usage analytics. Choose what you allow:
                </p>
                <label className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                  <span>
                    <span className="block text-sm font-medium text-slate-800">Essential</span>
                    <span className="text-xs text-slate-400">Always on — keeps the tools working</span>
                  </span>
                  <span className="text-xs font-semibold text-slate-400">Required</span>
                </label>
                <label className="mt-2 flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 has-checked:border-brand-400 has-checked:bg-brand-50">
                  <span>
                    <span className="block text-sm font-medium text-slate-800">Usage analytics</span>
                    <span className="text-xs text-slate-400">
                      Anonymous Google Analytics visit stats that help us improve the tools
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={analytics}
                    onChange={(e) => setAnalytics(e.target.checked)}
                    className="h-4 w-4 accent-brand-600"
                  />
                </label>
                <label className="mt-2 flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 has-checked:border-brand-400 has-checked:bg-brand-50">
                  <span>
                    <span className="block text-sm font-medium text-slate-800">Personalized ads</span>
                    <span className="text-xs text-slate-400">
                      Allows Google to show more relevant advertising
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={personalized}
                    onChange={(e) => setPersonalized(e.target.checked)}
                    className="h-4 w-4 accent-brand-600"
                  />
                </label>
                <div className="mt-4 flex justify-end gap-2">
                  <Button size="md" onClick={() => decide(personalized, analytics)}>
                    Save choices
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Your files never leave your device. We use cookies for anonymous usage analytics
                  (Google Analytics) and advertising (Google AdSense); you can accept them, reject
                  them, or pick individually.{' '}
                  <Link href="/privacy/" className="font-medium text-brand-600 hover:underline">
                    Privacy Policy
                  </Link>
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="md" onClick={() => decide(true, true)}>
                    Accept all
                  </Button>
                  <Button size="md" variant="secondary" onClick={() => decide(false, false)}>
                    Reject non-essential
                  </Button>
                  <Button size="md" variant="ghost" onClick={() => setManage(true)}>
                    Manage
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
