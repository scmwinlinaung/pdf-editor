'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { compressPdf, type CompressMode } from '@/lib/tools/compress';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Radio, TextInput } from '@/components/ui';

const tool = getTool('compress-pdf')!;

const MODES: { value: CompressMode; label: string; description: string }[] = [
  { value: 'lossless', label: 'Lossless', description: 'Re-save efficiently — text stays selectable, modest size reduction' },
  { value: 'light', label: 'Light', description: '144 DPI raster — near-original look, good reduction' },
  { value: 'balanced', label: 'Balanced', description: '120 DPI raster — much smaller, still crisp on screen' },
  { value: 'strong', label: 'Strong', description: '96 DPI raster — smallest file, best for email limits' },
];

export function CompressClient() {
  const [mode, setMode] = useState<CompressMode>('balanced');
  const [password, setPassword] = useState('');

  const raster = mode !== 'lossless';

  const optionsForm = (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Compression level</legend>
        {MODES.map((m) => (
          <Radio key={m.value} label={m.label} description={m.description} checked={mode === m.value} onChange={() => setMode(m.value)} />
        ))}
      </fieldset>
      {raster && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Raster modes re-render each page as a high-quality image: the result is much smaller but
          text becomes non-selectable and links stop working. Choose Lossless to keep text intact.
        </p>
      )}
      <div>
        <Label htmlFor="pw">Password (only if this PDF is locked)</Label>
        <TextInput
          id="pw"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Leave empty for unprotected PDFs"
          autoComplete="off"
          className="mt-1"
        />
      </div>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={compressPdf}
      options={{ mode, password: password || undefined }}
      optionsForm={optionsForm}
      actionLabel="Compress PDF"
    />
  );
}
