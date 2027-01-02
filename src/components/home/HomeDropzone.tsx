'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Lock, UploadCloud, X } from 'lucide-react';
import { getTool } from '@/lib/tools';
import { setPendingFiles } from '@/lib/pendingFiles';
import { ToolIcon } from '@/components/layout/ToolIcon';
import { useLocale } from '@/i18n/LocaleProvider';

// Tools a dropped PDF can be sent to from the homepage (single-PDF tools).
const HANDOFF_SLUGS = [
  'edit-pdf',
  'fill-pdf-forms',
  'ocr-pdf',
  'sign-pdf',
  'organize-pdf',
  'compress-pdf',
  'split-pdf',
  'watermark-pdf',
  'page-numbers',
  'protect-pdf',
  'unlock-pdf',
  'pdf-to-jpg',
];

export function HomeDropzone() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { t, toolText, localePath } = useLocale();

  const acceptFile = useCallback((f: File) => {
    setError(null);
    if (!f.name.toLowerCase().endsWith('.pdf')) {
      setError(t.homeDropzone.notPdf);
      return;
    }
    setFile(f);
  }, [t]);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const f = e.dataTransfer.files?.[0];
      if (f) acceptFile(f);
    },
    [acceptFile],
  );

  function chooseTool(slug: string) {
    if (file) setPendingFiles([file]);
    router.push(localePath(`/${slug}/`));
  }

  function closeModal() {
    setFile(null);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') closeModal();
    }
    if (file) {
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }
  }, [file]);

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-label={t.homeDropzone.aria}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`mx-auto mt-10 flex max-w-xl cursor-pointer flex-col items-center rounded-3xl border-2 border-dashed px-8 py-12 text-center transition-colors ${
          dragging ? 'border-brand-500 bg-brand-50' : 'border-slate-300 bg-white hover:border-brand-400 hover:bg-brand-50/40'
        }`}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/25">
          <UploadCloud className="h-7 w-7" aria-hidden="true" />
        </span>
        <p className="mt-4 text-base font-bold text-slate-900">
          {t.homeDropzone.title}
        </p>
        <p className="mt-1 text-sm text-slate-500">
          {t.homeDropzone.meta}
        </p>
        {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) acceptFile(f);
            e.target.value = '';
          }}
        />
      </div>

      {file && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50" onClick={closeModal} aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.homeDropzone.chooseTool}
            className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={closeModal}
              aria-label={t.homeDropzone.close}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">{file.name}</p>
                <p className="text-xs text-slate-500">{t.homeDropzone.chooseWhat}</p>
              </div>
            </div>
            <div className="mt-5 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto">
              {HANDOFF_SLUGS.map((slug) => {
                const tool = getTool(slug);
                if (!tool) return null;
                const loc = toolText(slug, tool);
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => chooseTool(slug)}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 text-left hover:border-brand-400 hover:bg-brand-50"
                  >
                    <span className="text-brand-600">
                      <ToolIcon icon={tool.icon} className="h-4.5 w-4.5" />
                    </span>
                    <span className="text-sm font-semibold text-slate-800">{loc.name}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-emerald-700">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              {t.homeDropzone.staysOnDevice}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              {t.homeDropzone.combinePrompt}{' '}
              <Link href={localePath('/merge-pdf/')} className="font-medium text-brand-600 hover:underline">
                {t.homeDropzone.goToMerge}
              </Link>
            </p>
          </div>
        </div>
      )}
    </>
  );
}
