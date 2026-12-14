'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, RotateCcw, Square, Volume2 } from 'lucide-react';
import { getTool } from '@/lib/tools';
import { speechToPdf, LANGUAGES } from '@/lib/tools/speechToPdf';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Button, Label, Radio, Select } from '@/components/ui';

const tool = getTool('speech-to-pdf')!;

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function extForMimeType(mimeType: string): string {
  if (mimeType.includes('mp4')) return 'm4a';
  if (mimeType.includes('webm')) return 'webm';
  if (mimeType.includes('ogg')) return 'ogg';
  return 'audio';
}

/** Microphone capture card: record → preview → stage as the tool's input file. */
function Recorder({ onRecorded }: { onRecorded: (file: File) => void }) {
  const [state, setState] = useState<'idle' | 'recording' | 'recorded'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearInterval(timerRef.current);
      recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    },
    [],
  );

  function start() {
    setError(null);
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((stream) => {
        const mimeType = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        chunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const type = recorder.mimeType || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type });
          if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
          blobUrlRef.current = URL.createObjectURL(blob);
          setBlobUrl(blobUrlRef.current);
          setState('recorded');
        };
        recorderRef.current = recorder;
        recorder.start();
        setSeconds(0);
        timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
        setState('recording');
      })
      .catch(() => {
        setError('Microphone access was denied — you can upload an audio file instead.');
      });
  }

  function stop() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    recorderRef.current?.stop();
  }

  function useRecording() {
    if (!blobUrlRef.current || !recorderRef.current) return;
    const type = recorderRef.current.mimeType || 'audio/webm';
    const blob = new Blob(chunksRef.current, { type });
    onRecorded(new File([blob], `voice-note.${extForMimeType(type)}`, { type }));
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
        <Mic className="h-4 w-4 text-brand-600" aria-hidden="true" />
        Record your voice
      </h3>
      {state === 'idle' && (
        <div className="mt-3">
          <Button onClick={start}>
            <Mic className="h-4 w-4" aria-hidden="true" />
            Start recording
          </Button>
          <p className="mt-2 text-xs text-slate-500">Or drop an audio file below — the result is the same.</p>
        </div>
      )}
      {state === 'recording' && (
        <div className="mt-3 flex items-center gap-4">
          <span className="flex items-center gap-2 text-sm font-semibold text-red-600" role="status">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
            {formatClock(seconds)}
          </span>
          <Button onClick={stop} variant="secondary">
            <Square className="h-4 w-4" aria-hidden="true" />
            Stop
          </Button>
        </div>
      )}
      {state === 'recorded' && blobUrl && (
        <div className="mt-3 space-y-3">
          <audio controls src={blobUrl} className="w-full" />
          <div className="flex flex-wrap gap-2">
            <Button onClick={useRecording}>
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              Transcribe this recording
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setState('idle');
                setSeconds(0);
                setBlobUrl(null);
              }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Record again
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p className="mt-3 text-sm font-medium text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function SpeechToPdfClient() {
  const [language, setLanguage] = useState('');
  const [output, setOutput] = useState<'both' | 'pdf'>('both');
  const [staged, setStaged] = useState<File | null>(null);
  const [workflowKey, setWorkflowKey] = useState(0);

  const optionsForm = (
    <div className="space-y-4">
      <div>
        <Label htmlFor="asr-language">Language</Label>
        <Select id="asr-language" value={language} onChange={(e) => setLanguage(e.target.value)} className="mt-1">
          {LANGUAGES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </Select>
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Output</legend>
        <Radio
          label="Transcript PDF + text file"
          description="The formatted document, plus a plain .txt for easy editing"
          checked={output === 'both'}
          onChange={() => setOutput('both')}
        />
        <Radio
          label="PDF only"
          description="Just the formatted transcript document"
          checked={output === 'pdf'}
          onChange={() => setOutput('pdf')}
        />
      </fieldset>
      <p className="text-xs text-slate-500">
        First transcription downloads the recognition model once (~40 MB) — your browser caches it afterwards,
        and everything stays on your device.
      </p>
    </div>
  );

  return (
    <div className="space-y-4">
      <Recorder
        onRecorded={(file) => {
          setStaged(file);
          setWorkflowKey((k) => k + 1);
        }}
      />
      <ToolWorkflow
        key={workflowKey}
        config={tool}
        run={speechToPdf}
        options={{ language, output }}
        optionsForm={optionsForm}
        actionLabel="Transcribe"
        zipName="speech-to-pdf.zip"
        initialFiles={staged ? [staged] : undefined}
      />
    </div>
  );
}
