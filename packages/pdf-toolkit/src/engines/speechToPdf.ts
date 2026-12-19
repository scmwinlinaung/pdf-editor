import { fileToUint8Array } from '../core/files';
import { ToolSuggestError } from '../errors';
import { buildTranscriptPdf } from '../speech/transcript';
import type { OutputFile, ToolContext } from '../types';

// kept in sync with src/lib/asr/whisper.ts (inlined so this module stays
// free of any transformers.js import — the heavy graph loads lazily)
const ASR_SAMPLE_RATE = 16_000;

export interface SpeechToPdfOptions {
  /** Whisper language code, '' = auto-detect */
  language: string;
  output: 'both' | 'pdf';
}

/** Whisper languages offered in the UI ('' = let the model auto-detect). */
export const LANGUAGES = [
  { id: '', label: 'Auto-detect' },
  { id: 'en', label: 'English' },
  { id: 'zh', label: 'Chinese' },
  { id: 'es', label: 'Spanish' },
  { id: 'fr', label: 'French' },
  { id: 'de', label: 'German' },
  { id: 'pt', label: 'Portuguese' },
  { id: 'hi', label: 'Hindi' },
  { id: 'ja', label: 'Japanese' },
  { id: 'ko', label: 'Korean' },
  { id: 'ar', label: 'Arabic' },
  { id: 'my', label: 'Burmese (experimental)' },
] as const;

/** Practical ceiling on wasm hardware — one hour of audio. */
export const MAX_AUDIO_SECONDS = 3600;

/**
 * Decode any browser-supported audio (mp3/wav/m4a/webm/…) into 16 kHz mono
 * float PCM — the format Whisper expects.
 */
export async function decodeTo16kMono(bytes: ArrayBuffer, report: ToolContext['report']): Promise<{ pcm: Float32Array; duration: number }> {
  report({ percent: 2, label: 'Decoding audio…' });
  const ctx = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(bytes);
  } finally {
    await ctx.close();
  }
  const frames = Math.max(1, Math.ceil(decoded.duration * ASR_SAMPLE_RATE));
  const offline = new OfflineAudioContext(1, frames, ASR_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();
  return { pcm: rendered.getChannelData(0), duration: decoded.duration };
}

/**
 * Turn a voice recording (uploaded file) into a transcript PDF: speech
 * recognition runs entirely in the browser on the self-hosted Whisper model.
 */
export async function speechToPdf({ files, options, report, signal }: ToolContext): Promise<OutputFile[]> {
  const opts = options as unknown as SpeechToPdfOptions;
  const file = files[0];
  const base = file.name.replace(/\.[^.]+$/, '');
  const language = LANGUAGES.some((l) => l.id === opts.language) ? opts.language : '';
  const output = opts.output === 'pdf' ? 'pdf' : 'both';

  const { pcm, duration } = await decodeTo16kMono(
    (await fileToUint8Array(file)).slice().buffer,
    report,
  );
  if (duration < 0.4) {
    throw new Error('This audio is too short to transcribe — record at least a few words.');
  }
  if (duration > MAX_AUDIO_SECONDS) {
    const hours = Math.round((duration / 3600) * 10) / 10;
    throw new ToolSuggestError(
      `This recording is about ${hours} hours long — the limit is one hour. Trim or split the audio into shorter parts.`,
      'split-pdf',
    );
  }

  // heavy transformers graph loads lazily
  const { getWhisper, transcribe } = await import('../speech/whisper');
  report({ percent: 8, label: 'Loading speech recognition model…' });
  const pipe = await getWhisper(({ frac, label }) => {
    report({ percent: 8 + frac * 37, label });
  });

  // the pipeline has no per-chunk hook — show honest elapsed time while it works
  report({ percent: 45, label: 'Transcribing…' });
  let elapsed = 0;
  const timer = setInterval(() => {
    elapsed += 1;
    const frac = Math.min(elapsed / Math.max(duration, 1), 0.98);
    const m = Math.floor(elapsed / 60);
    const s = String(elapsed % 60).padStart(2, '0');
    report({ percent: 45 + frac * 44, label: `Transcribing… (${m}:${s} elapsed)` });
  }, 1000);
  let text: string;
  try {
    text = (await transcribe(pipe, pcm, language)).trim();
  } finally {
    clearInterval(timer);
  }
  signal.throwIfAborted();
  if (!text) {
    throw new Error(
      'No speech was detected in this audio. Try again closer to the microphone, or pick the language manually if it was guessed wrong.',
    );
  }

  signal.throwIfAborted();
  report({ percent: 92, label: 'Building PDF…' });
  const stamp = new Date().toLocaleString();
  const mins = Math.max(1, Math.round(duration / 60));
  const pdfBytes = await buildTranscriptPdf({
    title: base,
    meta: `Transcribed on your device · ${mins} min recording · ${stamp}`,
    text,
  });

  const outputs: OutputFile[] = [
    { name: `${base}-transcript.pdf`, blob: new Blob([pdfBytes], { type: 'application/pdf' }) },
  ];
  if (output === 'both') {
    outputs.push({ name: `${base}-transcript.txt`, blob: new Blob([text + '\n'], { type: 'text/plain' }) });
  }
  return outputs;
}
