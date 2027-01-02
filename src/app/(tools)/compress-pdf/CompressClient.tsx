'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { compressPdf, type CompressMode } from '@/lib/tools/compress';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Radio, TextInput } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { ORGANIZE_TOOLS_UI } from '@/i18n/toolUi/organize';

const tool = getTool('compress-pdf')!;

export function CompressClient() {
  const { locale } = useLocale();
  const ui = ORGANIZE_TOOLS_UI[locale];
  const [mode, setMode] = useState<CompressMode>('balanced');
  const [password, setPassword] = useState('');

  const modes: { value: CompressMode; label: string; description: string }[] = [
    { value: 'lossless', label: ui.compressLosslessLabel, description: ui.compressLosslessDesc },
    { value: 'light', label: ui.compressLightLabel, description: ui.compressLightDesc },
    { value: 'balanced', label: ui.compressBalancedLabel, description: ui.compressBalancedDesc },
    { value: 'strong', label: ui.compressStrongLabel, description: ui.compressStrongDesc },
  ];

  const raster = mode !== 'lossless';

  const optionsForm = (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">{ui.compressLegend}</legend>
        {modes.map((m) => (
          <Radio key={m.value} label={m.label} description={m.description} checked={mode === m.value} onChange={() => setMode(m.value)} />
        ))}
      </fieldset>
      {raster && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {ui.compressRasterWarning}
        </p>
      )}
      <div>
        <Label htmlFor="pw">{ui.compressPasswordLabel}</Label>
        <TextInput
          id="pw"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={ui.compressPasswordPlaceholder}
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
      actionLabel={ui.compressAction}
    />
  );
}
