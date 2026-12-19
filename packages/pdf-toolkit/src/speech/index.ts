// TTS/ASR layer: self-hosted Kokoro TTS + Whisper ASR via transformers.js,
// mp3 encoding, speech text cleanup, transcript PDF rendering. Browser-first
// (wasm + AudioContext); the pure parts (text, transcript layout, mp3 math)
// run in Node and are covered by the smoke suite. Assets resolve via
// configureToolkitAssets() — defaults match pdfeditor.asia's public/ layout.

export { MAX_SPEECH_CHARS, cleanupForSpeech, splitSentences, splitIntoChunks, estimateAudioSeconds } from './text';
export { getKokoroEngine, generateSentence } from './kokoro';
export type { KokoroEngine, TtsLoadProgress as KokoroTtsLoadProgress } from './kokoro';
export { Mp3StreamEncoder, TTS_SAMPLE_RATE } from './mp3';
export { getWhisper, transcribe, ASR_SAMPLE_RATE } from './whisper';
export type { TtsLoadProgress } from './whisper';
export { buildTranscriptPdf, wrapText } from './transcript';
export type { TranscriptPdfInput } from './transcript';
export { phonemizeSentence } from './phonemize';
