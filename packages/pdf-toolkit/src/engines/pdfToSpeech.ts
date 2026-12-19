import { loadPdf } from '../core/pdfLib';
import { fileToUint8Array } from '../core/files';
import { assetsHaveText, textFromAssets } from './ocr';
import { ToolSuggestError } from '../errors';
import {
  cleanupForSpeech,
  estimateAudioSeconds,
  MAX_SPEECH_CHARS,
  splitIntoChunks,
} from '../speech/text';
import type { OutputFile, ToolContext } from '../types';

export interface PdfToSpeechOptions {
  voice: string;
  speed: number;
}

/** Curated Kokoro voices — grade A/B picks from the official voice list. */
export const VOICES = [
  { id: 'af_heart', label: 'Heart — US female (best quality)' },
  { id: 'af_bella', label: 'Bella — US female' },
  { id: 'af_nicole', label: 'Nicole — US female' },
  { id: 'bf_emma', label: 'Emma — UK female' },
  { id: 'am_michael', label: 'Michael — US male' },
  { id: 'bm_george', label: 'George — UK male' },
] as const;

export type VoiceId = (typeof VOICES)[number]['id'];

const NO_TEXT_MESSAGE =
  'This PDF has no readable text — it looks like a scan. Run it through the OCR PDF tool first, then convert the result to speech.';

interface PageAsset {
  kind: string;
  getText?: () => string;
}

/**
 * Read the source text for a speech run: plain .txt uploads decode directly,
 * PDFs go through born-digital extraction per page (same detection the OCR
 * tool uses to classify scanned pages). Exported for the smoke test.
 */
export async function readSpeechSource(
  file: File,
  report: ToolContext['report'],
  signal: AbortSignal,
): Promise<{ pageTexts: string[]; scannedPages: number }> {
  if (/\.txt$/i.test(file.name)) {
    report({ percent: 6, label: 'Reading text file…' });
    const text = new TextDecoder().decode(await fileToUint8Array(file));
    if (!text.trim()) throw new Error('This text file is empty — add some text first.');
    return { pageTexts: [text], scannedPages: 0 };
  }
  const srcDoc = await loadPdf(await fileToUint8Array(file));
  const pageCount = srcDoc.getPageCount();
  const pageTexts: string[] = [];
  let scannedPages = 0;
  for (let i = 0; i < pageCount; i++) {
    signal.throwIfAborted();
    let text = '';
    try {
      const assets = srcDoc.getPage(i).extractContents() as unknown as PageAsset[];
      if (assetsHaveText(assets)) text = textFromAssets(assets);
    } catch {
      // unparseable page — treat as scanned
    }
    if (!text) scannedPages++;
    pageTexts.push(text);
    report({
      percent: 2 + ((i + 1) / pageCount) * 6,
      label: `Extracting text — page ${i + 1} of ${pageCount}`,
    });
  }
  return { pageTexts, scannedPages };
}

/**
 * Convert a text PDF into spoken audio: extract the born-digital text,
 * synthesize it sentence-by-sentence with the self-hosted Kokoro model, and
 * encode a downloadable MP3 — all inside the browser.
 */
export async function pdfToSpeech({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as PdfToSpeechOptions;
  const file = files[0];
  const base = file.name.replace(/\.(pdf|txt)$/i, '');
  const voiceId: VoiceId = VOICES.some((v) => v.id === opts.voice) ? (opts.voice as VoiceId) : 'af_heart';
  const speed = typeof opts.speed === 'number' && opts.speed > 0 ? opts.speed : 1;

  // 1) extract the source text (PDF pages or a plain .txt upload)
  const { pageTexts, scannedPages } = await readSpeechSource(file, report, signal);

  const cleaned = cleanupForSpeech(pageTexts.join('\n\n'));
  if (!cleaned) throw new ToolSuggestError(NO_TEXT_MESSAGE, 'ocr-pdf');
  if (cleaned.length > MAX_SPEECH_CHARS) {
    const seconds = estimateAudioSeconds(cleaned.length);
    const hours = Math.round((seconds / 3600) * 10) / 10;
    throw new ToolSuggestError(
      `This document is too long for one conversion — about ${hours} hours of audio, while the limit is roughly 2 hours (~150,000 characters). Split the PDF into parts and convert each one.`,
      'split-pdf',
    );
  }
  const chunks = splitIntoChunks(cleaned, 400);
  if (chunks.length === 0) throw new ToolSuggestError(NO_TEXT_MESSAGE, 'ocr-pdf');

  // 2) engine — the heavy transformers/phonemizer graph loads lazily here
  const { getKokoroEngine, generateSentence } = await import('../speech/kokoro');
  const { Mp3StreamEncoder } = await import('../speech/mp3');
  report({ percent: 8, label: 'Loading speech model…' });
  const engine = await getKokoroEngine(voiceId, ({ frac, label }) => {
    report({ percent: 8 + frac * 37, label });
  });

  // 3) synthesize sentence-by-sentence (cancel checks between sentences)
  const encoder = await Mp3StreamEncoder.create();
  for (let i = 0; i < chunks.length; i++) {
    signal.throwIfAborted();
    report({
      percent: 45 + (i / chunks.length) * 48,
      label: `Generating audio — sentence ${i + 1} of ${chunks.length}`,
    });
    encoder.addPcm(await generateSentence(engine, chunks[i], speed));
  }

  // 4) flush the MP3 and hand back the download
  signal.throwIfAborted();
  report({
    percent: 96,
    label: scannedPages > 0
      ? `Encoding MP3… (${scannedPages} scanned page${scannedPages > 1 ? 's' : ''} skipped)`
      : 'Encoding MP3…',
  });
  const blob = encoder.finish();
  return [{ name: `${base}.mp3`, blob }];
}
