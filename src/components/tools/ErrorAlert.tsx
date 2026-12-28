'use client';

import Link from 'next/link';
import { AlertTriangle, LockOpen } from 'lucide-react';
import { getTool } from '@/lib/tools';
import { Button, ButtonLink } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';

interface ErrorAlertProps {
  error: string;
  suggestSlug: string | null;
  onRetry: () => void;
}

export function ErrorAlert({ error, suggestSlug, onRetry }: ErrorAlertProps) {
  const { t } = useLocale();
  const suggested = suggestSlug ? getTool(suggestSlug) : undefined;
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-5" role="alert">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-red-800">{error}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="md" variant="secondary" onClick={onRetry}>
              {t.common.tryAgain}
            </Button>
            {suggested && (
              <ButtonLink href={`/${suggested.slug}/`} size="md" variant="primary">
                <LockOpen className="h-4 w-4" aria-hidden="true" />
                {suggested.name}
              </ButtonLink>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
