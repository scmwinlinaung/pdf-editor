// Pure sensitive-content scanner for the editor's intelligent-redaction tool.
// Node-testable (scripts/smoke.mjs) — regexes + Luhn only: no server, no AI
// model, nothing leaves the device. Detection is deliberately conservative
// (review-first UI): the user sees every match as a red box before applying.

import type { MatchBox, OriginalLine } from '../voice/deleteMatch';
import type { TextSpanLike } from '../voice/deleteMatch';

export type RedactCategory =
  | 'email'
  | 'phone'
  | 'card'
  | 'account'
  | 'ip'
  | 'national-id'
  | 'dob'
  | 'name';

export interface RedactMatch {
  /** 0-based */
  pageIndex: number;
  box: MatchBox;
  /** the matched text, for the review list */
  text: string;
  category: RedactCategory;
}

export const REDACT_CATEGORIES: Array<{ id: RedactCategory; label: string; hint: string }> = [
  { id: 'email', label: 'Email addresses', hint: 'name@domain.tld' },
  { id: 'phone', label: 'Phone numbers', hint: '+95 9 123 456 789' },
  { id: 'card', label: 'Payment cards', hint: '13–19 digits, Luhn-checked' },
  { id: 'account', label: 'Account / IBAN', hint: 'IBAN-style numbers' },
  { id: 'national-id', label: 'National / ID numbers', hint: 'SSN, NRIC, long ID runs' },
  { id: 'ip', label: 'IP addresses', hint: 'four numbers with dots' },
  { id: 'dob', label: 'Dates of birth', hint: 'dates like 12/08/1990' },
  { id: 'name', label: 'Names with titles', hint: 'Mr / Ms / Dr + name' },
];

/** Stable key for a match — used by the review UI's dismissed set. */
export function redactMatchKey(m: RedactMatch): string {
  return `${m.pageIndex}:${m.box.xFrac.toFixed(5)}:${m.box.yFrac.toFixed(5)}:${m.box.wFrac.toFixed(5)}`;
}

function luhn(digits: string): boolean {
  const d = digits.replace(/\D/g, '');
  if (d.length < 13 || d.length > 19) return false;
  let sum = 0;
  let dbl = false;
  for (let i = d.length - 1; i >= 0; i -= 1) {
    let v = Number(d[i]);
    if (dbl) {
      v *= 2;
      if (v > 9) v -= 9;
    }
    sum += v;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

interface Pattern {
  category: RedactCategory;
  re: RegExp;
  validate?: (s: string) => boolean;
}

// Priority order = overlap dedup order: specific patterns claim ranges first,
// generic ones (phone, name) only get what's left.
const PATTERNS: Pattern[] = [
  { category: 'email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { category: 'national-id', re: /\b\d{3}-\d{2}-\d{4}\b/g }, // SSN
  { category: 'national-id', re: /\b\d{1,2}\/[A-Za-z]{3,6}\((?:[A-Z]|[A-Z]{2}|[A-Z]{3})\)\d{4,6}\b/g }, // Myanmar NRIC 12/ABCDEF(N)123456
  { category: 'national-id', re: /\b[A-Z]{1,3}\d{6,8}\b/g }, // generic ID run
  { category: 'card', re: /\b(?:\d[ -]?){13,19}\b/g, validate: luhn },
  { category: 'account', re: /\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g }, // IBAN-ish
  {
    category: 'ip',
    re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
    validate: (s) => s.split('.').every((o) => Number(o) <= 255),
  },
  { category: 'dob', re: /\b\d{1,2}[/\-.](?:\d{1,2}|[A-Za-z]{3})[/\-.]\d{2,4}\b/g },
  {
    category: 'phone',
    re: /(?:\+\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?){2,4}\d{2,4}/g,
    validate: (s) => {
      const n = s.replace(/\D/g, '').length;
      return n >= 7 && n <= 15;
    },
  },
  { category: 'name', re: /\b(?:Mr|Mrs|Ms|Miss|Dr|Prof)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g },
];

const MAX_MATCHES = 500;

/**
 * Map a char range in `line.text` back to a fraction box, mirroring
 * groupSpansIntoLines' join (optional gap space + raw span text).
 * Proportional estimate for partially covered spans — the committed redact
 * box stays draggable/resizable.
 */
function boxForCharRange(line: OriginalLine, start: number, end: number): MatchBox | null {
  const spans = line.spans;
  const hRef = Math.max(...spans.map((s) => s.hFrac));
  const threshold = 0.22 * hRef * 1.294;
  const parts: Array<{ span: TextSpanLike; from: number; to: number }> = [];
  let cursor = 0;
  let prev: TextSpanLike | null = null;
  for (const span of spans) {
    if (prev) {
      const gap = span.xFrac - (prev.xFrac + prev.wFrac);
      cursor += gap > threshold ? 1 : 0;
    }
    const spanStart = cursor;
    const spanEnd = cursor + span.str.length;
    if (spanEnd > start && spanStart < end) {
      parts.push({
        span,
        from: Math.max(0, (start - spanStart) / span.str.length),
        to: Math.min(1, (end - spanStart) / span.str.length),
      });
    }
    cursor = spanEnd;
    prev = span;
  }
  if (!parts.length) return null;
  const x0 = Math.min(...parts.map((p) => p.span.xFrac + p.from * p.span.wFrac));
  const x1 = Math.max(...parts.map((p) => p.span.xFrac + p.to * p.span.wFrac));
  const y0 = Math.min(...parts.map((p) => p.span.yFrac));
  const y1 = Math.max(...parts.map((p) => p.span.yFrac + p.span.hFrac));
  return { xFrac: x0, yFrac: y0, wFrac: x1 - x0, hFrac: y1 - y0 };
}

/** One visual line's worth of scanning: patterns in priority order, earlier
 * matches claim their char ranges so generic patterns can't double-flag. */
function scanLine(line: OriginalLine, categories: ReadonlySet<RedactCategory>, out: RedactMatch[]): void {
  const claimed: Array<[number, number]> = [];
  for (const p of PATTERNS) {
    if (!categories.has(p.category)) continue;
    p.re.lastIndex = 0;
    for (const m of line.text.matchAll(p.re)) {
      const text = m[0];
      if (!text || !text.trim()) continue;
      const start = m.index ?? 0;
      const end = start + text.length;
      if (claimed.some(([a, b]) => start < b && end > a)) continue;
      if (p.validate && !p.validate(text)) continue;
      claimed.push([start, end]);
      const box = boxForCharRange(line, start, end);
      if (!box) continue;
      out.push({ pageIndex: line.pageIndex, box, text, category: p.category });
      if (out.length >= MAX_MATCHES) return;
    }
  }
}

/**
 * Scan grouped original-text lines for sensitive content. Pure — the editor
 * feeds it lines from getCachedSpans/groupSpansIntoLines. Results are ranked
 * page-first in input order; the review UI decides what becomes a redaction.
 */
export function scanForSensitive(
  lines: OriginalLine[],
  categories: readonly RedactCategory[],
): RedactMatch[] {
  const set = new Set(categories);
  const out: RedactMatch[] = [];
  for (const line of lines) {
    scanLine(line, set, out);
    if (out.length >= MAX_MATCHES) break;
  }
  return out;
}
