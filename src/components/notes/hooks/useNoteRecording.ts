'use client';

// useNoteRecording — notebook-scoped audio capture with a pause-aware clock.
// The clock anchors stroke t0/t1 to the recording's CONTENT timeline: we
// start counting at recorder.onstart (not getUserMedia resolution — its
// latency must not count), pause counting while the recorder is paused.
// timeslice start(4000) keeps WebKit memory in check on long recordings.

import { useCallback, useEffect, useRef, useState } from 'react';
import { pickRecorderMime, recorderSupported } from '@/lib/audio/mime';
import { RecordingClock } from '@/lib/notes/audioTimeline';
import { newId } from '@winlinaung/ink-engine/core';
import { putAsset } from '@winlinaung/ink-engine/web';

export type RecordingState = 'idle' | 'requesting' | 'recording' | 'paused' | 'saving';

export interface UseNoteRecording {
  supported: boolean;
  state: RecordingState;
  /** ticking elapsed time while active (state-driven for UI) */
  elapsedMs: number;
  /** stable id of the active recording — attach to strokes as audioId */
  activeRecordingId: string | null;
  clockMs(): number;
  start(): Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
  discard(): void;
}

export function useNoteRecording(
  notebookId: string,
  onSaved: (rec: { id: string; mime: string; blob: Blob }) => void,
): UseNoteRecording {
  const [state, setState] = useState<RecordingState>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [activeRecordingId, setActiveRecordingId] = useState<string | null>(null);
  const clockRef = useRef(new RecordingClock());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mimeRef = useRef('');
  const idRef = useRef<string | null>(null);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  // ticking clock display while active
  useEffect(() => {
    if (state !== 'recording') return;
    const tick = () => setElapsedMs(clockRef.current.now(performance.now()));
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [state]);

  const teardownStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // stop the mic if the editor unmounts mid-recording
  useEffect(() => {
    return () => {
      try {
        recorderRef.current?.stop();
      } catch {
        // already stopped
      }
      teardownStream();
    };
  }, [teardownStream]);

  const start = useCallback(async () => {
    if (state !== 'idle' || !recorderSupported()) return;
    setState('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = pickRecorderMime();
      mimeRef.current = mime;
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      recorderRef.current = recorder;
      chunksRef.current = [];
      idRef.current = newId();
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstart = () => {
        // anchor the content timeline HERE — capture is live from now on
        clockRef.current.start(performance.now());
        setActiveRecordingId(idRef.current);
        setState('recording');
      };
      recorder.onstop = () => {
        clockRef.current.pause(performance.now());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeRef.current || 'audio/webm' });
        const id = idRef.current;
        chunksRef.current = [];
        teardownStream();
        recorderRef.current = null;
        setActiveRecordingId(null);
        if (id && blob.size > 0) {
          setState('saving');
          void putAsset({
            id,
            notebookId,
            kind: 'audio',
            mime: blob.type,
            blob,
            createdAt: Date.now(),
          }).then(() => {
            onSavedRef.current({ id, mime: blob.type, blob });
            setState('idle');
            setElapsedMs(0);
          });
        } else {
          setState('idle');
          setElapsedMs(0);
        }
      };
      recorder.start(4000);
    } catch {
      // mic denied / unavailable
      teardownStream();
      setState('idle');
    }
  }, [state, notebookId, teardownStream]);

  const pause = useCallback(() => {
    if (state !== 'recording') return;
    recorderRef.current?.pause();
    clockRef.current.pause(performance.now());
    setState('paused');
  }, [state]);

  const resume = useCallback(() => {
    if (state !== 'paused') return;
    recorderRef.current?.resume();
    clockRef.current.resume(performance.now());
    setState('recording');
  }, [state]);

  const stop = useCallback(() => {
    if (state !== 'recording' && state !== 'paused') return;
    try {
      recorderRef.current?.stop();
    } catch {
      teardownStream();
      setState('idle');
    }
  }, [state, teardownStream]);

  const discard = useCallback(() => {
    if (state !== 'recording' && state !== 'paused') return;
    const recorder = recorderRef.current;
    if (recorder) {
      // drop chunks before the onstop handler collects them
      recorder.ondataavailable = null;
      recorder.onstop = null;
      try {
        recorder.stop();
      } catch {
        // already inactive
      }
    }
    chunksRef.current = [];
    clockRef.current.pause(performance.now());
    teardownStream();
    recorderRef.current = null;
    setActiveRecordingId(null);
    setState('idle');
    setElapsedMs(0);
  }, [state, teardownStream]);

  const clockMs = useCallback(() => clockRef.current.now(performance.now()), []);

  return {
    supported: recorderSupported(),
    state,
    elapsedMs,
    activeRecordingId,
    clockMs,
    start,
    pause,
    resume,
    stop,
    discard,
  };
}
