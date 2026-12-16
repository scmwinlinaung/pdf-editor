'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  parseVoiceCommand,
  resolveFeedback,
  type VoiceCommandMatch,
} from '@/lib/voice/commands';

export type VoiceState = 'idle' | 'requesting-mic' | 'recording' | 'loading-model' | 'transcribing';

export interface VoiceFeedback {
  kind: 'ok' | 'error';
  message: string;
}

export interface VoiceAssistant {
  supported: boolean;
  state: VoiceState;
  /** 0…1 while the (one-time) model download runs */
  modelFrac: number;
  /** seconds of the current recording */
  elapsed: number;
  feedback: VoiceFeedback | null;
  helpOpen: boolean;
  setHelpOpen: (open: boolean) => void;
  /** click the mic button — starts recording or finishes the burst */
  toggle: () => void;
  dismissFeedback: () => void;
  /** surfacing feedback directly (e2e/debug dispatch path renders the same panel) */
  setFeedback: (feedback: VoiceFeedback | null) => void;
}

function pickRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  if (MediaRecorder.isTypeSupported('audio/webm')) return 'audio/webm';
  if (MediaRecorder.isTypeSupported('audio/mp4')) return 'audio/mp4';
  return undefined;
}

/**
 * Push-to-talk voice assistant for the editor: mic burst → self-hosted
 * Whisper → command grammar → editor action. The ~40 MB model downloads once
 * (fully from this origin) and is cached by the browser afterwards.
 * All state is local — the editor unmounts between app phases.
 */
export function useVoiceAssistant(
  dispatch: (match: VoiceCommandMatch | null, transcript: string) => string | null | Promise<string | null>,
): VoiceAssistant {
  const [state, setState] = useState<VoiceState>('idle');
  const [modelFrac, setModelFrac] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [feedback, setFeedback] = useState<VoiceFeedback | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [supported] = useState(
    () =>
      typeof navigator !== 'undefined' &&
      !!navigator.mediaDevices?.getUserMedia &&
      typeof window !== 'undefined' &&
      typeof window.MediaRecorder !== 'undefined',
  );

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const busyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    recorderRef.current?.state === 'recording' && recorderRef.current.stop();
    stopTracks();
  }, [stopTracks]);

  const processBurst = useCallback(async () => {
    const blob = new Blob(chunksRef.current, { type: recorderRef.current?.mimeType || 'audio/webm' });
    chunksRef.current = [];
    try {
      const { decodeTo16kMono } = await import('@/lib/tools/speechToPdf');
      const { pcm, duration } = await decodeTo16kMono(await blob.arrayBuffer(), () => {});
      if (duration < 0.4) {
        setFeedback({ kind: 'error', message: 'No speech detected — click the mic, say a command, then click it again.' });
        return;
      }
      // heavy transformers graph loads lazily; cached by the browser afterwards
      const { getWhisper, transcribe } = await import('@/lib/asr/whisper');
      setState((s) => (s === 'idle' ? s : 'loading-model'));
      const pipe = await getWhisper(({ frac }) => setModelFrac(frac));
      setState((s) => (s === 'idle' ? s : 'transcribing'));
      const text = await transcribe(pipe, pcm, 'en');
      const match = parseVoiceCommand(text);
      // transcript is passed even for unknown speech: the editor may act on it
      // (dictation into the field being edited) and return a feedback message
      const actionMessage = await dispatchRef.current(match, text);
      setFeedback({
        kind: actionMessage !== null ? 'ok' : 'error',
        message: resolveFeedback(text, match, actionMessage),
      });
      if (match?.id === 'help') setHelpOpen(true);
    } catch (err) {
      const denied = err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'NotFoundError');
      setFeedback({
        kind: 'error',
        message: denied
          ? 'Microphone access was blocked — allow it in your browser to use voice commands.'
          : 'The voice assistant hit a problem — try again in a moment.',
      });
    } finally {
      stopTracks();
      busyRef.current = false;
      setState('idle');
      setElapsed(0);
    }
  }, [stopTracks]);

  const toggle = useCallback(() => {
    if (!supported || busyRef.current) return;
    setFeedback(null);
    if (state === 'recording' && recorderRef.current) {
      busyRef.current = true;
      recorderRef.current.stop(); // onstop drives processBurst
      return;
    }
    if (state !== 'idle') return;
    busyRef.current = true;
    setState('requesting-mic');
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        streamRef.current = stream;
        const mime = pickRecorderMime();
        const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
        recorderRef.current = recorder;
        chunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          setState('transcribing');
          setModelFrac(0);
          void processBurst();
        };
        recorder.start();
        setElapsed(0);
        timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
        setState('recording');
        busyRef.current = false;
      })
      .catch(() => {
        stopTracks();
        busyRef.current = false;
        setState('idle');
        setFeedback({ kind: 'error', message: 'Microphone access was blocked — allow it in your browser to use voice commands.' });
      });
  }, [supported, state, processBurst, stopTracks]);

  const dismissFeedback = useCallback(() => setFeedback(null), []);

  return { supported, state, modelFrac, elapsed, feedback, helpOpen, setHelpOpen, toggle, dismissFeedback, setFeedback };
}
