'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eraser,
  Image as ImageIcon,
  Move,
  MousePointerClick,
  PenLine,
  Redo2,
  Trash2,
  Type,
  Undo2,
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
  /** Toolbar Done button (pdfmaster-style). */
  onDone?: () => void;
  doneDisabled?: boolean;
  doneLabel?: string;
}

const TEXT_COLORS = ['#111827', '#dc2626', '#1d4ed8', '#059669'];
const COVER_COLORS = ['#ffffff', '#fff7ed', '#fef9c3'];
const RECT_COLORS = ['#ffffff', '#fef9c3', '#fecaca'];
const MAX_RENDER_WIDTH = 1000;
const THUMB_WIDTH = 96;
const MAX_THUMBS = 40;

let idCounter = 0;
const nextId = () => `item-${Date.now()}-${idCounter++}`;

interface TextSpan {
  str: string;
  xFrac: number;
  yFrac: number;
  hFrac: number;
  wFrac: number;
  fontSizeFrac: number;
}

/**
 * pdfmaster-style editor: comprehensive toolbar, page thumbnail sidebar,
 * rendered canvas with draggable/resizable items, click-to-edit existing
 * text (pdf.js text layer), white-out boxes, undo/redo, inline text editing.
 */
export function PdfEditor({ file, mode, items, onChange, onDone, doneDisabled = false, doneLabel = 'Done' }: PdfEditorProps) {
  const [doc, setDoc] = useState<import('pdfjs-dist').PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageIdx, setPageIdx] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [display, setDisplay] = useState<{ w: number; h: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placingId, setPlacingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [signPadOpen, setSignPadOpen] = useState(false);
  const [tool, setTool] = useState<'move' | 'edittext'>('move');
  const [textSpans, setTextSpans] = useState<TextSpan[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [wrapperW, setWrapperW] = useState(0);

  // undo/redo history
  const pastRef = useRef<EditorItem[][]>([]);
  const futureRef = useRef<EditorItem[][]>([]);
  const [, setHistV] = useState(0);
  const bumpHist = () => setHistV((v) => v + 1);

  /** Push current items onto the undo stack and apply the next state. */
  function commit(next: EditorItem[]) {
    pastRef.current = [...pastRef.current.slice(-49), items];
    futureRef.current = [];
    onChange(next);
    bumpHist();
  }

  /** Snapshot before a continuous gesture (drag, typing). */
  function snapshot() {
    pastRef.current = [...pastRef.current.slice(-49), items];
    futureRef.current = [];
    bumpHist();
  }

  function undo() {
    const prev = pastRef.current.pop();
    if (!prev) return;
    futureRef.current = [...futureRef.current, items];
    onChange(prev);
    setEditingId(null);
    bumpHist();
  }

  function redo() {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current = [...pastRef.current, items];
    onChange(next);
    bumpHist();
  }

  function updateItem(id: string, patch: Partial<EditorItem>) {
    onChange(items.map((it) => (it.id === id ? ({ ...it, ...patch } as EditorItem) : it)));
  }

  function removeItem(id: string) {
    commit(items.filter((it) => it.id !== id));
    setSelectedId(null);
    setEditingId(null);
  }

  function duplicateSelected() {
    const sel = items.find((it) => it.id === selectedId);
    if (!sel) return;
    const copy = { ...sel, id: nextId(), xFrac: Math.min(sel.xFrac + 0.05, 0.9), yFrac: Math.min(sel.yFrac + 0.05, 0.9) } as EditorItem;
    commit([...items, copy]);
    setSelectedId(copy.id);
  }

  function reorderSelected(dir: 'front' | 'back') {
    const sel = items.find((it) => it.id === selectedId);
    if (!sel) return;
    const rest = items.filter((it) => it.id !== sel.id);
    commit(dir === 'front' ? [...rest, sel] : [sel, ...rest]);
  }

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
        setThumbs({});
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
      setThumbs({});
    };
  }, [file]);

  // sidebar thumbnails (small, sequential, capped)
  useEffect(() => {
    if (!doc) return;
    let cancelled = false;
    (async () => {
      const canvas = document.createElement('canvas');
      const count = Math.min(doc.numPages, MAX_THUMBS);
      for (let i = 1; i <= count; i++) {
        if (cancelled) return;
        try {
          const page = await doc.getPage(i);
          const base = page.getViewport({ scale: 1 });
          const scale = THUMB_WIDTH / base.width;
          const viewport = page.getViewport({ scale });
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          await page.render({ canvas, canvasContext: ctx, viewport }).promise;
          const url = canvas.toDataURL('image/jpeg', 0.7);
          setThumbs((prev) => ({ ...prev, [i - 1]: url }));
          page.cleanup();
        } catch {
          break;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doc]);

  // render current page — cancellable and sequence-guarded so overlapping
  // invocations (doc load, page change, resize) never share the canvas
  const renderSeqRef = useRef(0);
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);
  const renderPage = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!doc || !canvas || wrapperW <= 0) return;
    const seq = ++renderSeqRef.current;
    try {
      renderTaskRef.current?.cancel();
      const page = await doc.getPage(pageIdx + 1);
      if (seq !== renderSeqRef.current) return;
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
  }, [doc, pageIdx, wrapperW]);

  useEffect(() => {
    void renderPage();
  }, [renderPage]);

  // extract clickable existing-text spans when Edit Text mode is active
  useEffect(() => {
    if (tool !== 'edittext' || !doc) {
      setTextSpans(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await getPdfJs();
        const page = await doc.getPage(pageIdx + 1);
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();
        const spans: TextSpan[] = [];
        for (const item of content.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const tx = pdfjs.Util.transform(viewport.transform, item.transform);
          const fontHeight = Math.hypot(tx[2], tx[3]);
          if (fontHeight <= 0) continue;
          // item.width is the real string width in user-space units (pt at scale 1)
          const width = item.width > 0 ? item.width : item.str.length * fontHeight * 0.5;
          spans.push({
            str: item.str,
            xFrac: tx[4] / viewport.width,
            yFrac: (tx[5] - fontHeight) / viewport.height,
            hFrac: fontHeight / viewport.height,
            wFrac: width / viewport.width,
            fontSizeFrac: fontHeight / viewport.width,
          });
        }
        if (!cancelled) setTextSpans(spans);
        page.cleanup();
      } catch {
        if (!cancelled) setTextSpans(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tool, doc, pageIdx]);

  const pageItems = items.filter((it) => it.pageIndex === pageIdx);

  /** Create a white-backed, pre-filled text item over existing text. */
  function editExistingText(span: TextSpan) {
    const item: EditorItem = {
      id: nextId(),
      type: 'text',
      pageIndex: pageIdx,
      xFrac: span.xFrac,
      yFrac: Math.max(span.yFrac, 0),
      text: span.str,
      fontSizeFrac: span.fontSizeFrac,
      color: '#111827',
      backgroundColor: '#ffffff',
      wFrac: Math.min(span.wFrac + 0.02, 0.9),
    };
    commit([...items, item]);
    setSelectedId(item.id);
    setPlacingId(null);
    // open the inline editor immediately — typing updates the page live
    setEditingId(item.id);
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
    origH: number;
    aspect: number;
    rect: boolean;
  } | null>(null);

  function onItemPointerDown(e: React.PointerEvent, item: EditorItem, kind: 'move' | 'resize') {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    snapshot();
    dragRef.current = {
      id: item.id,
      kind,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.xFrac,
      origY: item.yFrac,
      origW: item.type === 'rect' ? item.wFrac : item.type === 'image' ? item.wFrac : (item.wFrac ?? 0.4),
      origH: item.type === 'rect' ? item.hFrac : 0,
      aspect: item.type === 'image' ? item.aspect : 1,
      rect: item.type === 'rect',
    };
    setSelectedId(item.id);
    setEditingId(null);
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
    } else if (drag.rect) {
      const dx = (e.clientX - drag.startX) / display.w;
      const dy = (e.clientY - drag.startY) / display.h;
      updateItem(drag.id, {
        wFrac: Math.min(Math.max(drag.origW + dx, 0.02), 1),
        hFrac: Math.min(Math.max(drag.origH + dy, 0.005), 1),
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

  /** Tap-to-place: the next tap on the page drops the pending item there. */
  function onCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (placingId && display) {
      const rect = e.currentTarget.getBoundingClientRect();
      const xFrac = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 0.98);
      const yFrac = Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 0.98);
      const pending = items.find((it) => it.id === placingId);
      if (pending?.type === 'text') {
        updateItem(placingId, { xFrac, yFrac: Math.max(yFrac, 0) });
        // text boxes drop straight into inline editing
        setEditingId(placingId);
      } else {
        // center the image/box horizontally on the tap point
        const wFrac =
          pending && (pending.type === 'image' || pending.type === 'rect') ? pending.wFrac : 0.4;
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

  // --- item factories ---
  /** Center of the currently VISIBLE part of the page (accounts for scroll). */
  function visibleCenterFrac(): { xFrac: number; yFrac: number } {
    const container = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return { xFrac: 0.3, yFrac: 0.4 };
    const cRect = container.getBoundingClientRect();
    const kRect = canvas.getBoundingClientRect();
    if (kRect.width === 0 || kRect.height === 0) return { xFrac: 0.3, yFrac: 0.4 };
    const xFrac = (cRect.left + cRect.width / 2 - kRect.left) / kRect.width;
    const yFrac = (cRect.top + cRect.height / 2 - kRect.top) / kRect.height;
    return {
      xFrac: Math.min(Math.max(xFrac - 0.2, 0.02), 0.9),
      yFrac: Math.min(Math.max(yFrac, 0.02), 0.9),
    };
  }

  function addText() {
    const at = visibleCenterFrac();
    const item: EditorItem = {
      id: nextId(),
      type: 'text',
      pageIndex: pageIdx,
      xFrac: at.xFrac,
      yFrac: at.yFrac,
      text: '',
      fontSizeFrac: 0.03,
      color: '#111827',
      wFrac: 0.4,
    };
    commit([...items, item]);
    setSelectedId(item.id);
    // box appears right where the user is looking, cursor ready — no hunt
    setEditingId(item.id);
  }

  function addWhiteOut() {
    const item: EditorItem = {
      id: nextId(),
      type: 'rect',
      pageIndex: pageIdx,
      xFrac: 0.25,
      yFrac: 0.4,
      wFrac: 0.4,
      hFrac: 0.05,
      color: '#ffffff',
    };
    commit([...items, item]);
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
        commit([...items, item]);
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
      commit([...items, item]);
      setSelectedId(item.id);
      setPlacingId(item.id);
    };
    img.src = dataUrl;
  }

  // delete/undo/redo keyboard shortcuts; escape cancels placing
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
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

  const toolBtn = (active: boolean) =>
    `flex flex-col items-center gap-1 rounded-lg px-2.5 py-2 text-[10px] font-semibold transition-colors ${
      active ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
    }`;

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {/* Toolbar — pdfmaster style */}
      <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <button type="button" onClick={() => setTool('move')} className={toolBtn(tool === 'move' && !placingId)} title="Select and move items">
          <Move className="h-5 w-5" aria-hidden="true" />
          Move
        </button>
        {mode === 'edit' && (
          <>
            <button type="button" onClick={addText} className={toolBtn(false)} title="Add a new text box">
              <Type className="h-5 w-5" aria-hidden="true" />
              Add Text
            </button>
            <button
              type="button"
              onClick={() => setTool((t) => (t === 'edittext' ? 'move' : 'edittext'))}
              aria-pressed={tool === 'edittext'}
              className={toolBtn(tool === 'edittext')}
              title="Edit the PDF's existing text"
            >
              <MousePointerClick className="h-5 w-5" aria-hidden="true" />
              Edit Text
            </button>
          </>
        )}
        {mode === 'sign' && (
          <button type="button" onClick={() => setSignPadOpen(true)} className={toolBtn(false)} title="Add a signature">
            <PenLine className="h-5 w-5" aria-hidden="true" />
            Sign
          </button>
        )}
        <label className={`${toolBtn(false)} cursor-pointer`} title="Insert an image">
          <ImageIcon className="h-5 w-5" aria-hidden="true" />
          Add Image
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
        <button type="button" onClick={addWhiteOut} className={toolBtn(false)} title="White-out / highlight box">
          <Eraser className="h-5 w-5" aria-hidden="true" />
          White-out
        </button>

        <div className="mx-1 hidden h-8 w-px bg-slate-200 sm:block" />

        <button
          type="button"
          onClick={undo}
          disabled={pastRef.current.length === 0}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
        >
          <Undo2 className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={futureRef.current.length === 0}
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
        >
          <Redo2 className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={duplicateSelected}
          disabled={!selected}
          title="Duplicate selected"
          aria-label="Duplicate selected item"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
        >
          <Copy className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => selectedId && removeItem(selectedId)}
          disabled={!selected}
          title="Delete selected"
          aria-label="Delete selected item"
          className="rounded-lg p-2 text-slate-600 hover:bg-red-50 hover:text-red-600 disabled:text-slate-300"
        >
          <Trash2 className="h-4.5 w-4.5" aria-hidden="true" />
        </button>

        <div className="mx-1 hidden h-8 w-px bg-slate-200 sm:block" />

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
          <span className="min-w-16 text-center text-xs font-medium text-slate-600">
            {numPages > 0 ? `${pageIdx + 1} / ${numPages}` : '…'}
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

        {onDone && (
          <Button
            size="md"
            onClick={onDone}
            disabled={doneDisabled}
            className="ml-auto rounded-lg px-5 py-2.5 text-sm"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            {doneLabel}
          </Button>
        )}
      </div>

      {/* Placing hint */}
      {placingId && (
        <p
          className="flex items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-medium text-brand-800"
          role="status"
        >
          <span>
            Tap anywhere on the page to place your{' '}
            {mode === 'sign' ? 'signature' : items.find((it) => it.id === placingId)?.type === 'rect' ? 'white-out box' : 'item'} —
            then drag the handle to resize.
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

      <div className="flex min-h-0 flex-1 gap-4">
        {/* Page thumbnail sidebar (desktop) */}
        {numPages > 0 && (
          <aside className="hidden w-28 shrink-0 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 lg:block max-h-full">
            <p className="mb-2 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Pages</p>
            <ul className="space-y-2">
              {Array.from({ length: Math.min(numPages, MAX_THUMBS) }, (_, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setPageIdx(i)}
                    aria-label={`Go to page ${i + 1}`}
                    aria-current={pageIdx === i}
                    className={`block w-full rounded-lg border-2 p-1 transition-colors ${
                      pageIdx === i ? 'border-brand-500 bg-brand-50' : 'border-transparent hover:bg-slate-50'
                    }`}
                  >
                    {thumbs[i] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumbs[i]} alt={`Page ${i + 1}`} className="w-full rounded" draggable={false} />
                    ) : (
                      <div className="h-28 w-full animate-pulse rounded bg-slate-100" />
                    )}
                    <span className="mt-1 block text-center text-[10px] font-semibold text-slate-400">{i + 1}</span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )}

        {/* Page + overlay — the outer container measures available width;
            the inner box wraps the canvas exactly and anchors all overlays */}
        <div
          ref={wrapperRef}
          className="flex min-w-0 flex-1 items-start justify-center overflow-auto rounded-2xl bg-slate-700/40 p-3 sm:p-6"
          onPointerMove={onOverlayPointerMove}
          onPointerUp={onOverlayPointerUp}
        >
          <div className="relative w-fit">
          <canvas
            ref={canvasRef}
            className={`block rounded-lg border bg-white shadow-sm ${placingId ? 'cursor-crosshair border-brand-400' : 'border-slate-200'}`}
            onClick={onCanvasClick}
          />
          {display && tool === 'edittext' && textSpans && (
            <div aria-label="Existing text" className="absolute inset-0 overflow-hidden">
              {textSpans.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  title={`Edit: ${s.str}`}
                  onClick={() => editExistingText(s)}
                  className="absolute rounded-sm bg-transparent outline-1 outline-transparent transition-colors hover:bg-brand-200/50 hover:outline-brand-400"
                  style={{
                    left: `${s.xFrac * 100}%`,
                    top: `${s.yFrac * 100}%`,
                    height: `${s.hFrac * 110}%`,
                    width: `${Math.min(s.wFrac * 102, 100 - s.xFrac * 100)}%`,
                    minWidth: '2px',
                  }}
                />
              ))}
            </div>
          )}
          {display &&
            pageItems.map((item) => {
              const isEditing = editingId === item.id && item.type === 'text';
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onPointerDown={(e) => onItemPointerDown(e, item, 'move')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && item.type === 'text') setEditingId(item.id);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(item.id);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (item.type === 'text') setEditingId(item.id);
                  }}
                  className={`absolute cursor-move select-none touch-none ${
                    placingId === item.id
                      ? 'animate-pulse outline-4 outline-dashed outline-brand-500'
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
                          width: item.wFrac !== undefined ? `${item.wFrac * 100}%` : undefined,
                          maxWidth: item.wFrac !== undefined ? undefined : '60%',
                          backgroundColor: item.backgroundColor,
                          padding: item.backgroundColor ? '2px 3px' : undefined,
                        }
                      : item.type === 'rect'
                        ? {
                            left: `${item.xFrac * 100}%`,
                            top: `${item.yFrac * 100}%`,
                            width: `${item.wFrac * 100}%`,
                            height: `${item.hFrac * 100}%`,
                            backgroundColor: item.color,
                          }
                        : {
                            left: `${item.xFrac * 100}%`,
                            top: `${item.yFrac * 100}%`,
                            width: `${item.wFrac * 100}%`,
                          }
                  }
                >
                  {!isEditing && (
                    <>
                      {item.type === 'image' ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.src} alt="Placed item" className="pointer-events-none w-full" draggable={false} />
                      ) : item.type === 'rect' ? null : (
                        <span className="pointer-events-none">{item.text}</span>
                      )}
                    </>
                  )}
                  {selectedId === item.id && (
                    <span
                      role="button"
                      aria-label="Resize"
                      tabIndex={0}
                      onPointerDown={(e) => onItemPointerDown(e, item, 'resize')}
                      className="absolute -bottom-2 -right-2 h-5 w-5 cursor-se-resize rounded-full border-2 border-white bg-brand-600 shadow"
                    />
                  )}
                </div>
              );
            })}
          {/* inline text editor */}
          {display &&
            (() => {
              const editing = items.find((it) => it.id === editingId);
              if (!editing || editing.type !== 'text' || editing.pageIndex !== pageIdx) return null;
              return (
                <textarea
                  autoFocus
                  value={editing.text}
                  onChange={(e) => updateItem(editing.id, { text: e.target.value })}
                  onBlur={() => setEditingId(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setEditingId(null);
                    e.stopPropagation();
                  }}
                  rows={Math.max(1, editing.text.split('\n').length + (editing.wFrac !== undefined ? Math.floor(editing.text.length * editing.fontSizeFrac * 0.62 / Math.max(editing.wFrac, 0.05)) : 0))}
                  className="absolute z-10 resize-none overflow-hidden rounded-sm border border-brand-400 bg-white/95 px-0.5 leading-[1.25] outline-2 outline-brand-500"
                  style={{
                    left: `${editing.xFrac * 100}%`,
                    top: `${editing.yFrac * 100}%`,
                    width: editing.wFrac !== undefined ? `${editing.wFrac * 100}%` : '40%',
                    fontSize: `${editing.fontSizeFrac * display.w}px`,
                    color: editing.color,
                    minHeight: `${editing.fontSizeFrac * display.w * 1.4}px`,
                  }}
                  aria-label="Inline text editor"
                />
              );
            })()}
          </div>
        </div>
      </div>

      {/* Selected text item editor */}
      {selected?.type === 'text' && editingId !== selected.id && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-slate-700">Text options</p>
            <div className="flex gap-2">
              <Button size="md" variant="ghost" onClick={() => setEditingId(selected.id)}>
                Edit inline
              </Button>
              <Button size="md" variant="ghost" onClick={() => removeItem(selected.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Remove
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Size ({Math.round(selected.fontSizeFrac * 1000) / 10}% of width)</p>
              <Range
                min={0.008}
                max={0.09}
                step={0.002}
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

      {/* Selected white-out box editor */}
      {selected?.type === 'rect' && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-slate-700">White-out box</p>
            <div className="flex gap-2">
              <Button
                size="md"
                variant="ghost"
                onClick={() =>
                  reorderSelected(items.indexOf(selected) === items.length - 1 ? 'back' : 'front')
                }
                title="Change stacking order"
              >
                {items.indexOf(selected) === items.length - 1 ? <ArrowUpToLine className="h-4 w-4" aria-hidden="true" /> : <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />}
                Stack
              </Button>
              <Button size="md" variant="ghost" onClick={() => removeItem(selected.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Remove
              </Button>
            </div>
          </div>
          <p className="text-xs font-medium text-slate-500">Fill</p>
          <div className="mt-1.5 flex gap-2">
            {RECT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Box color ${c}`}
                aria-pressed={selected.color === c}
                onClick={() => updateItem(selected.id, { color: c })}
                className={`h-7 w-7 rounded-full border border-slate-300 ring-2 ring-offset-2 transition-all ${selected.color === c ? 'ring-brand-600' : 'ring-transparent'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-400">Drag the box to position · drag the blue handle to resize.</p>
        </div>
      )}

      {/* Selected image hint */}
      {selected?.type === 'image' && editingId !== selected.id && (
        <p className="rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
          Drag to move · use the blue handle to resize · Duplicate/Delete in the toolbar.
        </p>
      )}

      {signPadOpen && <SignaturePad onInsert={insertSignature} onClose={() => setSignPadOpen(false)} />}
    </div>
  );
}
