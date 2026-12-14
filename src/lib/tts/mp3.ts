// Streaming PCM → MP3 conversion for the PDF-to-Speech tool. Kokoro emits
// Float32 PCM at 24 kHz; lamejs consumes Int16 in 1152-sample blocks, so
// audio is encoded incrementally and only MP3 bytes accumulate in memory.
//
// lamejs is loaded via dynamic import on purpose: its require (CJS) build is
// an IIFE that never sets module.exports, so a static import breaks under
// Node/tsx — while the ESM build (and webpack's browser bundling) resolve it
// correctly through the package's import condition.
import type { Mp3Encoder } from '@breezystack/lamejs';

export const TTS_SAMPLE_RATE = 24_000;
const MP3_KBPS = 96;
const BLOCK = 1152; // MPEG-1 Layer III samples per frame

export function floatToInt16(f32: Float32Array): Int16Array {
  const out = new Int16Array(f32.length);
  for (let i = 0; i < f32.length; i++) {
    // ±1 maps to the full ±32768 range, clamped to the representable maximum
    out[i] = Math.min(32767, Math.max(-32768, Math.round(f32[i] * 32768)));
  }
  return out;
}

export class Mp3StreamEncoder {
  private chunks: Uint8Array[] = [];
  private encoder: Mp3Encoder;

  private constructor(encoder: Mp3Encoder) {
    this.encoder = encoder;
  }

  static async create(): Promise<Mp3StreamEncoder> {
    const { Mp3Encoder } = await import('@breezystack/lamejs');
    return new Mp3StreamEncoder(new Mp3Encoder(1, TTS_SAMPLE_RATE, MP3_KBPS));
  }

  addPcm(f32: Float32Array): void {
    const pcm = floatToInt16(f32);
    for (let i = 0; i < pcm.length; i += BLOCK) {
      const buf = this.encoder.encodeBuffer(pcm.subarray(i, i + BLOCK));
      if (buf.length > 0) this.chunks.push(new Uint8Array(buf));
    }
  }

  finish(): Blob {
    const end = this.encoder.flush();
    if (end.length > 0) this.chunks.push(new Uint8Array(end));
    return new Blob(this.chunks as BlobPart[], { type: 'audio/mpeg' });
  }
}
