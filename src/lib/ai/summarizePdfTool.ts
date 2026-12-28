// Summarize PDF — on-device AI summary via the shared Qwen3-0.6B loader
// (src/lib/ai/qwen.ts). Site-side engine: text extraction reuses the
// toolkit's readSpeechSource, but the generation step lives here because the
// model is site-hosted (public/ai/) rather than part of the npm package.

import { readSpeechSource } from '../tools/pdfToSpeech';
import { ToolSuggestError } from '../tools/errors';
import type { OutputFile, Progress, ToolContext } from '../tools/types';
import {
  buildReduceMessages,
  buildSummaryMessages,
  detectLanguage,
  splitForAiSummary,
  tidyAiSummary,
  type SummaryFormat,
  type SummaryLength,
} from '@/lib/ai/summarize';
import { generate, getQwen, webgpuSupported, type ModelLoadProgress } from '@/lib/ai/qwen';

// same order of magnitude as the speech cap — beyond this the summary loses
// coherence anyway; suggest splitting the PDF instead
const MAX_SUMMARY_CHARS = 150_000;

export interface SummarizeOptions {
  length: SummaryLength;
  format: SummaryFormat;
}

const DEFAULTS: SummarizeOptions = { length: 'medium', format: 'paragraph' };

export async function summarizePdf({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts: SummarizeOptions = {
    length: (options?.length as SummaryLength) ?? DEFAULTS.length,
    format: (options?.format as SummaryFormat) ?? DEFAULTS.format,
  };
  const file = files[0];
  const base = file.name.replace(/\.(pdf|txt)$/i, '');

  // 1) WebGPU gate — before any work, so unsupported browsers fail fast
  //    with a clear message instead of a 570 MB download
  if (!(await webgpuSupported())) {
    throw new Error(
      'This browser does not support WebGPU, which the on-device AI needs. Try the latest Chrome, Edge, or Safari.',
    );
  }

  // 2) extract text (pdf-lib path — no pdf.js worker needed)
  report({ percent: 2, label: 'Reading the document…' });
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

  // 3) model (download on first use, then cached) — 10…60% of the bar
  report({ percent: 10, label: 'Loading the AI model…' });
  const pipe = await getQwen((p: ModelLoadProgress) => {
    report({ percent: 10 + p.frac * 50, label: p.label });
  });

  // 4) summarize — 60…96%, per-chunk with a live token count
  const lang = detectLanguage(text);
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

  report({ percent: 100 });
  return [
    {
      name: `${base}-summary.txt`,
      blob: new Blob([summary], { type: 'text/plain;charset=utf-8' }),
    },
  ];
}
