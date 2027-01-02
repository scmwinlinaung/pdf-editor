'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, FileArchive, RotateCcw, ShieldCheck } from 'lucide-react';
import type { OutputFile } from '@/lib/tools/types';
import { saveBlob, zipAndSave } from '@/lib/download';
import { formatBytes } from '@/lib/files';
import { Button } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { SHARED_TOOL_UI } from '@/i18n/toolUi/shared';
import { PagePreview } from './PagePreview';

interface ResultPanelProps {
  outputs: OutputFile[];
  zipName: string;
  onReset: () => void;
  resetLabel?: string;
  /** Render a pdf.js preview of the first PDF output (e.g. decrypt restores
   * a file the user otherwise can't see). Off by default — most tools'
   * outputs derive from files the user already sees. */
  previewPdf?: boolean;
}

/** Inline play/pause preview for audio outputs (object URL revoked on unmount). */
function AudioPreview({ blob }: { blob: Blob }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <audio controls preload="metadata" src={url} className="mt-2 w-full" />;
}

/** Inline pdf.js preview (page navigation built in); pdf.js lazy-loads. */
function PdfPreview({ blob, name }: { blob: Blob; name: string }) {
  const { locale } = useLocale();
  const file = useMemo(
    () => new File([blob], name, { type: blob.type || 'application/pdf' }),
    [blob, name],
  );
  return (
    <div className="mt-3" data-testid="pdf-preview">
      <PagePreview file={file} label={SHARED_TOOL_UI[locale].documentPreview} />
    </div>
  );
}

/** Inline text preview with copy — for text outputs like AI summaries.
 * The font stack chains every site script (Latin, Burmese, CJK,
 * Devanagari) so a summary in the document's language renders correctly. */
function TextPreview({ blob }: { blob: Blob }) {
  const { t } = useLocale();
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let alive = true;
    void blob.text().then((value) => {
      if (alive) setText(value);
    });
    return () => {
      alive = false;
    };
  }, [blob]);
  if (!text) return null;
  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <div className="mt-3" data-testid="text-preview">
      <div className="flex justify-end">
        <Button size="md" variant="secondary" onClick={() => void copy()}>
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copied ? t.common.done : t.common.copy}
        </Button>
      </div>
      <pre
        className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700"
        style={{
          fontFamily:
            'var(--font-inter), var(--font-noto-myanmar), var(--font-noto-sc), var(--font-noto-jp), var(--font-noto-devanagari), sans-serif',
        }}
      >
        {text}
      </pre>
    </div>
  );
}

export function ResultPanel({
  outputs,
  zipName,
  onReset,
  resetLabel,
  previewPdf = false,
}: ResultPanelProps) {
  const { t, fmt } = useLocale();
  const [zipping, setZipping] = useState(false);

  async function downloadAll() {
    setZipping(true);
    try {
      await zipAndSave(outputs, zipName);
    } finally {
      setZipping(false);
    }
  }

  const totalSize = outputs.reduce((sum, o) => sum + o.blob.size, 0);
  // Only the first PDF output gets a preview — one document load, and
  // single-output tools (the previewPdf use case) are unaffected either way.
  const pdfIdx = previewPdf
    ? outputs.findIndex((o) => o.blob.type === 'application/pdf' || o.name.toLowerCase().endsWith('.pdf'))
    : -1;

  return (
    <div className="rounded-2xl border border-emerald-200 bg-white p-6">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-bold text-slate-900">{t.common.done}</h2>
          <p className="text-xs text-slate-500">
            {fmt(t.common.resultMeta, { count: outputs.length, size: formatBytes(totalSize) })}
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {outputs.map((o, i) => (
          <li
            key={`${o.name}-${i}`}
            className="rounded-xl border border-slate-200 px-3 py-2.5"
          >
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-slate-800">{o.name}</span>
                <span className="text-xs text-slate-400">{formatBytes(o.blob.size)}</span>
              </span>
              <Button
                size="md"
                onClick={() => saveBlob(o.blob, o.name)}
                className="shrink-0"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {t.common.download}
              </Button>
            </div>
            {o.blob.type.startsWith('audio/') && <AudioPreview blob={o.blob} />}
            {o.blob.type.startsWith('text/') && <TextPreview blob={o.blob} />}
            {i === pdfIdx && <PdfPreview blob={o.blob} name={o.name} />}
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {outputs.length > 1 && (
          <Button size="lg" onClick={downloadAll} disabled={zipping}>
            <FileArchive className="h-4 w-4" aria-hidden="true" />
            {zipping ? t.common.zipping : t.common.downloadAllZip}
          </Button>
        )}
        <Button size="lg" variant="secondary" onClick={onReset}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {resetLabel ?? t.common.processAnother}
        </Button>
      </div>

      <p className="mt-4 flex items-center gap-1.5 text-xs text-emerald-700">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        {t.common.processedOnDevice}
      </p>
    </div>
  );
}
