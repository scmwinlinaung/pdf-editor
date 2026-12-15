// MediaRecorder mime negotiation for mic capture. Notes' own copy (the
// editor's voice assistant keeps its local one) — Safari records mp4/AAC,
// Chrome records webm/opus; playback of either works via blob-URL seek.

export function recorderSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined';
}

/** Best supported recording mime — webm/opus first (Chrome), mp4 fallback
 * (Safari). Empty string → recorder default. */
export function pickRecorderMime(): string {
  if (!recorderSupported()) return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}
