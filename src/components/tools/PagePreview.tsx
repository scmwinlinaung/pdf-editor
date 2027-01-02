'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getPdfJs } from '@/lib/pdf/pdfjs';
import { fileToUint8Array } from '@/lib/files';
import { useLocale } from '@/i18n/LocaleProvider';
import { SHARED_TOOL_UI } from '@/i18n/toolUi/shared';

const MAX_PREVIEW_WIDTH = 700;

export interface PagePreviewOverlayInfo {
  /** 0-based index of the displayed page */
  pageIndex: number;
  /** total pages in the document */
  numPages: number;
  /** CSS px per PDF point */
  scale: number;
  /** page size in PDF points */
  pageW: number;
  pageH: number;
  /** rendered CSS px size of the canvas */
  cssW: number;
  cssH: number;
}

interface PagePreviewProps {
  file: File;
  /** Slot rendered over the page, in CSS px of the canvas box. */
  renderOverlay?: (info: PagePreviewOverlayInfo) => React.ReactNode;
  /** Accessible label for the preview region. */
  label?: string;
}

/**
 * Single-page pdf.js preview with a live overlay slot and page navigation —
 * a lightweight cousin of the editor's full workspace, for tool option forms.
 */
export function PagePreview({ file, renderOverlay, label }: PagePreviewProps) {
  const { locale } = useLocale();
  const shared = SHARED_TOOL_UI[locale];
  const effectiveLabel = label ?? shared.pagePreview;
  const [doc, setDoc] = useState<import('pdfjs-dist').PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageIdx, setPageIdx] = useState(0);
  const [display, setDisplay] = useState<{ w: number; h: number } | null>(null);
  const [pagePt, setPagePt] = useState<{ w: number; h: number } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [wrapperW, setWrapperW] = useState(0);
  const renderSeqRef = useRef(0);
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      setWrapperW(Math.floor(entries[0].contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;
    (async () => {
      try {
        const pdfjs = await getPdfJs();
        loadingTask = pdfjs.getDocument({ data: await fileToUint8Array(file) });
        const loaded = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        setDoc(loaded);
        setNumPages(loaded.numPages);
        setPageIdx(0);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : shared.previewUnavailable);
      }
    })();
    return () => {
      cancelled = true;
      void loadingTask?.destroy();
      setDoc(null);
    };
  }, [file]);

  const renderPage = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!doc || !canvas || wrapperW <= 0) return;
    const seq = ++renderSeqRef.current;
    try {
      renderTaskRef.current?.cancel();
      const page = await doc.getPage(pageIdx + 1);
      if (seq !== renderSeqRef.current) return;
      const base = page.getViewport({ scale: 1 });
      const cssW = Math.min(wrapperW, MAX_PREVIEW_WIDTH);
      const scale = cssW / base.width;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: scale * dpr });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${Math.round(base.height * scale)}px`;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const task = page.render({ canvas, canvasContext: ctx, viewport });
      renderTaskRef.current = task;
      await task.promise;
      if (seq !== renderSeqRef.current) return;
      setDisplay({ w: cssW, h: Math.round(base.height * scale) });
      setPagePt({ w: base.width, h: base.height });
      page.cleanup();
    } catch (err) {
      const name = (err as { name?: string } | undefined)?.name;
      if (name !== 'RenderingCancelledException' && name !== 'AbortException') {
        setLoadError(err instanceof Error ? err.message : shared.previewFailed);
      }
    }
  }, [doc, pageIdx, wrapperW, shared.previewFailed]);

  useEffect(() => {
    void renderPage();
  }, [renderPage]);

  if (loadError) {
    return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{loadError}</p>;
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div
        ref={wrapperRef}
        aria-label={effectiveLabel}
        className="flex min-h-64 items-start justify-center overflow-auto rounded-xl bg-slate-700/40 p-3"
      >
        <div className="relative w-fit">
          <canvas ref={canvasRef} className="block rounded-lg border border-slate-200 bg-white shadow-sm" />
          {display &&
            doc &&
            pagePt &&
            renderOverlay?.({
              pageIndex: pageIdx,
              numPages,
              scale: display.w / pagePt.w,
              pageW: pagePt.w,
              pageH: pagePt.h,
              cssW: display.w,
              cssH: display.h,
            })}
        </div>
      </div>
      {numPages > 1 && (
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
            disabled={pageIdx === 0}
            aria-label={shared.prevPage}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-16 text-center text-xs font-medium text-slate-600">
            {pageIdx + 1} / {numPages}
          </span>
          <button
            type="button"
            onClick={() => setPageIdx((p) => Math.min(numPages - 1, p + 1))}
            disabled={pageIdx >= numPages - 1}
            aria-label={shared.nextPage}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
