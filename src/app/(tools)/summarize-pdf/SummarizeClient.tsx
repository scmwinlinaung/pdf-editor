'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { summarizePdf } from '@/lib/ai/summarizePdfTool';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Select } from '@/components/ui';

const tool = getTool('summarize-pdf')!;

const LENGTHS = [
  { id: 'short', label: 'Short (2–3 sentences)' },
  { id: 'medium', label: 'Medium (1–2 paragraphs)' },
  { id: 'detailed', label: 'Detailed (all main points)' },
];
const FORMATS = [
  { id: 'paragraph', label: 'Paragraph' },
  { id: 'bullets', label: 'Bullet points' },
];

export function SummarizeClient() {
  const [length, setLength] = useState<string>('medium');
  const [format, setFormat] = useState<string>('paragraph');

  const optionsForm = (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="sum-length">Summary length</Label>
          <Select id="sum-length" value={length} onChange={(e) => setLength(e.target.value)} className="mt-1">
            {LENGTHS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="sum-format">Format</Label>
          <Select id="sum-format" value={format} onChange={(e) => setFormat(e.target.value)} className="mt-1">
            {FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <p className="text-xs text-slate-500">
        The AI model runs on your device with WebGPU. First use downloads it once (~570 MB); afterwards it is
        cached in your browser. The summary is written in the document&apos;s own language.
      </p>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={summarizePdf}
      options={{ length, format }}
      optionsForm={optionsForm}
      actionLabel="Summarize"
      zipName="summarize-pdf.zip"
    />
  );
}
