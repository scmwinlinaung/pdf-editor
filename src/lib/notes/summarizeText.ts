// Pure text plumbing for the notes AI summarizer — collecting page text,
// chunking for the model's input window, and shaping the reduce pass.
// No transformers import: this module stays Node-smoke-testable.

import type { NotePage } from '@winlinaung/ink-engine/core';

// distilbart-cnn-6-6 has a 1024-token input window; ~4 chars/token leaves
// headroom for the tokenizer on prose-heavy text.
export const SUMMARY_MAX_CHARS = 3500;

/** One page's text: typed items + handwriting OCR (only when rev-current). */
export function pageText(page: NotePage): string {
  let text = page.texts.map((t) => t.text).join(' ');
  if (page.ocr && page.ocr.rev === page.rev) text += (text ? ' ' : '') + page.ocr.text;
  return text.trim();
}

export interface CollectedNoteText {
  /** per-page text blobs in page order (empty pages included as '') */
  blobs: string[];
  /** labeled, joined text to send to the model ('' when there is nothing) */
  joined: string;
}

/** Collect the summarizable text of a notebook, in page order. */
export function collectNoteText(pages: NotePage[]): CollectedNoteText {
  const blobs = pages.map(pageText);
  const present = blobs
    .map((t, i) => (t ? (pages.length > 1 ? `Page ${i + 1}: ${t}` : t) : ''))
    .filter(Boolean);
  return { blobs, joined: present.join('\n\n') };
}

/** Greedy pack of `parts` into chunks no longer than maxChars. */
function packParts(parts: string[], maxChars: number, glue: string): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const part of parts) {
    const candidate = current ? `${current}${glue}${part}` : part;
    if (current && candidate.length > maxChars) {
      chunks.push(current);
      current = part;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Split text for the model's input window: short text stays whole; long text
 * breaks at paragraph boundaries, then sentence boundaries, then hard — so
 * chunks always fit maxChars.
 */
export function splitForSummary(text: string, maxChars = SUMMARY_MAX_CHARS): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const paragraphed = packParts(clean.split(/\n{2,}/), maxChars, '\n\n');
  const sentenced = paragraphed.flatMap((c) =>
    c.length <= maxChars ? [c] : packParts(c.split(/(?<=[.!?])\s+/), maxChars, ' '),
  );
  return sentenced.flatMap((c) => {
    if (c.length <= maxChars) return [c];
    const out: string[] = [];
    for (let i = 0; i < c.length; i += maxChars) out.push(c.slice(i, i + maxChars));
    return out;
  });
}

/**
 * Shape the chunk summaries for the (optional) final reduce pass: one entry
 * means the join IS the summary; multiple entries mean each still needs a
 * summarization pass before the final join.
 */
export function reduceSummaries(parts: string[], maxChars = SUMMARY_MAX_CHARS): string[] {
  const joined = parts
    .map((p) => p.trim())
    .filter(Boolean)
    .join('\n\n');
  if (!joined) return [];
  if (joined.length <= maxChars) return [joined];
  return splitForSummary(joined, maxChars);
}

/** Fraction of letters that are ASCII-Latin (0 when there are none). */
export function latinShare(text: string): number {
  const letters = text.match(/\p{L}/gu);
  if (!letters || letters.length === 0) return 0;
  const latin = text.match(/[A-Za-z]/g);
  return (latin?.length ?? 0) / letters.length;
}
