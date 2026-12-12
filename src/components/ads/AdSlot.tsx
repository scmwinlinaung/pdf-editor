'use client';

import { useEffect } from 'react';

type SlotEnvKey = 'HEADER' | 'INCONTENT' | 'FOOTER' | 'SIDEBAR';

interface AdSlotProps {
  slotEnvKey: SlotEnvKey;
  format?: 'auto' | 'horizontal' | 'rectangle';
  /** Reserved height (px) so the layout never shifts when ads load. */
  minHeight: number;
  className?: string;
}

/**
 * Env-gated AdSense slot: renders nothing (except a debug outline) until
 * NEXT_PUBLIC_ADSENSE_CLIENT and the matching SLOT_* env vars are set.
 * Consent Mode v2 handles personalization; the slot loads regardless of the
 * banner choice (denied consent ⇒ non-personalized ads, per Google policy).
 */
export function AdSlot({ slotEnvKey, format = 'auto', minHeight, className = '' }: AdSlotProps) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  const slot = process.env[`NEXT_PUBLIC_ADSENSE_SLOT_${slotEnvKey}`];

  useEffect(() => {
    if (!client || !slot) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // ad blocker or loader not ready — ignore
    }
  }, [client, slot]);

  if (!client || !slot) {
    return process.env.NEXT_PUBLIC_AD_DEBUG === '1' ? (
      <div
        className={`flex items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs uppercase tracking-widest text-slate-300 ${className}`}
        style={{ minHeight }}
      >
        ad slot: {slotEnvKey}
      </div>
    ) : null;
  }

  return (
    <div className={className} style={{ minHeight }}>
      <p className="mb-1 text-center text-[10px] uppercase tracking-widest text-slate-300">
        Advertisement
      </p>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </div>
  );
}
