'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  PenLine,
  Trash2,
  Type,
} from 'lucide-react';
import { getPdfJs } from '@/lib/pdf/pdfjs';
import { fileToUint8Array } from '@/lib/files';
import type { EditorItem } from '@/lib/tools/annotate';
import { SignaturePad } from './SignaturePad';
import { Button, Range } from '@/components/ui';

interface PdfEditorProps {
  file: File;
  mode: 'sign' | 'edit';
  items: EditorItem[];
  onChange: (items: EditorItem[]) => void;
}

const TEXT_COLORS = ['#111827', '#dc2626', '#1d4ed8', '#059669'];
const COVER_COLORS = ['#ffffff', '#fff7ed', '#fef9c3'];
const MAX_RENDER_WIDTH = 800;

let idCounter = 0;
const nextId = () => `item-${Date.now()}-${idCounter++}`;

/**
 * The shared page editor for Sign and Edit: renders one page at a time with a
 * draggable overlay of text/image items, then the tool burns them into the
 * PDF on download via lib/tools/annotate.ts.
 */
export function PdfEditor({ file, mode, items, onChange }: PdfEditorProps) {
  const [numPages, setNumPages] = useState(0);
  const [pageIdx, setPageIdx] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [display, setDisplay] = useState<{ w: number; h: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placingId, setPlacingId] = useState<string | null>(null);
  const [signPadOpen, setSignPadOpen] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  // doc in state (not just a ref) so loading completion triggers re-render
  const [doc, setDoc] = useState<import('pdfjs-dist').PDFDocumentProxy | null>(null);
  const [wrapperW, setWrapperW] = useState(0);

  // track available width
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

  // load document
  useEffect(() => {
    let cancelled = false;
    let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;
    (async () => {
      try {
        const pdfjs = await getPdfJs();
        const data = await fileToUint8Array(file);
        loadingTask = pdfjs.getDocument({ data });
        const loaded = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        setDoc(loaded);
        setNumPages(loaded.numPages);
        setPageIdx(0);
        setLoadError(null);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Could not open this PDF');
        }
      }
    })();
    return () => {
      cancelled = true;
      void loadingTask?.destroy();
      setDoc(null);
    };
  }, [file]);

  // render current page (re-runs when doc loads, page changes, or width changes)
  const renderPage = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!doc || !canvas || wrapperW <= 0) return;
    try {
      const page = await doc.getPage(pageIdx + 1);
      const base = page.getViewport({ scale: 1 });
      const cssW = wrapperW;
      const scale = cssW / base.width;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: scale * dpr });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${Math.round(base.height * scale)}px`;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      setDisplay({ w: cssW, h: Math.round(base.height * scale) });
      page.cleanup();
    } catch (err) {
      const name = (err as { name?: string } | undefined)?.name;
      if (name !== 'RenderingCancelledException' && name !== 'AbortException') {
        setLoadError(err instanceof Error ? err.message : 'Rendering failed');
      }
    }
  }, [doc, pageIdx, wrapperW]);

  useEffect(() => {
    void renderPage();
  }, [renderPage]);

  const pageItems = items.filter((it) => it.pageIndex === pageIdx);

  function updateItem(id: string, patch: Partial<EditorItem>) {
    onChange(items.map((it) => (it.id === id ? ({ ...it, ...patch } as EditorItem) : it)));
  }

  function removeItem(id: string) {
    onChange(items.filter((it) => it.id !== id));
    setSelectedId(null);
  }

  // --- drag & resize (pointer events, positions in fractions) ---
  const dragRef = useRef<{
    id: string;
    kind: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    aspect: number;
  } | null>(null);

  function onItemPointerDown(e: React.PointerEvent, item: EditorItem, kind: 'move' | 'resize') {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      id: item.id,
      kind,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.xFrac,
      origY: item.yFrac,
      origW: item.type === 'image' ? item.wFrac : 0,
      aspect: item.type === 'image' ? item.aspect : 1,
    };
    setSelectedId(item.id);
  }

  function onOverlayPointerMove(e: React.PointerEvent) {
    const drag = dragRef.current;
    if (!drag || !display) return;
    if (drag.kind === 'move') {
      const dx = (e.clientX - drag.startX) / display.w;
      const dy = (e.clientY - drag.startY) / display.h;
      updateItem(drag.id, {
        xFrac: Math.min(Math.max(drag.origX + dx, 0), 0.98),
        yFrac: Math.min(Math.max(drag.origY + dy, 0), 0.98),
      });
    } else {
      const dx = (e.clientX - drag.startX) / display.w;
      updateItem(drag.id, {
        wFrac: Math.min(Math.max(drag.origW + dx, 0.04), 1),
      });
    }
  }

  function onOverlayPointerUp() {
    dragRef.current = null;
  }

  // --- item factories ---
  function addText() {
    const item: EditorItem = {
      id: nextId(),
      type: 'text',
      pageIndex: pageIdx,
      xFrac: 0.35,
      yFrac: 0.4,
      text: 'Double-click to edit',
      fontSizeFrac: 0.03,
      color: '#111827',
    };
    onChange([...items, item]);
    setSelectedId(item.id);
    setPlacingId(item.id);
  }

  function addImageFile(imageFile: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const item: EditorItem = {
          id: nextId(),
          type: 'image',
          pageIndex: pageIdx,
          xFrac: 0.3,
          yFrac: 0.4,
          wFrac: 0.4,
          aspect: img.naturalHeight / Math.max(img.naturalWidth, 1),
          src,
        };
        onChange([...items, item]);
        setSelectedId(item.id);
        setPlacingId(item.id);
      };
      img.src = src;
    };
    reader.readAsDataURL(imageFile);
  }

  function insertSignature(dataUrl: string) {
    setSignPadOpen(false);
    const img = new Image();
    img.onload = () => {
      const item: EditorItem = {
        id: nextId(),
        type: 'image',
        pageIndex: pageIdx,
        xFrac: 0.3,
        yFrac: 0.55,
        wFrac: 0.4,
        aspect: img.naturalHeight / Math.max(img.naturalWidth, 1),
        src: dataUrl,
      };
      onChange([...items, item]);
      setSelectedId(item.id);
      setPlacingId(item.id);
    };
    img.src = dataUrl;
  }

  /** Tap-to-place: the next tap on the page drops the pending item there. */
  function onCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (placingId && display) {
      const rect = e.currentTarget.getBoundingClientRect();
      const xFrac = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 0.98);
      const yFrac = Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 0.98);
      const pending = items.find((it) => it.id === placingId);
      if (pending?.type === 'text') {
        updateItem(placingId, { xFrac, yFrac: Math.max(yFrac, 0) });
      } else {
        // center the image horizontally on the tap point
        const wFrac = pending?.type === 'image' ? pending.wFrac : 0.4;
        updateItem(placingId, {
          xFrac: Math.min(Math.max(xFrac - wFrac / 2, 0), 1 - wFrac),
          yFrac: Math.max(yFrac, 0),
        });
      }
      setPlacingId(null);
      return;
    }
    setSelectedId(null);
  }

  // delete key removes selection; escape cancels placing
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape' && placingId) {
        setPlacingId(null);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        removeItem(selectedId);
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, placingId, items]);

  const selected = items.find((it) => it.id === selectedId) ?? null;

  if (loadError) {
    return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{loadError}</p>;
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex items-center gap-2">
          {mode === 'sign' ? (
            <Button size="md" onClick={() => setSignPadOpen(true)}>
              <PenLine className="h-4 w-4" aria-hidden="true" />
              Add signature
            </Button>
          ) : (
            <>
              <Button size="md" variant="secondary" onClick={addText}>
                <Type className="h-4 w-4" aria-hidden="true" />
                Add text
              </Button>
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-300 transition-colors hover:bg-slate-50">
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
                Add image
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) addImageFile(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </>
          )}
        </div>
        {/* page nav */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
            disabled={pageIdx === 0}
            aria-label="Previous page"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-24 text-center text-sm font-medium text-slate-600">
            {numPages > 0 ? `Page ${pageIdx + 1} of ${numPages}` : 'Loading…'}
          </span>
          <button
            type="button"
            onClick={() => setPageIdx((p) => Math.min(numPages - 1, p + 1))}
            disabled={pageIdx >= numPages - 1}
            aria-label="Next page"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Placing hint */}
      {placingId && (
        <p
          className="flex items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-medium text-brand-800"
          role="status"
        >
          <span>
            Tap anywhere on the page to place your {mode === 'sign' ? 'signature' : 'item'} — or
            drag it directly.
          </span>
          <button
            type="button"
            onClick={() => setPlacingId(null)}
            className="shrink-0 text-xs font-semibold text-brand-600 hover:underline"
          >
            Cancel
          </button>
        </p>
      )}

      {/* Page + overlay */}
      <div ref={wrapperRef} className="relative mx-auto w-fit max-w-full" onPointerMove={onOverlayPointerMove} onPointerUp={onOverlayPointerUp}>
        <canvas
          ref={canvasRef}
          className={`block rounded-lg border bg-white shadow-sm ${placingId ? 'cursor-crosshair border-brand-400' : 'border-slate-200'}`}
          onClick={onCanvasClick}
        />
        {display &&
          pageItems.map((item) => (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onPointerDown={(e) => onItemPointerDown(e, item, 'move')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setSelectedId(item.id);
              }}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedId(item.id);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (item.type === 'text') setSelectedId(item.id);
              }}
              className={`absolute cursor-move select-none touch-none ${
                placingId === item.id
                  ? 'outline-2 outline-dashed outline-brand-500 opacity-80'
                  : selectedId === item.id
                    ? 'outline-2 outline-brand-500'
                    : ''
              }`}
              style={
                item.type === 'text'
                  ? {
                      left: `${item.xFrac * 100}%`,
                      top: `${item.yFrac * 100}%`,
                      fontSize: `${item.fontSizeFrac * display.w}px`,
                      color: item.color,
                      lineHeight: 1.25,
                      whiteSpace: 'pre-wrap',
                      maxWidth: '60%',
                      backgroundColor: item.backgroundColor,
                      padding: item.backgroundColor ? '2px 3px' : undefined,
                    }
                  : {
                      left: `${item.xFrac * 100}%`,
                      top: `${item.yFrac * 100}%`,
                      width: `${item.wFrac * 100}%`,
                    }
              }
            >
              {item.type === 'image' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.src} alt="Placed item" className="pointer-events-none w-full" draggable={false} />
              ) : (
                <span className="pointer-events-none">{item.text}</span>
              )}
              {item.type === 'image' && selectedId === item.id && (
                <span
                  role="button"
                  aria-label="Resize"
                  tabIndex={0}
                  onPointerDown={(e) => onItemPointerDown(e, item, 'resize')}
                  className="absolute -bottom-2 -right-2 h-5 w-5 cursor-se-resize rounded-full border-2 border-white bg-brand-600 shadow"
                />
              )}
            </div>
          ))}
      </div>

      {/* Selected text item editor */}
      {selected?.type === 'text' && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-slate-700">Edit text</p>
            <Button size="md" variant="ghost" onClick={() => removeItem(selected.id)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Remove
            </Button>
          </div>
          <textarea
            value={selected.text}
            onChange={(e) => updateItem(selected.id, { text: e.target.value })}
            rows={2}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-2 focus:outline-brand-500/40"
            aria-label="Text content"
          />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Size ({Math.round(selected.fontSizeFrac * 1000) / 10}% of width)</p>
              <Range
                min={0.015}
                max={0.09}
                step={0.005}
                value={selected.fontSizeFrac}
                onChange={(e) => updateItem(selected.id, { fontSizeFrac: Number(e.target.value) })}
                aria-label="Text size"
              />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Color</p>
              <div className="mt-1.5 flex gap-2">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Text color ${c}`}
                    aria-pressed={selected.color === c}
                    onClick={() => updateItem(selected.id, { color: c })}
                    className={`h-7 w-7 rounded-full ring-2 ring-offset-2 transition-all ${selected.color === c ? 'ring-brand-600' : 'ring-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xs font-medium text-slate-500">Cover behind text (white-out old text, then retype)</p>
            <div className="mt-1.5 flex gap-2">
              <button
                type="button"
                aria-pressed={!selected.backgroundColor}
                onClick={() => updateItem(selected.id, { backgroundColor: undefined })}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${!selected.backgroundColor ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-600 ring-slate-300'}`}
              >
                None
              </button>
              {COVER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Cover color ${c}`}
                  aria-pressed={selected.backgroundColor === c}
                  onClick={() => updateItem(selected.id, { backgroundColor: c })}
                  className={`h-7 w-7 rounded-full border border-slate-300 ring-2 ring-offset-2 transition-all ${selected.backgroundColor === c ? 'ring-brand-600' : 'ring-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Selected image hint */}
      {selected?.type === 'image' && (
        <p className="rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
          Drag to move · use the blue handle to resize · press Delete to remove.
        </p>
      )}

      {signPadOpen && <SignaturePad onInsert={insertSignature} onClose={() => setSignPadOpen(false)} />}
    </div>
  );
}
