'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { pdfToSpeech, VOICES } from '@/lib/tools/pdfToSpeech';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Select } from '@/components/ui';

const tool = getTool('pdf-to-speech')!;

const SPEEDS = [0.8, 1, 1.2, 1.5];

export function PdfToSpeechClient() {
  const [voice, setVoice] = useState<string>('af_heart');
  const [speed, setSpeed] = useState(1);

  const optionsForm = (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="tts-voice">Voice</Label>
          <Select id="tts-voice" value={voice} onChange={(e) => setVoice(e.target.value)} className="mt-1">
            {VOICES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="tts-speed">Speaking speed</Label>
          <Select id="tts-speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="mt-1">
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </Select>
        </div>
      </div>
      <p className="text-xs text-slate-500">
        First conversion downloads the voice model once (~90 MB) — your browser caches it afterwards, and
        everything stays on your device.
      </p>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={pdfToSpeech}
      options={{ voice, speed }}
      optionsForm={optionsForm}
      actionLabel="Convert to Speech"
      zipName="pdf-to-speech.zip"
    />
  );
}
