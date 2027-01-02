// Pure text plumbing for the Qwen3 site summarizer (Summarize PDF tool +
// notes summary): script/stopword language detection, prompt building, and
// thinking-tag stripping. No transformers import — Node-smoke-testable.
// Chunking + summary tidying are reused from the notes summarizer's pure
// module (src/lib/notes/summarizeText.ts).

import { extractiveSummary, splitForSummary, tidySummary } from '../notes/summarizeText';

// Qwen3-0.6B has a 32k-token context, but CJK/Devanagari text costs ~1
// token per CHARACTER (not per word) — an 8k-char cap keeps any script far
// inside the window with room for the prompt and the generated summary.
export const AI_SUMMARY_MAX_CHARS = 8000;

// Qwen3 emits a <think>…</think> reasoning block unless the chat template's
// soft switch lands; strip it defensively before showing anything to a user.
const THINK_RE = /<think>[\s\S]*?<\/think>/gi;

export function stripThinking(text: string): string {
  return text.replace(THINK_RE, '').trim();
}

export interface DetectedLanguage {
  /** BCP-47-ish code ('es', 'zh', 'unknown') */
  code: string;
  /** English name for the model prompt ('Spanish'); null when unknown */
  name: string | null;
}

// Unicode script ranges → language. Checked in order of specificity —
// Hiragana/Katakana before CJK ideographs (Japanese text contains kanji).
const SCRIPT_RANGES: [RegExp, string, string][] = [
  [/\p{Script=Hiragana}|\p{Script=Katakana}/u, 'ja', 'Japanese'],
  [/\p{Script=Han}/u, 'zh', 'Chinese (Simplified)'],
  [/\p{Script=Devanagari}/u, 'hi', 'Hindi'],
  [/\p{Script=Bengali}/u, 'bn', 'Bengali'],
  [/\p{Script=Gurmukhi}/u, 'pa', 'Punjabi'],
  [/\p{Script=Gujarati}/u, 'gu', 'Gujarati'],
  [/\p{Script=Tamil}/u, 'ta', 'Tamil'],
  [/\p{Script=Telugu}/u, 'te', 'Telugu'],
  [/\p{Script=Myanmar}/u, 'my', 'Burmese'],
  [/\p{Script=Thai}/u, 'th', 'Thai'],
  [/\p{Script=Khmer}/u, 'km', 'Khmer'],
  [/\p{Script=Lao}/u, 'lo', 'Lao'],
  [/\p{Script=Sinhala}/u, 'si', 'Sinhala'],
  [/\p{Script=Arabic}/u, 'ar', 'Arabic'],
  [/\p{Script=Hebrew}/u, 'he', 'Hebrew'],
  [/\p{Script=Greek}/u, 'el', 'Greek'],
  [/\p{Script=Cyrillic}/u, 'ru', 'Russian'],
  [/\p{Script=Hangul}/u, 'ko', 'Korean'],
];

// Latin-script languages can't be told apart by script — weigh common
// function words instead. Highest count wins; ties/absence → English.
const LATIN_STOPWORDS: Record<string, string[]> = {
  en: ['the', 'and', 'of', 'to', 'in', 'is', 'that', 'for', 'with', 'as'],
  es: ['el', 'la', 'de', 'que', 'y', 'los', 'las', 'en', 'un', 'por'],
  de: ['der', 'die', 'und', 'das', 'ist', 'nicht', 'mit', 'auf', 'für', 'von'],
  fr: ['le', 'la', 'et', 'les', 'des', 'est', 'une', 'dans', 'pour', 'que'],
  pt: ['o', 'a', 'de', 'que', 'não', 'uma', 'com', 'por', 'para', 'como'],
  it: ['il', 'la', 'di', 'che', 'e', 'non', 'per', 'una', 'con', 'sono'],
};
const LATIN_NAMES: Record<string, string> = {
  en: 'English',
  es: 'Spanish',
  de: 'German',
  fr: 'French',
  pt: 'Portuguese',
  it: 'Italian',
};

/** Detect the dominant language by script, then stopwords for Latin text. */
export function detectLanguage(text: string): DetectedLanguage {
  for (const [re, code, name] of SCRIPT_RANGES) {
    if (re.test(text)) return { code, name };
  }
  const words = text.toLowerCase().match(/[a-zà-ÿ]+/g) ?? [];
  let best: { code: string; hits: number } = { code: 'en', hits: 0 };
  for (const [code, list] of Object.entries(LATIN_STOPWORDS)) {
    const hits = words.filter((w) => list.includes(w)).length;
    if (hits > best.hits) best = { code, hits };
  }
  // too few function words to trust — let the model answer in the source
  // language unprompted rather than guess
  if (best.hits < 5) return { code: 'unknown', name: null };
  return { code: best.code, name: LATIN_NAMES[best.code] ?? null };
}

export type SummaryLength = 'short' | 'medium' | 'detailed';
export type SummaryFormat = 'paragraph' | 'bullets';

const LENGTH_INSTRUCTIONS: Record<SummaryLength, string> = {
  short: 'Write a very concise summary of 2-3 sentences.',
  medium: 'Write a summary of one or two short paragraphs.',
  detailed: 'Write a thorough summary covering all main points.',
};
const FORMAT_INSTRUCTIONS: Record<SummaryFormat, string> = {
  paragraph: 'Write flowing prose.',
  bullets: 'Use a bulleted list (one "- " bullet per point).',
};

export interface SummaryOptions {
  length: SummaryLength;
  format: SummaryFormat;
}

/**
 * Build the chat messages for one summarization call. `/no_think` turns off
 * Qwen3's reasoning block; the language instruction comes from detection so
 * the summary lands in the document's own language.
 */
export function buildSummaryMessages(text: string, opts: SummaryOptions, lang: DetectedLanguage): { role: string; content: string }[] {
  const language = lang.name
    ? `Respond in ${lang.name}, the language of the text.`
    : 'Respond in the same language as the text.';
  return [
    {
      role: 'system',
      content:
        'You are a summarization assistant. Produce only the summary itself — no preamble, no commentary. /no_think',
    },
    {
      role: 'user',
      content: `Summarize the following text. ${LENGTH_INSTRUCTIONS[opts.length]} ${FORMAT_INSTRUCTIONS[opts.format]} ${language}\n\n${text}`,
    },
  ];
}

/**
 * Build the chat messages for the reduce pass: compress per-chunk summaries
 * into one summary of the whole document.
 */
export function buildReduceMessages(summaries: string[], opts: SummaryOptions, lang: DetectedLanguage): { role: string; content: string }[] {
  const joined = summaries.map((s, i) => `[Part ${i + 1}]\n${s}`).join('\n\n');
  const language = lang.name
    ? `Respond in ${lang.name}.`
    : 'Respond in the same language as the parts.';
  return [
    {
      role: 'system',
      content:
        'You are a summarization assistant. Produce only the summary itself — no preamble, no commentary. /no_think',
    },
    {
      role: 'user',
      content: `The following are summaries of consecutive parts of one document. Combine them into a single coherent summary of the whole document. ${LENGTH_INSTRUCTIONS[opts.length]} ${FORMAT_INSTRUCTIONS[opts.format]} ${language}\n\n${joined}`,
    },
  ];
}

/** Chunk long text to the model window (paragraph → sentence → hard). */
export function splitForAiSummary(text: string): string[] {
  return splitForSummary(text, AI_SUMMARY_MAX_CHARS);
}

/** Shape one model output for display: strip thinking, tidy whitespace/dups. */
export function tidyAiSummary(text: string): string {
  return tidySummary(stripThinking(text));
}

/** Sentence budget for the non-WebGPU instant extractive fallback. */
export const EXTRACTIVE_SENTENCE_COUNTS: Record<SummaryLength, number> = {
  short: 3,
  medium: 5,
  detailed: 9,
};

/** Instant, language-independent extractive summary used when WebGPU is not
 * available (zero model download). Respects both length and paragraph/bullet
 * format so the output shape matches the AI path. */
export function formatExtractiveSummary(
  text: string,
  length: SummaryLength,
  format: SummaryFormat,
): string {
  const raw = extractiveSummary(text, EXTRACTIVE_SENTENCE_COUNTS[length]);
  const sentences = raw
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length === 0) return '';
  if (format === 'bullets') {
    return sentences.map((s) => `- ${s}`).join('\n');
  }
  return sentences.join(' ');
}
