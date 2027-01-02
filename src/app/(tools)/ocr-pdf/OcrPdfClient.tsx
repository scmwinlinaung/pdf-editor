'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { ocrPdf } from '@/lib/tools/ocr';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Radio, Select, TextInput } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { CONVERT_TOOLS_UI } from '@/i18n/toolUi/convert';

const tool = getTool('ocr-pdf')!;

export function OcrPdfClient() {
  const { locale } = useLocale();
  const ui = CONVERT_TOOLS_UI[locale];
  const [pages, setPages] = useState('');
  const [dpi, setDpi] = useState(200);
  const [skipTextPages, setSkipTextPages] = useState(true);
  const [output, setOutput] = useState<'both' | 'pdf' | 'txt'>('both');

  const optionsForm = (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">{ui.ocrExistingLegend}</legend>
        <Radio
          label={ui.ocrSkipLabel}
          description={ui.ocrSkipDesc}
          checked={skipTextPages}
          onChange={() => setSkipTextPages(true)}
        />
        <Radio
          label={ui.ocrAllLabel}
          description={ui.ocrAllDesc}
          checked={!skipTextPages}
          onChange={() => setSkipTextPages(false)}
        />
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">{ui.ocrOutputLegend}</legend>
        <Radio
          label={ui.ocrOutBothLabel}
          description={ui.ocrOutBothDesc}
          checked={output === 'both'}
          onChange={() => setOutput('both')}
        />
        <Radio
          label={ui.ocrOutPdfLabel}
          description={ui.ocrOutPdfDesc}
          checked={output === 'pdf'}
          onChange={() => setOutput('pdf')}
        />
        <Radio
          label={ui.ocrOutTxtLabel}
          description={ui.ocrOutTxtDesc}
          checked={output === 'txt'}
          onChange={() => setOutput('txt')}
        />
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="ocr-dpi">{ui.ocrDpiLabel}</Label>
          <Select id="ocr-dpi" value={dpi} onChange={(e) => setDpi(Number(e.target.value))} className="mt-1">
            <option value={150}>{ui.ocrDpi150}</option>
            <option value={200}>{ui.ocrDpi200}</option>
            <option value={300}>{ui.ocrDpi300}</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="ocr-pages">{ui.ocrPagesLabel}</Label>
          <TextInput
            id="ocr-pages"
            value={pages}
            onChange={(e) => setPages(e.target.value)}
            placeholder={ui.ocrPagesPlaceholder}
            inputMode="numeric"
            className="mt-1"
          />
        </div>
      </div>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={ocrPdf}
      options={{ pages, dpi, skipTextPages, output }}
      optionsForm={optionsForm}
      actionLabel={ui.ocrAction}
      zipName="ocr-pdf.zip"
    />
  );
}
