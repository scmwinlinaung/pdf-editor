'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { splitPdf } from '@/lib/tools/split';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Radio, TextInput } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { ORGANIZE_TOOLS_UI } from '@/i18n/toolUi/organize';

const tool = getTool('split-pdf')!;

export function SplitClient() {
  const { locale } = useLocale();
  const ui = ORGANIZE_TOOLS_UI[locale];
  const [mode, setMode] = useState<'ranges' | 'every'>('ranges');
  const [ranges, setRanges] = useState('1');

  const optionsForm = (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">{ui.splitLegend}</legend>
        <Radio
          label={ui.splitExtractLabel}
          description={ui.splitExtractDesc}
          checked={mode === 'ranges'}
          onChange={() => setMode('ranges')}
        />
        <Radio
          label={ui.splitEveryLabel}
          description={ui.splitEveryDesc}
          checked={mode === 'every'}
          onChange={() => setMode('every')}
        />
      </fieldset>
      {mode === 'ranges' && (
        <div>
          <Label htmlFor="ranges">{ui.splitRangesLabel}</Label>
          <TextInput
            id="ranges"
            value={ranges}
            onChange={(e) => setRanges(e.target.value)}
            placeholder={ui.splitRangesPlaceholder}
            inputMode="numeric"
            className="mt-1"
          />
        </div>
      )}
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={splitPdf}
      options={{ mode, ranges }}
      optionsForm={optionsForm}
      actionLabel={ui.splitAction}
      zipName="split-pdf.zip"
    />
  );
}
