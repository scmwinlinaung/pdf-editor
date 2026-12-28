// Notes summarization via the site's shared Qwen3-0.6B loader
// (src/lib/ai/qwen.ts — self-hosted, WebGPU, multilingual). Replaces the
// old English-only distilbart pipeline: notes in ANY language now take the
// AI path. Imported lazily by useNoteSummarizer so the transformers bundle
// stays off the notes page.

import type { TextGenerationPipeline } from '@huggingface/transformers';
import {
  buildReduceMessages,
  buildSummaryMessages,
  detectLanguage,
  splitForAiSummary,
  tidyAiSummary,
  type SummaryFormat,
  type SummaryLength,
} from '../ai/summarize';
import { generate, getQwen, webgpuSupported, type ModelLoadProgress } from '../ai/qwen';

export type { ModelLoadProgress };

/** Thrown when the browser can't run the (WebGPU-only) model. */
export class SummarizerUnsupportedError extends Error {
  constructor() {
    super(
      'This browser does not support WebGPU, which the AI summary needs. Try the latest Chrome, Edge, or Safari — or open the summary in another browser.',
    );
    this.name = 'SummarizerUnsupportedError';
  }
}

/** Load the shared model, refusing to download anything without WebGPU. */
export async function getSummarizer(onProgress?: (p: ModelLoadProgress) => void): Promise<TextGenerationPipeline> {
  if (!(await webgpuSupported())) throw new SummarizerUnsupportedError();
  return getQwen(onProgress);
}

export interface SummaryTone {
  length: SummaryLength;
  format: SummaryFormat;
}

export const DEFAULT_TONE: SummaryTone = { length: 'medium', format: 'paragraph' };

/**
 * Summarize notebook text: chunk to the model window, summarize each chunk
 * in the document's own language, then a single reduce pass over the joined
 * chunk summaries. Every output passes through tidyAiSummary — thinking-tag
 * stripping, sentence-tail repair, near-duplicate removal.
 */
export async function runSummary(pipe: TextGenerationPipeline, text: string, tone: SummaryTone = DEFAULT_TONE): Promise<string> {
  const lang = detectLanguage(text);
  const chunks = splitForAiSummary(text);
  if (chunks.length === 0) return '';
  const parts: string[] = [];
  for (const chunk of chunks) {
    const out = await generate(pipe, buildSummaryMessages(chunk, tone, lang), { maxNewTokens: 512 });
    parts.push(tidyAiSummary(out));
  }
  if (parts.length === 1) return tidyAiSummary(parts[0]);
  const reduced = await generate(pipe, buildReduceMessages(parts.filter(Boolean), tone, lang), { maxNewTokens: 512 });
  return tidyAiSummary(reduced);
}
