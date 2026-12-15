// Pure audio-timeline helpers: clock formatting, mime mapping, and the
// pause-aware recording clock that anchors stroke t0/t1 to the recording's
// content timeline. MediaRecorder pauses CAPTURE during pause(), so the
// pause-excluded accumulated clock is aligned with the recorded audio by
// construction — no post-hoc correction needed.

/** "m:ss" for the audio bar / record clock. */
export function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** File extension for a MediaRecorder mime type. */
export function mimeToExt(mime: string): string {
  if (mime.includes('mp4')) return 'm4a';
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('mpeg')) return 'mp3';
  return 'audio';
}

/** Monotonic, pause-excluded recording clock. All methods take an explicit
 * `now` so tests are deterministic. */
export class RecordingClock {
  private accumulatedMs = 0;
  private runningSince: number | null = null;

  start(now: number): void {
    this.accumulatedMs = 0;
    this.runningSince = now;
  }

  pause(now: number): void {
    if (this.runningSince !== null) {
      this.accumulatedMs += now - this.runningSince;
      this.runningSince = null;
    }
  }

  resume(now: number): void {
    if (this.runningSince === null) this.runningSince = now;
  }

  now(now: number): number {
    return this.runningSince !== null ? this.accumulatedMs + (now - this.runningSince) : this.accumulatedMs;
  }
}
