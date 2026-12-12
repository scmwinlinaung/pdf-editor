'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { jpgToPdf, type PageSizeChoice } from '@/lib/tools/jpgToPdf';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Radio, Range } from '@/components/ui';

const tool = getTool('jpg-to-pdf')!;

export function JpgToPdfClient() {
  const [pageSize, setPageSize] = useState<PageSizeChoice>('A4');
  const [margin, setMargin] = useState(24);

  const optionsForm = (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Page size</legend>
        <Radio label="A4" description="Standard page, image fitted and centered" checked={pageSize === 'A4'} onChange={() => setPageSize('A4')} />
        <Radio label="US Letter" description="Standard page, image fitted and centered" checked={pageSize === 'LETTER'} onChange={() => setPageSize('LETTER')} />
        <Radio label="Fit to image" description="Each page is exactly the size of its image" checked={pageSize === 'FIT'} onChange={() => setPageSize('FIT')} />
      </fieldset>
      {pageSize !== 'FIT' && (
        <div>
          <Label htmlFor="margin">Margin ({margin} pt)</Label>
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
      actionLabel="Convert to PDF"
    />
  );
}
