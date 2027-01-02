'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { pdfToSpeech, VOICES } from '@/lib/tools/pdfToSpeech';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Select } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { AI_TOOLS_UI } from '@/i18n/toolUi/ai';

const tool = getTool('pdf-to-speech')!;

const SPEEDS = [0.8, 1, 1.2, 1.5];

export function PdfToSpeechClient() {
  const { locale } = useLocale();
  const ui = AI_TOOLS_UI[locale];
  const [voice, setVoice] = useState<string>('af_heart');
  const [speed, setSpeed] = useState(1);

  const optionsForm = (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="tts-voice">{ui.ttsVoiceLabel}</Label>
          <Select id="tts-voice" value={voice} onChange={(e) => setVoice(e.target.value)} className="mt-1">
            {VOICES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="tts-speed">{ui.ttsSpeedLabel}</Label>
          <Select id="tts-speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="mt-1">
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </Select>
        </div>
      </div>
      <p className="text-xs text-slate-500">{ui.ttsNote}</p>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={pdfToSpeech}
      options={{ voice, speed }}
      optionsForm={optionsForm}
      actionLabel={ui.ttsAction}
      zipName="pdf-to-speech.zip"
    />
  );
}
