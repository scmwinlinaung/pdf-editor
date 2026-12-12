'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { splitPdf } from '@/lib/tools/split';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Radio, TextInput } from '@/components/ui';

const tool = getTool('split-pdf')!;

export function SplitClient() {
  const [mode, setMode] = useState<'ranges' | 'every'>('ranges');
  const [ranges, setRanges] = useState('1');

  const optionsForm = (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">How should this PDF be split?</legend>
        <Radio
          label="Extract pages"
          description="Get one PDF containing just the pages you pick, e.g. 1-3, 5, 8-10"
          checked={mode === 'ranges'}
          onChange={() => setMode('ranges')}
        />
        <Radio
          label="Split every page"
          description="Get a separate PDF for each page, delivered as a ZIP"
          checked={mode === 'every'}
          onChange={() => setMode('every')}
        />
      </fieldset>
      {mode === 'ranges' && (
        <div>
          <Label htmlFor="ranges">Pages to extract</Label>
          <TextInput
            id="ranges"
            value={ranges}
            onChange={(e) => setRanges(e.target.value)}
            placeholder="e.g. 1-3,5,8-10"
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
      actionLabel="Split PDF"
      zipName="split-pdf.zip"
    />
  );
}
