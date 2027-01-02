'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { jpgToPdf, type PageSizeChoice } from '@/lib/tools/jpgToPdf';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Radio, Range } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { CONVERT_TOOLS_UI } from '@/i18n/toolUi/convert';

const tool = getTool('jpg-to-pdf')!;

export function JpgToPdfClient() {
  const { locale, fmt } = useLocale();
  const ui = CONVERT_TOOLS_UI[locale];
  const [pageSize, setPageSize] = useState<PageSizeChoice>('A4');
  const [margin, setMargin] = useState(24);

  const optionsForm = (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">{ui.img2pdfLegend}</legend>
        <Radio label={ui.img2pdfA4Label} description={ui.img2pdfStandardDesc} checked={pageSize === 'A4'} onChange={() => setPageSize('A4')} />
        <Radio label={ui.img2pdfLetterLabel} description={ui.img2pdfStandardDesc} checked={pageSize === 'LETTER'} onChange={() => setPageSize('LETTER')} />
        <Radio label={ui.img2pdfFitLabel} description={ui.img2pdfFitDesc} checked={pageSize === 'FIT'} onChange={() => setPageSize('FIT')} />
      </fieldset>
      {pageSize !== 'FIT' && (
        <div>
          <Label htmlFor="margin">{fmt(ui.img2pdfMarginLabel, { margin })}</Label>
          <Range id="margin" min={0} max={72} step={4} value={margin} onChange={(e) => setMargin(Number(e.target.value))} className="mt-2" />
        </div>
      )}
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={jpgToPdf}
      options={{ pageSize, margin }}
      optionsForm={optionsForm}
      actionLabel={ui.img2pdfAction}
    />
  );
}
