'use client';

import { useEffect, useState } from 'react';
import { getTool } from '@/lib/tools';
import { summarizePdfWithMeta, type SummaryMode } from '@/lib/ai/summarizePdfTool';
import { webgpuSupported } from '@/lib/ai/qwen';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Select } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { AI_TOOLS_UI } from '@/i18n/toolUi/ai';

const tool = getTool('summarize-pdf')!;

export function SummarizeClient() {
  const { locale } = useLocale();
  const ui = AI_TOOLS_UI[locale];
  const [length, setLength] = useState<string>('medium');
  const [format, setFormat] = useState<string>('paragraph');
  const [lastMode, setLastMode] = useState<SummaryMode | null>(null);
  const [webgpuAvailable, setWebgpuAvailable] = useState<boolean | null>(null);

  const lengths = [
    { id: 'short', label: ui.sumLenShort },
    { id: 'medium', label: ui.sumLenMedium },
    { id: 'detailed', label: ui.sumLenDetailed },
  ];
  const formats = [
    { id: 'paragraph', label: ui.sumFmtParagraph },
    { id: 'bullets', label: ui.sumFmtBullets },
  ];

  async function handleRun(ctx: Parameters<typeof summarizePdfWithMeta>[0]) {
    const res = await summarizePdfWithMeta(ctx);
    setLastMode(res.mode);
    return res.files;
  }

  const optionsForm = (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="sum-length">{ui.sumLengthLabel}</Label>
          <Select id="sum-length" value={length} onChange={(e) => setLength(e.target.value)} className="mt-1">
            {lengths.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="sum-format">{ui.sumFormatLabel}</Label>
          <Select id="sum-format" value={format} onChange={(e) => setFormat(e.target.value)} className="mt-1">
            {formats.map((f) => (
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
          {ui.sumNoWebGpu}
        </p>
      )}
      <p className="text-xs text-slate-500">{ui.sumNote}</p>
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
          {ui.sumExtractiveBadgePrefix} <strong>{ui.sumExtractiveBadgeHighlight}</strong> {ui.sumExtractiveBadgeSuffix}
        </div>
      )}
      <ToolWorkflow
        config={tool}
        run={handleRun}
        options={{ length, format }}
        optionsForm={optionsForm}
        actionLabel={ui.sumAction}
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
