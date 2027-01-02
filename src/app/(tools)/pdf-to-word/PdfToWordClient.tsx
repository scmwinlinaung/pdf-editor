'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { pdfToDocx } from '@/lib/tools/pdfToDocx';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { useLocale } from '@/i18n/LocaleProvider';
import { CONVERT_TOOLS_UI } from '@/i18n/toolUi/convert';

const tool = getTool('pdf-to-word')!;

export function PdfToWordClient() {
  const { locale } = useLocale();
  const ui = CONVERT_TOOLS_UI[locale];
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
        {ui.wordBreaksLabel}
      </label>
      <p className="text-xs text-slate-500">{ui.wordNote}</p>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={pdfToDocx}
      options={{ pageBreaks }}
      optionsForm={optionsForm}
      actionLabel={ui.wordAction}
      zipName="pdf-to-word.zip"
    />
  );
}
