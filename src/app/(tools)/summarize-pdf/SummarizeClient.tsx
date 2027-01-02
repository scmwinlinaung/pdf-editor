'use client';

import { useEffect, useState } from 'react';
import { getTool } from '@/lib/tools';
import { summarizePdfWithMeta, type SummaryMode } from '@/lib/ai/summarizePdfTool';
import { webgpuSupported } from '@/lib/ai/qwen';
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
  const [lastMode, setLastMode] = useState<SummaryMode | null>(null);
  const [webgpuAvailable, setWebgpuAvailable] = useState<boolean | null>(null);

  async function handleRun(ctx: Parameters<typeof summarizePdfWithMeta>[0]) {
    const res = await summarizePdfWithMeta(ctx);
    setLastMode(res.mode);
    return res.files;
  }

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
      {webgpuAvailable === false && (
        <p
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800"
        >
          WebGPU is not available in this browser — using instant extractive mode locally with no AI model download.
          For abstractive AI summaries, open this page in the latest Chrome, Edge, or Safari with WebGPU enabled.
        </p>
      )}
      <p className="text-xs text-slate-500">
        Runs on-device AI with WebGPU when available (~570 MB one-time download, cached in your browser), or falls back
        automatically to instant local extractive summarization with zero download.
      </p>
    </div>
  );

  return (
    <div>
      {lastMode === 'extractive' && (
        <div
          role="status"
          data-summary-mode="extractive"
          className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600"
        >
          Generated with <strong>fast extractive mode</strong> (WebGPU unavailable — zero model download, 100% local).
        </div>
      )}
      <ToolWorkflow
        config={tool}
        run={handleRun}
        options={{ length, format }}
        optionsForm={optionsForm}
        actionLabel="Summarize"
        zipName="summarize-pdf.zip"
      />
      {/* Silent background probe on mount is avoided until a file is chosen — checked lazily via optionsForm? */}
      <WebGpuHint onResult={setWebgpuAvailable} />
    </div>
  );
}

function WebGpuHint({ onResult }: { onResult: (ok: boolean) => void }) {
  useEffect(() => {
    let active = true;
    void webgpuSupported().then((ok) => {
      if (active) onResult(ok);
    });
    return () => {
      active = false;
    };
  }, [onResult]);
  return null;
}
