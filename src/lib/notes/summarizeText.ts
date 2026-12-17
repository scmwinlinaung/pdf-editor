// Pure text plumbing for the notes AI summarizer — collecting page text,
// chunking for the model's input window, and shaping the reduce pass.
// No transformers import: this module stays Node-smoke-testable.

import type { NotePage } from '@winlinaung/ink-engine/core';

// distilbart-cnn-6-6 has a 1024-token input window; ~4 chars/token leaves
// headroom for the tokenizer on prose-heavy text.
export const SUMMARY_MAX_CHARS = 3500;

// The model was fine-tuned on long news articles — below this length its
// output degrades into paraphrase noise (measured: garbled at ~400-700
// chars, clean at ~1800). Shorter notes take the extractive path instead,
// where the model has no advantage anyway.
export const SUMMARY_AI_MIN_CHARS = 1000;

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
  /** same content without 'Page N:' labels — for the language check, so UI
   * labels can never tip a Burmese note across the Latin threshold */
  unlabeled: string;
}

/** Collect the summarizable text of a notebook, in page order. */
export function collectNoteText(pages: NotePage[]): CollectedNoteText {
  const blobs = pages.map(pageText);
  const present = blobs
    .map((t, i) => (t ? (pages.length > 1 ? `Page ${i + 1}: ${t}` : t) : ''))
    .filter(Boolean);
  return {
    blobs,
    joined: present.join('\n\n'),
    unlabeled: blobs.filter((b) => b.trim()).join('\n\n'),
  };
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

/** Jaccard similarity of two string sets. */
function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const g of a) if (b.has(g)) inter++;
  return inter / (a.size + b.size - inter);
}

/**
 * Clean up a model summary: collapse whitespace runs, cut a trailing
 * incomplete sentence, drop short unpunctuated tail fragments, and remove
 * sentences that closely repeat an earlier one (the model's known
 * tail-repeat artifact on note-length input). Char-trigram comparison —
 * works the same for Burmese, which has no word spaces.
 */
export function tidySummary(text: string): string {
  const trimmed = text.trim().replace(/[ \t]+/g, ' ');
  if (!trimmed) return '';
  let body = trimmed;
  if (!/[.!?…]["']?$/.test(trimmed) && !trimmed.endsWith('။')) {
    const lastEnd = Math.max(
      trimmed.lastIndexOf('. '),
      trimmed.lastIndexOf('! '),
      trimmed.lastIndexOf('? '),
      trimmed.lastIndexOf('။ '),
    );
    if (lastEnd > 0) body = trimmed.slice(0, lastEnd + 1);
  }
  const sentences = body.match(/[^.!?…]+[.!?…]+["']?/g) ?? [body];
  const kept: string[] = [];
  const trigramSets: Set<string>[] = [];
  for (const s of sentences) {
    const set = new Set(charTrigrams(s));
    // 0.68 sits between template-twin sentences (~0.6) and the artifact's
    // same-sentence paraphrases (~0.74) — see the smoke fixtures
    if (trigramSets.some((prev) => jaccard(prev, set) > 0.68)) continue;
    kept.push(s.trim());
    trigramSets.push(set);
  }
  while (kept.length > 1) {
    const last = kept.at(-1)!;
    if (!/[.!?…]["']?$/.test(last) && !last.endsWith('။') && last.length < 30) {
      kept.pop();
    } else {
      break;
    }
  }
  return kept.join(' ');
}

/** Human size for download progress: '128 MB', '3.2 MB', '512 KB'. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return mb >= 100 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
}

/** Human ETA for download progress: '~45 s left', '~3 min left', '' when done. */
export function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 5) return '';
  if (seconds < 60) return `~${Math.round(seconds)} s left`;
  return `~${Math.ceil(seconds / 60)} min left`;
}

/**
 * Language-independent extractive summary — the fallback for non-Latin notes,
 * which the English-trained abstractive model can't read. Splits sentences on
 * Burmese (။ ၊) and Latin terminators, scores each by character-trigram
 * frequency against the whole document (spaces don't exist in Burmese, so
 * word-based scoring is useless), and keeps the top sentences in order.
 */
export function extractiveSummary(text: string, maxSentences = 5): string {
  // drop exact repeats first — a typed sentence and its own OCR re-read must
  // not both surface, even when the whole note fits in one short pass
  const seenBefore = new Set<string>();
  const sentences = splitSentences(text).filter((s) => {
    const key = s.toLowerCase();
    if (seenBefore.has(key)) return false;
    seenBefore.add(key);
    return true;
  });
  if (sentences.length <= maxSentences) return sentences.join('\n\n');
  const grams = new Map<string, number>();
  for (const s of sentences) {
    for (const g of charTrigrams(s)) grams.set(g, (grams.get(g) ?? 0) + 1);
  }
  const seen = new Set<string>();
  const scored: { sentence: string; index: number; freq: number }[] = [];
  sentences.forEach((sentence, index) => {
    const key = sentence.toLowerCase();
    if (seen.has(key) || sentence.length < 8) return;
    seen.add(key);
    const gs = charTrigrams(sentence);
    const freq = gs.length ? gs.reduce((acc, g) => acc + (grams.get(g) ?? 0), 0) / gs.length : 0;
    scored.push({ sentence, index, freq });
  });
  return scored
    .sort((a, b) => b.freq - a.freq)
    .slice(0, maxSentences)
    .sort((a, b) => a.index - b.index)
    .map((x) => x.sentence)
    .join('\n\n');
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[။.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function charTrigrams(s: string): string[] {
  const norm = s.toLowerCase().replace(/\s+/g, ' ');
  const out: string[] = [];
  for (let i = 0; i + 3 <= norm.length; i++) out.push(norm.slice(i, i + 3));
  return out;
}
