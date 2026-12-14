'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { pdfToDocx } from '@/lib/tools/pdfToDocx';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';

const tool = getTool('pdf-to-word')!;

export function PdfToWordClient() {
  const [pageBreaks, setPageBreaks] = useState(false);

  const optionsForm = (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={pageBreaks}
          onChange={(e) => setPageBreaks(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 accent-brand-600"
        />
        Start a new Word page at every PDF page boundary
      </label>
      <p className="text-xs text-slate-500">
        Headings, paragraphs, and lists are rebuilt as real, editable text — scanned pages are skipped and
        pointed at the OCR tool.
      </p>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={pdfToDocx}
      options={{ pageBreaks }}
      optionsForm={optionsForm}
      actionLabel="Convert to Word"
      zipName="pdf-to-word.zip"
    />
  );
}
