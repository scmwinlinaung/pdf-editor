'use client';

// AudioBar — record button + pause-aware elapsed clock, recording chips,
// and the playback bar (play/pause, seek, rate). Recordings are notebook-
// scoped; strokes drawn while recording carry t0/t1 into that recording.

import { Mic, Pause, Play, Square, Trash2 } from 'lucide-react';
import type { RecordingState } from './hooks/useNoteRecording';
import { formatClock } from '@/lib/notes/audioTimeline';

export interface AudioBarProps {
  supported: boolean;
  state: RecordingState;
  elapsedMs: number;
  recordings: Array<{ id: string; label: string }>;
  playing: boolean;
  positionMs: number;
  durationMs: number;
  rate: number;
  activeRecordingId: string | null;
  loadedAssetId: string | null;
  onStart(): void;
  onPauseRecording(): void;
  onResumeRecording(): void;
  onStopRecording(): void;
  onDiscardRecording(): void;
  onTogglePlay(): void;
  onSeek(ms: number): void;
  onRate(rate: number): void;
  onSelectRecording(id: string): void;
}

const RATES = [0.5, 1, 1.5, 2];

export function AudioBar(props: AudioBarProps) {
  const { state, elapsedMs, recordings, playing, positionMs, durationMs, rate } = props;
  const active = state === 'recording' || state === 'paused';
  const pct = durationMs > 0 ? Math.min(100, (positionMs / durationMs) * 100) : 0;

  return (
    <div className="flex h-12 shrink-0 items-center gap-3 border-t border-slate-200 bg-white px-3">
      {/* record controls */}
      {!active ? (
        <button
          type="button"
          onClick={props.onStart}
          disabled={!props.supported || state === 'saving' || state === 'requesting'}
          title="Record audio while writing"
          aria-label="Start recording"
          className="flex h-8 items-center gap-1.5 rounded-full bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
        >
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
          {state === 'requesting' ? 'Mic…' : state === 'saving' ? 'Saving…' : 'Record'}
        </button>
      ) : (
        <div className="flex items-center gap-1.5">
          <span className="flex h-2 w-2 animate-pulse rounded-full bg-rose-600" aria-hidden="true" />
          <span className="text-xs font-semibold tabular-nums text-rose-600">{formatClock(elapsedMs)}</span>
          {state === 'recording' ? (
            <button
              type="button"
              onClick={props.onPauseRecording}
              aria-label="Pause recording"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
            >
              <Pause className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={props.onResumeRecording}
              aria-label="Resume recording"
              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={props.onStopRecording}
            aria-label="Stop recording"
            className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
          >
            <Square className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={props.onDiscardRecording}
            aria-label="Discard recording"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* recording chips */}
      {recordings.length > 0 && (
        <div className="flex max-w-40 items-center gap-1 overflow-x-auto">
          {recordings.map((rec, i) => (
            <button
              key={rec.id}
              type="button"
              onClick={() => props.onSelectRecording(rec.id)}
              title={`Play recording ${i + 1}`}
              aria-label={`Play recording ${i + 1}`}
              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                props.loadedAssetId === rec.id
                  ? 'border-brand-300 bg-brand-50 text-brand-700'
                  : 'border-slate-200 text-slate-500 hover:bg-slate-50'
              }`}
            >
              ♦ {i + 1}
            </button>
          ))}
        </div>
      )}

      {/* playback bar */}
      <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
        {props.loadedAssetId && (
          <>
            <button
              type="button"
              onClick={props.onTogglePlay}
              aria-label={playing ? 'Pause playback' : 'Play recording'}
              className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
            >
              {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            </button>
            <span className="text-[11px] tabular-nums text-slate-500">
              {formatClock(positionMs)} / {formatClock(durationMs)}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(1, durationMs)}
              value={positionMs}
              onChange={(e) => props.onSeek(Number(e.target.value))}
              aria-label="Playback position"
              className="h-1 w-32 max-w-[30%] accent-brand-600"
            />
            <select
              value={rate}
              onChange={(e) => props.onRate(Number(e.target.value))}
              aria-label="Playback speed"
              className="rounded-lg border border-slate-200 px-1 py-0.5 text-[11px] text-slate-600"
            >
              {RATES.map((r) => (
                <option key={r} value={r}>
                  {r}×
                </option>
              ))}
            </select>
            {playing && (
              <span className="hidden text-[10px] text-emerald-600 sm:inline" role="status">
                playing
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
