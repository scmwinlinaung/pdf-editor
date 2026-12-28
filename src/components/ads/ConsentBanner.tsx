'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Cookie } from 'lucide-react';
import { getConsent, saveConsent } from '@/lib/consent';
import { useLocale } from '@/i18n/LocaleProvider';
import { Button } from '@/components/ui';

export function ConsentBanner() {
  const { t } = useLocale();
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
      aria-label={t.consent.dialogLabel}
      className="fixed inset-x-0 bottom-0 z-50 p-4 sm:p-6"
    >
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Cookie className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-900">{t.consent.title}</h2>
            {manage ? (
              <div className="mt-2">
                <p className="text-xs text-slate-500">{t.consent.manageIntro}</p>
                <label className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
                  <span>
                    <span className="block text-sm font-medium text-slate-800">{t.consent.essential}</span>
                    <span className="text-xs text-slate-400">{t.consent.essentialDesc}</span>
                  </span>
                  <span className="text-xs font-semibold text-slate-400">{t.consent.required}</span>
                </label>
                <label className="mt-2 flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 has-checked:border-brand-400 has-checked:bg-brand-50">
                  <span>
                    <span className="block text-sm font-medium text-slate-800">{t.consent.analytics}</span>
                    <span className="text-xs text-slate-400">{t.consent.analyticsDesc}</span>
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
                    <span className="block text-sm font-medium text-slate-800">{t.consent.personalizedAds}</span>
                    <span className="text-xs text-slate-400">{t.consent.personalizedAdsDesc}</span>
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
                    {t.consent.saveChoices}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {t.consent.body}{' '}
                  <Link href="/privacy/" className="font-medium text-brand-600 hover:underline">
                    {t.consent.privacyPolicy}
                  </Link>
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="md" onClick={() => decide(true, true)}>
                    {t.consent.acceptAll}
                  </Button>
                  <Button size="md" variant="secondary" onClick={() => decide(false, false)}>
                    {t.consent.rejectNonEssential}
                  </Button>
                  <Button size="md" variant="ghost" onClick={() => setManage(true)}>
                    {t.consent.manage}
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
