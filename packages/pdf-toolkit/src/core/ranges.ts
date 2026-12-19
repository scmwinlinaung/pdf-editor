export interface RangeParseResult {
  /** zero-based page indices, in the order given */
  pages: number[];
  error?: string;
}

/**
 * Parse a page-range expression like "1-3,5,8-10" into zero-based indices.
 * Negative or reversed ranges are invalid; "all" selects every page.
 */
export function parsePageRanges(input: string, pageCount: number): RangeParseResult {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed || trimmed === 'all') {
    return { pages: Array.from({ length: pageCount }, (_, i) => i) };
  }
  const pages: number[] = [];
  for (const part of trimmed.split(',')) {
    const seg = part.trim();
    if (!seg) continue;
    const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(seg);
    if (!m) {
      return { pages: [], error: `"${seg}" is not a valid page or range` };
    }
    const start = parseInt(m[1], 10);
    const end = m[2] !== undefined ? parseInt(m[2], 10) : start;
    if (start < 1 || end < 1 || start > pageCount || end > pageCount) {
      return { pages: [], error: `Pages ${seg} are out of range (document has ${pageCount} pages)` };
    }
    if (end < start) {
      return { pages: [], error: `Range "${seg}" is reversed — use e.g. 3-6` };
    }
    for (let p = start; p <= end; p++) pages.push(p - 1);
  }
  if (pages.length === 0) {
    return { pages: [], error: 'Enter at least one page' };
  }
  return { pages };
}
