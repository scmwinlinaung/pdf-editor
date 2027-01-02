// Summarize PDF — on-device AI summary via the shared Qwen3-0.6B loader
// (src/lib/ai/qwen.ts), with an instant extractive fallback when WebGPU is
// unavailable (zero model download). Site-side engine: text extraction reuses
// the toolkit's readSpeechSource, while the generation step lives here because
// the model is site-hosted (public/ai/) rather than part of the npm package.

import { readSpeechSource } from '../tools/pdfToSpeech';
import { ToolSuggestError } from '../tools/errors';
import type { OutputFile, Progress, ToolContext } from '../tools/types';
import { trackSummarizeRun } from '../analytics/track';
import {
  buildReduceMessages,
  buildSummaryMessages,
  detectLanguage,
  formatExtractiveSummary,
  splitForAiSummary,
  tidyAiSummary,
  type SummaryFormat,
  type SummaryLength,
} from '@/lib/ai/summarize';
import { generate, getQwen, webgpuSupported, type ModelLoadProgress } from '@/lib/ai/qwen';

// same order of magnitude as the speech cap — beyond this the summary loses
// coherence anyway; suggest splitting the PDF instead
const MAX_SUMMARY_CHARS = 150_000;

export type SummaryMode = 'ai' | 'extractive';

export interface SummarizeOptions {
  length: SummaryLength;
  format: SummaryFormat;
}

export interface SummarizeResult {
  files: OutputFile[];
  mode: SummaryMode;
  lang: string;
  pages: number;
  summary: string;
}

const DEFAULTS: SummarizeOptions = { length: 'medium', format: 'paragraph' };

export async function summarizePdfWithMeta({
  files,
  options,
  report,
  signal,
}: ToolContext): Promise<SummarizeResult> {
  const opts: SummarizeOptions = {
    length: (options?.length as SummaryLength) ?? DEFAULTS.length,
    format: (options?.format as SummaryFormat) ?? DEFAULTS.format,
  };
  const file = files[0];
  const base = file.name.replace(/\.(pdf|txt)$/i, '');

  // 1) Check WebGPU first so unsupported browsers never trigger the ~570 MB
  //    Qwen3 download — they fall back to instant in-browser extractive mode.
  const hasWebGpu = await webgpuSupported();
  const mode: SummaryMode = hasWebGpu ? 'ai' : 'extractive';

  // 2) extract text (pdf-lib path — no pdf.js worker needed)
  report({
    percent: 2,
    label: hasWebGpu ? 'Reading the document…' : 'Reading the document (fast extractive mode)…',
  });
  const { pageTexts } = await readSpeechSource(file, (p: Progress) => {
    report({ percent: 2 + p.percent * 0.08 });
  }, signal);
  const text = pageTexts.filter((t) => t.trim()).join('\n\n').trim();
  if (!text) {
    throw new ToolSuggestError(
      'This PDF has no readable text — it looks like a scan. Run it through the OCR PDF tool first, then summarize the result.',
      'ocr-pdf',
    );
  }
  if (text.length > MAX_SUMMARY_CHARS) {
    throw new ToolSuggestError(
      `This document is too long to summarize in one pass (${Math.round(text.length / 1000)}k characters). Split the PDF into parts with the Split PDF tool and summarize each one.`,
      'split-pdf',
    );
  }

  const lang = detectLanguage(text);

  if (!hasWebGpu) {
    report({ percent: 40, label: 'Extracting key points on your device…' });
    const summary = formatExtractiveSummary(text, opts.length, opts.format);
    if (!summary) {
      throw new Error('Could not extract a summary from this document. Try a longer or text-rich PDF.');
    }
    signal.throwIfAborted();
    trackSummarizeRun({
      mode: 'extractive',
      length: opts.length,
      format: opts.format,
      lang: lang.code,
      pages: pageTexts.length,
    });
    report({ percent: 100 });
    return {
      files: [
        {
          name: `${base}-summary.txt`,
          blob: new Blob([summary], { type: 'text/plain;charset=utf-8' }),
        },
      ],
      mode: 'extractive',
      lang: lang.code,
      pages: pageTexts.length,
      summary,
    };
  }

  // 3) model (download on first use, then cached) — 10…60% of the bar
  report({ percent: 10, label: 'Loading the AI model…' });
  const pipe = await getQwen((p: ModelLoadProgress) => {
    report({ percent: 10 + p.frac * 50, label: p.label });
  });

  // 4) summarize — 60…96%, per-chunk with a live token count
  const chunks = splitForAiSummary(text);
  const parts: string[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const chunkPct = 60 + (i / chunks.length) * 36;
    const span = 36 / chunks.length;
    report({
      percent: chunkPct,
      label:
        chunks.length > 1
          ? `Summarizing part ${i + 1} of ${chunks.length}…`
          : 'Summarizing…',
    });
    const out = await generate(pipe, buildSummaryMessages(chunk, opts, lang), {
      maxNewTokens: 512,
      signal,
      onToken: (tokens) => {
        report({ percent: Math.min(chunkPct + (tokens / 512) * span, 96) });
      },
    });
    signal.throwIfAborted();
    parts.push(tidyAiSummary(out));
  }

  let summary: string;
  if (parts.length === 1) {
    summary = parts[0];
  } else {
    report({ percent: 96, label: 'Combining the parts…' });
    summary = tidyAiSummary(
      await generate(pipe, buildReduceMessages(parts.filter(Boolean), opts, lang), { maxNewTokens: 512, signal }),
    );
  }
  if (!summary) {
    throw new Error('The model returned an empty summary. Try again, or pick a different length.');
  }
  signal.throwIfAborted();
  trackSummarizeRun({
    mode: 'ai',
    length: opts.length,
    format: opts.format,
    lang: lang.code,
    pages: pageTexts.length,
  });

  report({ percent: 100 });
  return {
    files: [
      {
        name: `${base}-summary.txt`,
        blob: new Blob([summary], { type: 'text/plain;charset=utf-8' }),
      },
    ],
    mode: 'ai',
    lang: lang.code,
    pages: pageTexts.length,
    summary,
  };
}

export async function summarizePdf(ctx: ToolContext): Promise<OutputFile[]> {
  const res = await summarizePdfWithMeta(ctx);
  return res.files;
}
