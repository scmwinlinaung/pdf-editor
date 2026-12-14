'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_RENDER_WIDTH = 1000;

/**
 * Measure the available wrapper width and render the current page onto the
 * canvas — cancellable and sequence-guarded so overlapping invocations
 * (doc load, page change, resize) never share the canvas.
 */
export function usePageRender(
  doc: import('pdfjs-dist').PDFDocumentProxy | null,
  pageIdx: number,
  zoom: number,
  setLoadError: (message: string | null) => void,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [wrapperW, setWrapperW] = useState(0);
  const [display, setDisplay] = useState<{ w: number; h: number } | null>(null);
  const renderSeqRef = useRef(0);
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);

  // track available width — measured on the flexible container around the page
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.floor(entries[0].contentRect.width);
      setWrapperW(Math.min(w, MAX_RENDER_WIDTH));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const renderPage = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!doc || !canvas || wrapperW <= 0) return;
    const seq = ++renderSeqRef.current;
    try {
      renderTaskRef.current?.cancel();
      const page = await doc.getPage(pageIdx + 1);
      if (seq !== renderSeqRef.current) return;
      const base = page.getViewport({ scale: 1 });
      const cssW = wrapperW * zoom;
      const scale = cssW / base.width;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: scale * dpr });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${Math.round(base.height * scale)}px`;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      renderTaskRef.current?.cancel();
      const task = page.render({ canvas, canvasContext: ctx, viewport });
      renderTaskRef.current = task;
      await task.promise;
      if (seq !== renderSeqRef.current) return;
      setDisplay({ w: cssW, h: Math.round(base.height * scale) });
      page.cleanup();
    } catch (err) {
      const name = (err as { name?: string } | undefined)?.name;
      if (name !== 'RenderingCancelledException' && name !== 'AbortException') {
        setLoadError(err instanceof Error ? err.message : 'Rendering failed');
      }
    }
  }, [doc, pageIdx, wrapperW, zoom, setLoadError]);

  useEffect(() => {
    void renderPage();
  }, [renderPage]);

  return { canvasRef, wrapperRef, wrapperW, display };
}
