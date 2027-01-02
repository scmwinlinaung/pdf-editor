'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { pdfToImages } from '@/lib/tools/pdfToJpg';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Radio, Select } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { CONVERT_TOOLS_UI } from '@/i18n/toolUi/convert';

const tool = getTool('pdf-to-jpg')!;

export function PdfToJpgClient() {
  const { locale } = useLocale();
  const ui = CONVERT_TOOLS_UI[locale];
  const [format, setFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [dpi, setDpi] = useState<150>(150);

  const optionsForm = (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">{ui.jpgLegend}</legend>
        <Radio label="JPG" description={ui.jpgJpgDesc} checked={format === 'image/jpeg'} onChange={() => setFormat('image/jpeg')} />
        <Radio label="PNG" description={ui.jpgPngDesc} checked={format === 'image/png'} onChange={() => setFormat('image/png')} />
      </fieldset>
      <div>
        <Label htmlFor="dpi">{ui.jpgDpiLabel}</Label>
        <Select id="dpi" value={dpi} onChange={(e) => setDpi(Number(e.target.value) as 150)} className="mt-1">
          <option value={72}>{ui.jpgDpi72}</option>
          <option value={150}>{ui.jpgDpi150}</option>
          <option value={300}>{ui.jpgDpi300}</option>
        </Select>
      </div>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={pdfToImages}
      options={{ format, dpi, quality: 0.9 }}
      optionsForm={optionsForm}
      actionLabel={ui.jpgAction}
      zipName="pdf-images.zip"
    />
  );
}
