'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { pdfToXlsx } from '@/lib/tools/pdfToXlsx';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Select } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { CONVERT_TOOLS_UI } from '@/i18n/toolUi/convert';

const tool = getTool('pdf-to-excel')!;

export function PdfToExcelClient() {
  const { locale } = useLocale();
  const ui = CONVERT_TOOLS_UI[locale];
  const [layout, setLayout] = useState<string>('single-sheet');

  const layouts = [
    { id: 'single-sheet', label: ui.excelSingleSheet },
    { id: 'sheet-per-page', label: ui.excelSheetPerPage },
  ] as const;

  const optionsForm = (
    <div className="space-y-4">
      <div>
        <Label htmlFor="xlsx-layout">{ui.excelLayoutLabel}</Label>
        <Select id="xlsx-layout" value={layout} onChange={(e) => setLayout(e.target.value)} className="mt-1">
          {layouts.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </Select>
      </div>
      <p className="text-xs text-slate-500">{ui.excelNote}</p>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={pdfToXlsx}
      options={{ layout }}
      optionsForm={optionsForm}
      actionLabel={ui.excelAction}
      zipName="pdf-to-excel.zip"
    />
  );
}
