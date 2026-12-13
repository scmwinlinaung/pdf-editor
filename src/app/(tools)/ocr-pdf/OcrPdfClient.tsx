'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { ocrPdf } from '@/lib/tools/ocr';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Radio, Select, TextInput } from '@/components/ui';

const tool = getTool('ocr-pdf')!;

export function OcrPdfClient() {
  const [pages, setPages] = useState('');
  const [dpi, setDpi] = useState(200);
  const [skipTextPages, setSkipTextPages] = useState(true);
  const [output, setOutput] = useState<'both' | 'pdf' | 'txt'>('both');

  const optionsForm = (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Pages that already contain text</legend>
        <Radio
          label="Skip them (recommended)"
          description="Born-digital pages stay exactly as they are — only scanned pages get OCR'd, so text PDFs finish almost instantly"
          checked={skipTextPages}
          onChange={() => setSkipTextPages(true)}
        />
        <Radio
          label="OCR every page"
          description="Re-recognizes the whole document, even pages with an existing text layer"
          checked={!skipTextPages}
          onChange={() => setSkipTextPages(false)}
        />
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Output</legend>
        <Radio
          label="Searchable PDF + text file"
          description="Keeps the scan look with invisible searchable text underneath, plus a plain .txt"
          checked={output === 'both'}
          onChange={() => setOutput('both')}
        />
        <Radio
          label="Searchable PDF only"
          description="Text is embedded invisibly in the file — Ctrl+F and selection just work"
          checked={output === 'pdf'}
          onChange={() => setOutput('pdf')}
        />
        <Radio
          label="Text file only"
          description="Extracts the recognized text as a plain .txt"
          checked={output === 'txt'}
          onChange={() => setOutput('txt')}
        />
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="ocr-dpi">Resolution</Label>
          <Select id="ocr-dpi" value={dpi} onChange={(e) => setDpi(Number(e.target.value))} className="mt-1">
            <option value={150}>150 DPI — fastest</option>
            <option value={200}>200 DPI — recommended</option>
            <option value={300}>300 DPI — most accurate</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="ocr-pages">Pages to OCR</Label>
          <TextInput
            id="ocr-pages"
            value={pages}
            onChange={(e) => setPages(e.target.value)}
            placeholder="All pages — or e.g. 1-3,5"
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
      actionLabel="Run OCR"
      zipName="ocr-pdf.zip"
    />
  );
}
