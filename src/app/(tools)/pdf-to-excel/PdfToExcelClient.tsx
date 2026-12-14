'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { pdfToXlsx } from '@/lib/tools/pdfToXlsx';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Select } from '@/components/ui';

const tool = getTool('pdf-to-excel')!;

const LAYOUTS = [
  { id: 'single-sheet', label: 'One sheet (all pages in order)' },
  { id: 'sheet-per-page', label: 'One sheet per PDF page' },
] as const;

export function PdfToExcelClient() {
  const [layout, setLayout] = useState<string>('single-sheet');

  const optionsForm = (
    <div className="space-y-4">
      <div>
        <Label htmlFor="xlsx-layout">Sheet layout</Label>
        <Select id="xlsx-layout" value={layout} onChange={(e) => setLayout(e.target.value)} className="mt-1">
          {LAYOUTS.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </Select>
      </div>
      <p className="text-xs text-slate-500">
        Columns are rebuilt from the text positions on each page and numbers become real number cells —
        scanned pages are skipped and pointed at the OCR tool.
      </p>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={pdfToXlsx}
      options={{ layout }}
      optionsForm={optionsForm}
      actionLabel="Convert to Excel"
      zipName="pdf-to-excel.zip"
    />
  );
}
