// Custom analytics events. Everything funnels through the GTM dataLayer so
// GA4 picks the events up automatically; every call is consent-gated —
// if the user declined Usage analytics, nothing is pushed at all.

import { getConsent } from '@/lib/consent';

export interface ToolRunFields {
  /** Tool slug from the registry, e.g. 'merge-pdf'. */
  tool: string;
  status: 'success' | 'error' | 'cancel';
  /** Total staged input size in bytes. */
  inputBytes: number;
  /** Total output size in bytes (success only). */
  outputBytes?: number;
  /** Wall-clock run time. */
  durationMs: number;
  /** Registry slug of the suggested tool on error, e.g. 'unlock-pdf'. */
  errorSlug?: string;
}

function pushEvent(event: string, params: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  if (getConsent()?.analytics !== true) return;
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({ event, ...params });
}

export function trackToolRun(fields: ToolRunFields) {
  pushEvent('tool_run', {
    tool_slug: fields.tool,
    tool_status: fields.status,
    input_bytes: fields.inputBytes,
    output_bytes: fields.outputBytes ?? 0,
    duration_ms: Math.round(fields.durationMs),
    error_suggest: fields.errorSlug ?? '',
  });
}
