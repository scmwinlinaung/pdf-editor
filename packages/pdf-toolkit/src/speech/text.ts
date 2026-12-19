// Pure text-preparation helpers for the PDF-to-Speech tool. No imports —
// Node-smoke-testable (see scripts/smoke.mjs). Sentence-boundary heuristics
// are adapted from hexgrad/kokoro kokoro.js/src/splitter.js (Apache-2.0).

/** Roughly 13 characters of English text per second of synthesized speech. */
const CHARS_PER_SECOND = 13;

/** Upper bound on input text per conversion (~2 h of audio, keeps memory sane). */
export const MAX_SPEECH_CHARS = 150_000;

/**
 * Normalize extracted PDF text for speech: collapse exotic whitespace, drop
 * control characters and soft hyphens, resolve ligatures, keep paragraph
 * breaks (two newlines) intact.
 */
export function cleanupForSpeech(raw: string): string {
  return (
    raw
      // ligatures that espeak reads oddly when left as single glyphs
      .replace(/[\uFB00]/g, 'ff')
      .replace(/[\uFB01]/g, 'fi')
      .replace(/[\uFB02]/g, 'fl')
      .replace(/[\uFB03]/g, 'ffi')
      .replace(/[\uFB04]/g, 'ffl')
      .replace(/[\uFB05]/g, 'ft')
      .replace(/[\uFB06]/g, 'st')
      // soft hyphens and control characters (keep \n and \t)
      .replace(/\u00AD/g, '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

// --- sentence splitting (adapted from kokoro's TextSplitterStream) ---

function isSentenceTerminator(c: string, includeNewlines = true): boolean {
  return '.!?…。？！'.includes(c) || (includeNewlines && c === '\n');
}

function isTrailingChar(c: string): boolean {
  return '"\')]}」』'.includes(c);
}

const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'sgt', 'col', 'gen', 'rep', 'sen', 'gov', 'lt',
  'maj', 'capt', 'st', 'mt', 'etc', 'co', 'inc', 'ltd', 'dept', 'vs', 'p', 'pg', 'jan', 'feb',
  'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec', 'sun', 'mon', 'tu',
  'tue', 'tues', 'wed', 'th', 'thu', 'thur', 'thurs', 'fri', 'sat',
]);

function isAbbreviation(token: string): boolean {
  return ABBREVIATIONS.has(
    token.replace(/['’]s$/i, '').replace(/\.+$/, '').toLowerCase(),
  );
}

const MATCHING = new Map([
  [')', '('],
  [']', '['],
  ['}', '{'],
  ['»', '«'],
]);

const OPENING = new Set(MATCHING.values());

/** Split text into sentences, guarding abbreviations, initials, numbers and URLs. */
export function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  const len = text.length;
  let sentenceStart = 0;
  let i = 0;
  const stack: string[] = [];

  const scanBoundary = (idx: number) => {
    let end = idx;
    while (end + 1 < len && isSentenceTerminator(text[end + 1], false)) ++end;
    while (end + 1 < len && isTrailingChar(text[end + 1])) ++end;
    let nextNonSpace = end + 1;
    while (nextNonSpace < len && /\s/.test(text[nextNonSpace])) ++nextNonSpace;
    return { end, nextNonSpace };
  };

  while (i < len) {
    const c = text[i];

    // track quote/bracket nesting (apostrophes inside words don't count)
    if (c === '"' || c === "'") {
      if (!(c === "'" && i > 0 && i < len - 1 && /[A-Za-z]/.test(text[i - 1]) && /[A-Za-z]/.test(text[i + 1]))) {
        if (stack.length && stack.at(-1) === c) stack.pop();
        else stack.push(c);
      }
    } else if (OPENING.has(c)) {
      stack.push(c);
    } else {
      const expected = MATCHING.get(c);
      if (expected && stack.length && stack.at(-1) === expected) stack.pop();
    }

    if (stack.length === 0 && isSentenceTerminator(c)) {
      // skip likely numbered-list markers ("1.", "\n2.")
      if (/(^|\n)\d+$/.test(text.slice(sentenceStart, i))) {
        ++i;
        continue;
      }
      const { end: boundaryEnd, nextNonSpace } = scanBoundary(i);
      // terminator with no whitespace after it → mid-token (e.g. "$9.99")
      if (i === nextNonSpace - 1 && c !== '\n') {
        ++i;
        continue;
      }
      if (nextNonSpace === len) break; // rest handled by the final remainder

      let tokenStart = i - 1;
      while (tokenStart >= 0 && /\S/.test(text[tokenStart])) --tokenStart;
      tokenStart = Math.max(sentenceStart, tokenStart + 1);
      let tokenEnd = tokenStart;
      while (tokenEnd < len && !/\s/.test(text[tokenEnd])) ++tokenEnd;
      const token = text.slice(tokenStart, tokenEnd);
      if (!token) {
        ++i;
        continue;
      }
      // URLs and emails
      if ((/https?[,:]\/\//.test(token) || token.includes('@')) && !isSentenceTerminator(token.at(-1) ?? '')) {
        i = tokenStart + token.length;
        continue;
      }
      // "Dr." / "etc." / months …
      if (isAbbreviation(token)) {
        ++i;
        continue;
      }
      // middle initials followed by a capitalized name ("J. K. Rowling")
      if (/^([A-Za-z]\.)+$/.test(token) && nextNonSpace < len && /[A-Z]/.test(text[nextNonSpace])) {
        ++i;
        continue;
      }
      // period before a lowercase word — almost never a sentence end
      if (c === '.' && nextNonSpace < len && /[a-z]/.test(text[nextNonSpace])) {
        ++i;
        continue;
      }
      // standalone ellipsis merges with the next sentence
      const candidate = text.slice(sentenceStart, boundaryEnd + 1).trim();
      if (candidate === '...' || candidate === '…') {
        ++i;
        continue;
      }
      if (candidate) sentences.push(candidate);
      i = sentenceStart = boundaryEnd + 1;
      continue;
    }
    ++i;
  }

  const remainder = text.slice(sentenceStart).trim();
  if (remainder) sentences.push(remainder);
  return sentences;
}

/** Split an overlong sentence at clause punctuation, then word boundaries. */
function splitLongSentence(sentence: string, maxChars: number): string[] {
  const parts: string[] = [];
  let rest = sentence;
  while (rest.length > maxChars) {
    const window = rest.slice(0, maxChars + 1);
    // prefer the last clause break in the window, then the last space
    let cut = Math.max(
      window.search(/[`,;:—–][^`,;:—–]*$/),
      window.search(/\s\S*$/),
    );
    if (cut <= maxChars * 0.4) cut = maxChars; // degenerate (no usable break)
    parts.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) parts.push(rest);
  return parts.filter(Boolean);
}

/**
 * Split text into speech-ready chunks: sentences packed greedily up to
 * `maxChars` (the model truncates above ~511 tokens, so ~400 chars is safe).
 */
export function splitIntoChunks(text: string, maxChars = 400): string[] {
  const units: string[] = [];
  for (const sentence of splitSentences(text)) {
    if (sentence.length > maxChars) units.push(...splitLongSentence(sentence, maxChars));
    else units.push(sentence);
  }
  const chunks: string[] = [];
  let current = '';
  for (const unit of units) {
    if (!current) {
      current = unit;
    } else if (current.length + 1 + unit.length <= maxChars) {
      current += ' ' + unit;
    } else {
      chunks.push(current);
      current = unit;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/** Rough duration estimate for user-facing messages. */
export function estimateAudioSeconds(chars: number): number {
  return Math.round(chars / CHARS_PER_SECOND);
}
