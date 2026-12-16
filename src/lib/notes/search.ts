// Pure search over note pages: normalize → token match → scored hits with
// snippets. Searches BOTH typed text items and handwriting OCR text.

import type { NotePage } from '@winlinaung/ink-engine/core';

export function normalizeForSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip diacritics
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SearchHit {
  pageId: string;
  pageIndex: number;
  snippet: string;
  score: number;
}

/** Substring + token-prefix score against one text blob. 0 = no match. */
export function scoreText(normalizedText: string, normalizedQuery: string): number {
  if (!normalizedQuery || !normalizedText) return 0;
  if (normalizedText.includes(normalizedQuery)) return 100 - Math.min(50, normalizedText.length - normalizedQuery.length);
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  const words = normalizedText.split(' ');
  let hits = 0;
  for (const token of tokens) {
    if (words.some((w) => w.startsWith(token))) hits++;
  }
  if (hits === 0) return 0;
  return Math.round((hits / tokens.length) * 60); // partial match, ranked below exact
}

function snippetFor(text: string, query: string, words = 10): string {
  const norm = normalizeForSearch(text);
  const idx = norm.indexOf(normalizeForSearch(query).split(' ')[0] ?? '');
  const start = Math.max(0, idx - 20);
  const parts = norm.slice(start, start + words * 8).split(' ');
  const snippet = parts.slice(0, words).join(' ');
  return start > 0 ? `…${snippet}` : snippet;
}

/** Search one page: typed texts + handwriting OCR cache (when rev-current). */
export function searchPage(page: NotePage, query: string): SearchHit | null {
  const nq = normalizeForSearch(query);
  if (!nq) return null;
  let blob = page.texts.map((t) => t.text).join(' ');
  if (page.ocr && page.ocr.rev === page.rev) blob += ` ${page.ocr.text}`;
  const score = scoreText(normalizeForSearch(blob), nq);
  if (score === 0) return null;
  return { pageId: page.id, pageIndex: page.order, snippet: snippetFor(blob, query), score };
}

/** Search pages → ranked hits. */
export function searchPages(pages: NotePage[], query: string): SearchHit[] {
  return pages
    .map((p) => searchPage(p, query))
    .filter((h): h is SearchHit => h !== null)
    .sort((a, b) => b.score - a.score || a.pageIndex - b.pageIndex);
}
