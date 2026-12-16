'use client';

// useAudioPlayback — blob-URL playback for note recordings. currentTime seek
// works directly on the container (webm/mp4) without full decode. One hidden
// <audio> element lives in the DOM (mounted here) so tests and a11y tools
// can observe it.

import { useCallback, useEffect, useRef, useState } from 'react';
import { getAsset } from '@winlinaung/ink-engine/web';

export interface UseAudioPlayback {
  loadedAssetId: string | null;
  playing: boolean;
  positionMs: number;
  durationMs: number;
  rate: number;
  load(assetId: string): Promise<void>;
  play(fromMs?: number): void;
  pause(): void;
  seek(ms: number): void;
  setRate(rate: number): void;
}

export function useAudioPlayback(): UseAudioPlayback {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [loadedAssetId, setLoadedAssetId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [rate, setRateState] = useState(1);

  // one hidden element for the lifetime of the editor
  useEffect(() => {
    const audio = document.createElement('audio');
    audio.style.display = 'none';
    audio.preload = 'auto';
    document.body.appendChild(audio);
    audioRef.current = audio;
    const onTime = () => setPositionMs(audio.currentTime * 1000);
    const onMeta = () => setDurationMs(Number.isFinite(audio.duration) ? audio.duration * 1000 : 0);
    const onEnd = () => setPlaying(false);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('ended', onEnd);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onMeta);
      audio.removeEventListener('ended', onEnd);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.pause();
      if (audio.src.startsWith('blob:')) URL.revokeObjectURL(audio.src);
      audio.remove();
      audioRef.current = null;
    };
  }, []);

  const load = useCallback(async (assetId: string) => {
    const audio = audioRef.current;
    if (!audio) return;
    const asset = await getAsset(assetId);
    if (!asset) return;
    if (audio.src.startsWith('blob:')) URL.revokeObjectURL(audio.src);
    audio.src = URL.createObjectURL(asset.blob);
    setLoadedAssetId(assetId);
    setPositionMs(0);
  }, []);

  const play = useCallback((fromMs?: number) => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    if (fromMs != null) audio.currentTime = fromMs / 1000;
    void audio.play();
  }, []);

  const pausePlayback = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const seek = useCallback((ms: number) => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    audio.currentTime = ms / 1000;
    setPositionMs(ms);
  }, []);

  const setRate = useCallback((r: number) => {
    const audio = audioRef.current;
    if (audio) audio.playbackRate = r;
    setRateState(r);
  }, []);

  return { loadedAssetId, playing, positionMs, durationMs, rate, load, play, pause: pausePlayback, seek, setRate };
}
