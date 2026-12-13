'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  Image as ImageIcon,
  Images,
  Lock,
  LockOpen,
  MoreHorizontal,
  Move,
  MousePointerClick,
  Pencil,
  PenLine,
  Redo2,
  RotateCcw,
  RotateCw,
  Search,
  Trash2,
  Type,
  Undo2,
  X as XIcon,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getPdfJs } from '@/lib/pdf/pdfjs';
import { loadPdf } from '@/lib/pdf/pdfLib';
import { fileToUint8Array } from '@/lib/files';
import { setPendingFiles } from '@/lib/pendingFiles';
import type { EditorImageItem, EditorInkItem, EditorItem, EditorRectItem } from '@/lib/tools/annotate';
import { toImageSpan, type ImageSpan } from '@/lib/tools/imageSpans';
import { cropImage, flipImage, loadImage, rotateImage, sampleCoverColor } from '@/lib/tools/imageTransforms';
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
const INK_COLORS = ['#111827', '#dc2626', '#1d4ed8', '#059669'];
const MAX_RENDER_WIDTH = 1000;
const THUMB_WIDTH = 96;
const MAX_THUMBS = 40;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 2.5;

let idCounter = 0;
const nextId = () => `item-${Date.now()}-${idCounter++}`;

const toolBtn = (active: boolean) =>
  `flex flex-col items-center gap-1 rounded-lg px-2.5 py-2 text-[10px] font-semibold transition-colors ${
    active ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
  }`;

const menuItemClass =
  'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:pointer-events-none disabled:text-slate-300';

/** Bounding box of an ink stroke's points, padded by half the stroke width. */
function inkBBox(points: Array<{ xFrac: number; yFrac: number }>, widthFrac: number) {
  const xs = points.map((p) => p.xFrac);
  const ys = points.map((p) => p.yFrac);
  const pad = widthFrac / 2;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  return {
    xFrac: minX,
    yFrac: minY,
    wFrac: Math.max(Math.max(...xs) + pad - minX, 1e-6),
    hFrac: Math.max(Math.max(...ys) + pad - minY, 1e-6),
  };
}

/** Split an ink stroke's points into polyline point-strings at its breaks,
 * normalized to the stroke's exact extent (0..1 box). */
function inkSegmentPoints(points: Array<{ xFrac: number; yFrac: number }>, breaks?: number[]): string[] {
  const b = inkBBox(points, 0);
  const segs: string[] = [];
  let current: string[] = [];
  points.forEach((p, i) => {
    if (i > 0 && breaks?.includes(i - 1)) {
      segs.push(current.join(' '));
      current = [];
    }
    current.push(`${(p.xFrac - b.xFrac) / b.wFrac},${(p.yFrac - b.yFrac) / b.hFrac}`);
  });
  if (current.length) segs.push(current.join(' '));
  return segs;
}

interface ToolbarMenuItem {
  label: string;
  icon?: ReactNode;
  onSelect?: () => void;
  disabled?: boolean;
  title?: string;
  /** render a non-interactive divider */
  divider?: boolean;
}

/** Toolbar dropdown (More ▾ / Secure ▾) — closes on outside click or Escape. */
function ToolbarMenu({ label, icon, title, disabled, items }: {
  label: string;
  icon: ReactNode;
  title?: string;
  disabled?: boolean;
  items: ToolbarMenuItem[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocPointerDown(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onDocPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        title={title ?? label}
        aria-expanded={open}
        className={`${toolBtn(false)} ${disabled ? 'disabled:text-slate-300' : ''}`}
      >
        {icon}
        <span className="flex items-center gap-0.5">
          {label}
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {items.map((item, i) =>
            item.divider ? (
              <div key={i} className="my-1 h-px bg-slate-200" />
            ) : (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
                disabled={item.disabled}
                title={item.title}
                className={menuItemClass}
              >
                {item.icon}
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

interface TextSpan {
  str: string;
  xFrac: number;
  yFrac: number;
  hFrac: number;
  wFrac: number;
  fontSizeFrac: number;
}

/** Crop window as normalized edges (0..1) of the item box, top-left origin. */
interface CropEdges {
  l: number;
  t: number;
  r: number;
  b: number;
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
  const [tool, setTool] = useState<'move' | 'edittext' | 'editimages' | 'draw'>('move');
  const [textSpans, setTextSpans] = useState<TextSpan[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  // Edit Images mode: detected existing-image boxes + crop gesture state
  const [imageSpans, setImageSpans] = useState<ImageSpan[] | null>(null);
  const [spanError, setSpanError] = useState(false);
  const [selectedSpanIdx, setSelectedSpanIdx] = useState<number | null>(null);
  const [croppingId, setCroppingId] = useState<string | null>(null);
  const [cropRect, setCropRect] = useState<CropEdges | null>(null);
  const [transformBusy, setTransformBusy] = useState(false);
  // Pencil (freehand ink) state
  const [stroke, setStroke] = useState<Array<{ xFrac: number; yFrac: number }> | null>(null);
  const [inkColor, setInkColor] = useState('#dc2626');
  const [inkWidth, setInkWidth] = useState(0.004);
  // Zoom — 1 = fit page width
  const [zoom, setZoom] = useState(1);
  // Search
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ pageIndex: number; span: TextSpan }> | null>(null);
  const [searchIdx, setSearchIdx] = useState(-1);
  const [searching, setSearching] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [wrapperW, setWrapperW] = useState(0);
  const router = useRouter();
  const cropBoxRef = useRef<HTMLDivElement>(null);
  const cropDragRef = useRef<{ corner: 'nw' | 'ne' | 'sw' | 'se' } | null>(null);
  const pdfLibDocRef = useRef<Awaited<ReturnType<typeof loadPdf>> | null>(null);
  const spansCacheRef = useRef<Map<number, ImageSpan[]>>(new Map());
  const spanUrlsRef = useRef<string[]>([]);
  const textSpansCacheRef = useRef<Map<number, TextSpan[]>>(new Map());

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
    let copy: EditorItem;
    if (sel.type === 'ink') {
      copy = {
        ...sel,
        id: nextId(),
        points: sel.points.map((p) => ({ xFrac: Math.min(p.xFrac + 0.05, 1), yFrac: Math.min(p.yFrac + 0.05, 1) })),
      };
    } else {
      copy = { ...sel, id: nextId(), xFrac: Math.min(sel.xFrac + 0.05, 0.9), yFrac: Math.min(sel.yFrac + 0.05, 0.9) };
    }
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
  }, [doc, pageIdx, wrapperW, zoom]);

  useEffect(() => {
    void renderPage();
  }, [renderPage]);

  /** Text spans of a page (viewport-transformed fractions) — shared by the
   * Edit Text overlays and document search. */
  const extractSpans = useCallback(
    async (pageNum: number): Promise<TextSpan[]> => {
      if (!doc) return [];
      const pdfjs = await getPdfJs();
      const page = await doc.getPage(pageNum);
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
      page.cleanup();
      return spans;
    },
    [doc],
  );

  // extract clickable existing-text spans when Edit Text mode is active
  useEffect(() => {
    if (tool !== 'edittext' || !doc) {
      setTextSpans(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const spans = await extractSpans(pageIdx + 1);
        if (!cancelled) setTextSpans(spans);
      } catch {
        if (!cancelled) setTextSpans(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tool, doc, pageIdx, extractSpans]);

  // Edit Images mode teardown — revoke preview URLs and drop per-page caches
  const exitImageMode = useCallback(() => {
    for (const u of spanUrlsRef.current) URL.revokeObjectURL(u);
    spanUrlsRef.current = [];
    spansCacheRef.current.clear();
    setImageSpans(null);
    setSelectedSpanIdx(null);
    setSpanError(false);
  }, []);

  useEffect(() => {
    if (tool !== 'editimages') exitImageMode();
    return exitImageMode; // also on unmount
  }, [tool, exitImageMode]);

  // a new document invalidates all cached spans and their previews
  useEffect(() => {
    for (const u of spanUrlsRef.current) URL.revokeObjectURL(u);
    spanUrlsRef.current = [];
    spansCacheRef.current.clear();
    textSpansCacheRef.current.clear();
    pdfLibDocRef.current = null;
    setImageSpans(null);
    setSelectedSpanIdx(null);
    setSearchResults(null);
    setSearchIdx(-1);
  }, [doc]);

  // document search — lazily extract text per page (cached), match the query
  useEffect(() => {
    if (!searchOpen || !doc) return;
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) {
      setSearchResults(null);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const found: Array<{ pageIndex: number; span: TextSpan }> = [];
        for (let p = 1; p <= doc.numPages && found.length < 200; p++) {
          let spans = textSpansCacheRef.current.get(p - 1);
          if (!spans) {
            spans = await extractSpans(p);
            textSpansCacheRef.current.set(p - 1, spans);
          }
          for (const span of spans) {
            if (span.str.toLowerCase().includes(q)) {
              found.push({ pageIndex: p - 1, span });
              if (found.length >= 200) break;
            }
          }
          if (cancelled) return;
        }
        if (cancelled) return;
        setSearchResults(found);
        setSearchIdx(found.length > 0 ? 0 : -1);
        setSearching(false);
      } catch {
        if (!cancelled) {
          setSearchResults([]);
          setSearchIdx(-1);
          setSearching(false);
        }
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchOpen, searchQuery, doc, extractSpans]);

  const activeResult = searchResults && searchIdx >= 0 ? searchResults[searchIdx] : null;

  // jumping to a search result opens its page
  useEffect(() => {
    if (activeResult) setPageIdx(activeResult.pageIndex);
  }, [activeResult]);

  function closeSearch() {
    setSearchOpen(false);
    setSearchQuery('');
    setSearchResults(null);
    setSearchIdx(-1);
  }

  function cycleResult(dir: 1 | -1) {
    const n = searchResults?.length ?? 0;
    if (!n) return;
    setSearchIdx((i) => (i + dir + n) % n);
  }

  /** Hand the (unedited) original file to another tool via the homepage handoff. */
  function handOff(slug: string) {
    setPendingFiles([file]);
    router.push(slug);
  }

  // extract clickable existing-image boxes when Edit Images mode is active
  useEffect(() => {
    if (tool !== 'editimages' || !doc) {
      setImageSpans(null);
      setSelectedSpanIdx(null);
      return;
    }
    const cached = spansCacheRef.current.get(pageIdx);
    if (cached) {
      setSpanError(false);
      setImageSpans(cached);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        if (!pdfLibDocRef.current) {
          pdfLibDocRef.current = await loadPdf(await fileToUint8Array(file));
        }
        const page = await pdfLibDocRef.current.getPage(pageIdx); // pdf-lib pages are 0-indexed
        const { width: pageW, height: pageH } = page.getSize();
        const spans: ImageSpan[] = [];
        const urls: string[] = [];
        for (const asset of page.extractContents()) {
          if (asset.kind !== 'image') continue;
          const span = toImageSpan(asset, pageW, pageH);
          if (!span) continue;
          try {
            const bytes = asset.getBytes();
            if (bytes && bytes.byteLength > 0 && bytes.byteLength <= 8 * 1024 * 1024) {
              // getBytes() returns a fresh copy, so its buffer is the whole array
              const url = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: span.mime }));
              span.previewUrl = url;
              urls.push(url);
            }
          } catch {
            // preview is optional — unsupported color spaces return no bytes
          }
          spans.push(span);
        }
        if (cancelled) {
          for (const u of urls) URL.revokeObjectURL(u);
          return;
        }
        spansCacheRef.current.set(pageIdx, spans);
        spanUrlsRef.current.push(...urls);
        setSpanError(false);
        setImageSpans(spans);
      } catch {
        if (!cancelled) {
          setSpanError(true);
          setImageSpans(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tool, doc, pageIdx, file]);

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
    kind: 'move' | 'resize' | 'resize-e' | 'resize-s';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    aspect: number;
    rect: boolean;
    /** image was stretched (explicit hFrac) — corner handle scales both axes */
    stretched?: boolean;
    /** set for ink items — the whole stroke translates */
    origPoints?: Array<{ xFrac: number; yFrac: number }>;
  } | null>(null);

  function onItemPointerDown(e: React.PointerEvent, item: EditorItem, kind: 'move' | 'resize' | 'resize-e' | 'resize-s') {
    if (croppingId || tool === 'draw') return; // gesture modes own the pointer
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    snapshot();
    const isImage = item.type === 'image';
    // stretching an aspect-locked image locks its current height for the gesture
    const stretched = isImage && (item.hFrac !== undefined || kind === 'resize-e' || kind === 'resize-s');
    if (isImage && item.hFrac === undefined && (kind === 'resize-e' || kind === 'resize-s')) {
      updateItem(item.id, { hFrac: itemHFrac(item) });
    }
    dragRef.current = {
      id: item.id,
      kind,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.type === 'ink' ? 0 : item.xFrac,
      origY: item.type === 'ink' ? 0 : item.yFrac,
      origW:
        item.type === 'rect' || item.type === 'image'
          ? item.wFrac
          : item.type === 'text'
            ? (item.wFrac ?? 0.4)
            : 0,
      origH: isImage ? itemHFrac(item) : item.type === 'rect' ? item.hFrac : 0,
      aspect: item.type === 'image' ? item.aspect : 1,
      rect: item.type === 'rect',
      stretched: isImage ? stretched : undefined,
      origPoints: item.type === 'ink' ? item.points : undefined,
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
      if (drag.origPoints) {
        updateItem(drag.id, {
          points: drag.origPoints.map((p) => ({
            xFrac: Math.min(Math.max(p.xFrac + dx, 0), 1),
            yFrac: Math.min(Math.max(p.yFrac + dy, 0), 1),
          })),
        } as Partial<EditorItem>);
        return;
      }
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
    } else if (drag.kind === 'resize-e') {
      // width-only stretch (image)
      const dx = (e.clientX - drag.startX) / display.w;
      updateItem(drag.id, {
        wFrac: Math.min(Math.max(drag.origW + dx, 0.04), 1),
      });
    } else if (drag.kind === 'resize-s') {
      // height-only stretch (image)
      const dy = (e.clientY - drag.startY) / display.h;
      updateItem(drag.id, {
        hFrac: Math.min(Math.max(drag.origH + dy, 0.01), 1),
      } as Partial<EditorItem>);
    } else if (drag.kind === 'resize' && drag.stretched) {
      // corner on a stretched image scales the whole box proportionally
      const dx = (e.clientX - drag.startX) / display.w;
      const newW = Math.min(Math.max(drag.origW + dx, 0.04), 1);
      const ratio = newW / Math.max(drag.origW, 1e-6);
      updateItem(drag.id, {
        wFrac: newW,
        hFrac: Math.min(Math.max(drag.origH * ratio, 0.01), 1),
      } as Partial<EditorItem>);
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
    if (tool === 'draw') return; // pointer handlers own the pencil
    if (placingId && display) {
      const rect = e.currentTarget.getBoundingClientRect();
      const xFrac = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 0.98);
      const yFrac = Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 0.98);
      const pending = items.find((it) => it.id === placingId);
      if (pending?.type === 'text') {
        updateItem(placingId, { xFrac, yFrac: Math.max(yFrac, 0) });
        // text boxes drop straight into inline editing
        setEditingId(placingId);
      } else if (pending?.type === 'ink') {
        // center the X on the tap point
        const s = 0.05;
        updateItem(placingId, {
          points: [
            { xFrac: xFrac - s, yFrac: yFrac - s },
            { xFrac: xFrac + s, yFrac: yFrac + s },
            { xFrac: xFrac + s, yFrac: yFrac - s },
            { xFrac: xFrac - s, yFrac: yFrac + s },
          ],
        });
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
    setSelectedSpanIdx(null);
  }

  // --- pencil drawing (pointer events on the canvas) ---

  function canvasPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      xFrac: Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1),
      yFrac: Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1),
    };
  }

  function onCanvasPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (tool !== 'draw' || !display) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setStroke([canvasPoint(e)]);
  }

  function onCanvasPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (tool !== 'draw' || !stroke) return;
    const p = canvasPoint(e);
    const last = stroke[stroke.length - 1];
    // decimate — skip micro-movements so strokes stay compact
    if (Math.abs(p.xFrac - last.xFrac) + Math.abs(p.yFrac - last.yFrac) < 0.002) return;
    setStroke((s) => (s ? [...s, p] : s));
  }

  function onCanvasPointerUp() {
    if (tool !== 'draw' || !stroke) return;
    if (stroke.length >= 2) {
      const item: EditorItem = {
        id: nextId(),
        type: 'ink',
        pageIndex: pageIdx,
        color: inkColor,
        widthFrac: inkWidth,
        points: stroke,
      };
      commit([...items, item]);
      setSelectedId(item.id);
    }
    setStroke(null);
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

  /** Cross-out mark: an X of two ink strokes, tap-to-place like white-out. */
  function addCross() {
    const item: EditorItem = {
      id: nextId(),
      type: 'ink',
      pageIndex: pageIdx,
      color: '#dc2626',
      widthFrac: 0.008,
      breaks: [1],
      points: [
        { xFrac: 0.45, yFrac: 0.42 }, // TL → BR
        { xFrac: 0.55, yFrac: 0.52 },
        { xFrac: 0.55, yFrac: 0.42 }, // TR → BL
        { xFrac: 0.45, yFrac: 0.52 },
      ],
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

  /** Convert a detected image into a placed, fully editable copy: cover the
   * original with a background-colored rect, drop the extracted pixels in its
   * exact box — drag/resize/rotate all work from there. */
  function editExistingImage(span: ImageSpan) {
    if (!span.previewUrl || !display) return;
    (async () => {
      try {
        const blob = await (await fetch(span.previewUrl!)).blob();
        const src = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Could not read image'));
          reader.readAsDataURL(blob);
        });
        const img = new Image();
        img.onload = () => {
          const item: EditorImageItem = {
            id: nextId(),
            type: 'image',
            pageIndex: pageIdx,
            xFrac: span.xFrac,
            yFrac: span.yFrac,
            wFrac: span.wFrac,
            hFrac: span.hFrac,
            aspect: img.naturalHeight / Math.max(img.naturalWidth, 1),
            src,
          };
          commit([...items, spanRect(span), item]);
          setSelectedId(item.id);
          setSelectedSpanIdx(null);
        };
        img.src = src;
      } catch {
        // extraction failed — Replace is still available
      }
    })();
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

  // --- existing-image editing (Edit Images mode) ---

  /** Cover rect over a detected image, filled with a sampled background guess. */
  function spanRect(span: ImageSpan): EditorRectItem {
    return {
      id: nextId(),
      type: 'rect',
      pageIndex: pageIdx,
      xFrac: span.xFrac,
      yFrac: span.yFrac,
      wFrac: span.wFrac,
      hFrac: span.hFrac,
      color: sampleCoverColor(canvasRef.current, {
        x0: span.xFrac,
        y0: span.yFrac,
        x1: span.xFrac + span.wFrac,
        y1: span.yFrac + span.hFrac,
      }),
    };
  }

  function coverSpan(span: ImageSpan) {
    const rect = spanRect(span);
    commit([...items, rect]);
    setSelectedId(rect.id);
    setSelectedSpanIdx(null);
  }

  /** Swap a detected image: cover the original, place the upload inside its box. */
  function replaceSpan(span: ImageSpan, imageFile: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => {
        if (!display) return;
        const aspect = img.naturalHeight / Math.max(img.naturalWidth, 1);
        // fit the replacement inside the old image's box, centered
        const bw = span.wFrac * display.w;
        const bh = span.hFrac * display.h;
        const w = Math.min(bw, bh / aspect);
        const item: EditorImageItem = {
          id: nextId(),
          type: 'image',
          pageIndex: pageIdx,
          xFrac: span.xFrac + (bw - w) / 2 / display.w,
          yFrac: span.yFrac + (bh - w * aspect) / 2 / display.h,
          wFrac: w / display.w,
          aspect,
          src,
        };
        commit([...items, spanRect(span), item]);
        setSelectedId(item.id);
        setSelectedSpanIdx(null);
      };
      img.src = src;
    };
    reader.readAsDataURL(imageFile);
  }

  // --- transforms for placed image items (baked into the raster) ---

  /** Item box height as a fraction of page height (explicit when stretched,
   * derived from aspect otherwise). */
  function itemHFrac(item: EditorImageItem): number {
    if (item.hFrac !== undefined) return item.hFrac;
    if (!display) return item.wFrac * item.aspect;
    return item.wFrac * item.aspect * (display.w / display.h);
  }

  async function transformSelectedImage(kind: 'rotate-l' | 'rotate-r' | 'flip-h' | 'flip-v') {
    const sel = items.find((it) => it.id === selectedId);
    if (!sel || sel.type !== 'image' || transformBusy) return;
    setTransformBusy(true);
    try {
      let baked: Awaited<ReturnType<typeof rotateImage>>;
      const patch: Partial<EditorImageItem> = {};
      if (kind === 'rotate-l' || kind === 'rotate-r') {
        baked = await rotateImage(sel.src, kind === 'rotate-l' ? -1 : 1);
        // box swaps around the fixed visual center — works stretched or aspect-locked
        const dwDh = display ? display.w / display.h : 1;
        const effH = itemHFrac(sel);
        const wFrac2 = effH / dwDh;
        const hFrac2 = sel.wFrac * dwDh;
        patch.wFrac = wFrac2;
        if (sel.hFrac !== undefined) patch.hFrac = hFrac2;
        patch.xFrac = sel.xFrac + sel.wFrac / 2 - wFrac2 / 2;
        patch.yFrac = sel.yFrac + effH / 2 - hFrac2 / 2;
      } else {
        baked = await flipImage(sel.src, kind === 'flip-h' ? 'h' : 'v');
      }
      patch.src = baked.src;
      patch.aspect = baked.height / baked.width;
      commit(items.map((it) => (it.id === sel.id ? ({ ...it, ...patch } as EditorItem) : it)));
    } catch {
      // leave the item untouched if the bake fails
    } finally {
      setTransformBusy(false);
    }
  }

  // --- crop gesture ---

  function startCrop() {
    const sel = items.find((it) => it.id === selectedId);
    if (!sel || sel.type !== 'image' || transformBusy) return;
    setSelectedId(sel.id);
    setCroppingId(sel.id);
    setCropRect({ l: 0, t: 0, r: 1, b: 1 });
  }

  function cancelCrop() {
    setCroppingId(null);
    setCropRect(null);
  }

  async function applyCrop() {
    const sel = items.find((it) => it.id === croppingId);
    if (!sel || sel.type !== 'image' || !cropRect || !display || transformBusy) return;
    const cr = cropRect;
    if (cr.r - cr.l >= 0.999 && cr.b - cr.t >= 0.999) {
      cancelCrop(); // unchanged full box — nothing to bake
      return;
    }
    setTransformBusy(true);
    try {
      const img = await loadImage(sel.src);
      const sx = cr.l * img.naturalWidth;
      const sy = cr.t * img.naturalHeight;
      const sw = Math.max(1, (cr.r - cr.l) * img.naturalWidth);
      const sh = Math.max(1, (cr.b - cr.t) * img.naturalHeight);
      const baked = await cropImage(sel.src, sx, sy, sw, sh);
      const wFrac2 = sel.wFrac * (cr.r - cr.l);
      const patch: Partial<EditorImageItem> = {
        src: baked.src,
        aspect: baked.height / baked.width, // from the actual baked dims — absorbs rounding
        xFrac: sel.xFrac + cr.l * sel.wFrac,
        yFrac: sel.yFrac + cr.t * itemHFrac(sel),
        wFrac: wFrac2,
      };
      if (sel.hFrac !== undefined) patch.hFrac = itemHFrac(sel) * (cr.b - cr.t);
      commit(items.map((it) => (it.id === sel.id ? ({ ...it, ...patch } as EditorItem) : it)));
      cancelCrop();
    } catch {
      cancelCrop();
    } finally {
      setTransformBusy(false);
    }
  }

  function onCropHandleDown(e: React.PointerEvent, corner: 'nw' | 'ne' | 'sw' | 'se') {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    cropDragRef.current = { corner };
  }

  function onCropHandleMove(e: React.PointerEvent) {
    const drag = cropDragRef.current;
    const box = cropBoxRef.current;
    if (!drag || !box) return;
    const rect = box.getBoundingClientRect();
    const fx = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const fy = Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1);
    setCropRect((prev) => {
      if (!prev) return prev;
      const minW = Math.min(16 / Math.max(rect.width, 1), 1);
      const minH = Math.min(16 / Math.max(rect.height, 1), 1);
      let { l, t, r, b } = prev;
      if (drag.corner === 'nw' || drag.corner === 'sw') l = Math.min(fx, r - minW);
      else r = Math.max(fx, l + minW);
      if (drag.corner === 'nw' || drag.corner === 'ne') t = Math.min(fy, b - minH);
      else b = Math.max(fy, t + minH);
      return { l, t, r, b };
    });
  }

  function onCropHandleUp() {
    cropDragRef.current = null;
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
      if (e.key === 'Escape') {
        if (searchOpen) closeSearch();
        else if (croppingId) cancelCrop();
        else if (placingId) setPlacingId(null);
        else if (selectedId) setSelectedId(null); // dismiss the options panel
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && croppingId) {
        e.preventDefault();
        cancelCrop(); // Delete during a crop cancels the crop, not the item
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
  }, [selectedId, placingId, items, croppingId, searchOpen]);

  const selected = items.find((it) => it.id === selectedId) ?? null;

  if (loadError) {
    return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{loadError}</p>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {/* Toolbar — pdfmaster-parity */}
      <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <button type="button" onClick={() => { setTool('move'); setStroke(null); }} className={toolBtn(tool === 'move' && !placingId)} title="Select and move items">
          <Move className="h-5 w-5" aria-hidden="true" />
          Move
        </button>
        {mode === 'edit' && (
          <>
            <button
              type="button"
              onClick={() => { setSelectedId(null); setPlacingId(null); setStroke(null); setTool((t) => (t === 'edittext' ? 'move' : 'edittext')); }}
              aria-pressed={tool === 'edittext'}
              className={toolBtn(tool === 'edittext')}
              title="Edit the PDF's existing text"
            >
              <MousePointerClick className="h-5 w-5" aria-hidden="true" />
              Edit Text
            </button>
            <button type="button" onClick={addText} className={toolBtn(false)} title="Add a new text box">
              <Type className="h-5 w-5" aria-hidden="true" />
              Add Text
            </button>
            <button type="button" onClick={addWhiteOut} className={toolBtn(false)} title="Erase content with an opaque box">
              <Eraser className="h-5 w-5" aria-hidden="true" />
              Eraser
            </button>
            <button
              type="button"
              onClick={() => { setSelectedId(null); setPlacingId(null); setStroke(null); setTool((t) => (t === 'draw' ? 'move' : 'draw')); }}
              aria-pressed={tool === 'draw'}
              className={toolBtn(tool === 'draw')}
              title="Draw freely on the page"
            >
              <Pencil className="h-5 w-5" aria-hidden="true" />
              Pencil
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setPlacingId(null);
                cancelCrop();
                setStroke(null);
                setTool((t) => (t === 'editimages' ? 'move' : 'editimages'));
              }}
              aria-pressed={tool === 'editimages'}
              className={toolBtn(tool === 'editimages')}
              title="Replace, cover, or delete images already on the page"
            >
              <Images className="h-5 w-5" aria-hidden="true" />
              Edit Object
            </button>
          </>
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
        <button type="button" onClick={() => setSignPadOpen(true)} className={toolBtn(false)} title="Add a signature">
          <PenLine className="h-5 w-5" aria-hidden="true" />
          Sign
        </button>
        {mode === 'edit' && (
          <button type="button" onClick={addCross} className={toolBtn(false)} title="Mark an X over content">
            <XIcon className="h-5 w-5" aria-hidden="true" />
            Cross
          </button>
        )}
        <ToolbarMenu
          label="More"
          icon={<MoreHorizontal className="h-5 w-5" aria-hidden="true" />}
          title="More actions"
          items={[
            { label: 'Duplicate selected', icon: <Copy className="h-4 w-4" aria-hidden="true" />, disabled: !selected, onSelect: duplicateSelected, title: 'Duplicate the selected item' },
            {
              label: 'Stack front/back',
              icon: <ArrowUpToLine className="h-4 w-4" aria-hidden="true" />,
              disabled: !selected,
              onSelect: () => {
                if (!selected) return;
                reorderSelected(items.indexOf(selected) === items.length - 1 ? 'back' : 'front');
              },
              title: 'Change stacking order of the selected item',
            },
            { label: 'Delete selected', icon: <Trash2 className="h-4 w-4" aria-hidden="true" />, disabled: !selected, onSelect: () => selectedId && removeItem(selectedId), title: 'Delete the selected item' },
          ]}
        />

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

        <div className="mx-1 hidden h-8 w-px bg-slate-200 sm:block" />

        <ToolbarMenu
          label="Secure"
          icon={<Lock className="h-5 w-5" aria-hidden="true" />}
          title={items.length > 0 ? 'Download your edited PDF first, then protect it' : 'Protect or unlock this PDF'}
          disabled={items.length > 0}
          items={[
            { label: 'Password protect…', icon: <Lock className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/protect-pdf/') },
            { label: 'Remove password…', icon: <LockOpen className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/unlock-pdf/') },
          ]}
        />
        <button
          type="button"
          onClick={() => setSearchOpen((o) => !o)}
          aria-pressed={searchOpen}
          className={toolBtn(searchOpen)}
          title="Find text in the document"
        >
          <Search className="h-5 w-5" aria-hidden="true" />
          Search
        </button>

        {/* zoom */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(ZOOM_MIN, z - 0.25))}
            disabled={zoom <= ZOOM_MIN}
            title="Zoom out"
            aria-label="Zoom out"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
          >
            <ZoomOut className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Reset zoom (fit width)"
            className="min-w-12 rounded-lg px-1 py-2 text-center text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(ZOOM_MAX, z + 0.25))}
            disabled={zoom >= ZOOM_MAX}
            title="Zoom in"
            aria-label="Zoom in"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
          >
            <ZoomIn className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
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

      {/* Search bar */}
      {searchOpen && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Find text in the document…"
            className="min-w-0 flex-1 border-0 text-sm outline-none"
            aria-label="Search text"
            onKeyDown={(e) => {
              if (e.key === 'Enter') cycleResult(1);
            }}
          />
          <span className="text-xs font-medium text-slate-500" role="status">
            {searching
              ? 'Searching…'
              : searchQuery.trim().length < 2
                ? 'Type at least 2 characters'
                : searchResults && searchResults.length > 0
                  ? `${searchIdx + 1} of ${searchResults.length}`
                  : searchResults
                    ? 'No matches'
                    : ''}
          </span>
          <button
            type="button"
            onClick={() => cycleResult(-1)}
            disabled={!searchResults || searchResults.length === 0}
            aria-label="Previous result"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => cycleResult(1)}
            disabled={!searchResults || searchResults.length === 0}
            aria-label="Next result"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={closeSearch}
            aria-label="Close search"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <XIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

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

      {/* Crop hint */}
      {croppingId && (
        <p
          className="flex items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-medium text-brand-800"
          role="status"
        >
          <span>Drag the round handles to choose the crop area.</span>
          <span className="flex shrink-0 gap-3">
            <button
              type="button"
              onClick={cancelCrop}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={applyCrop}
              disabled={transformBusy}
              className="text-xs font-semibold text-brand-600 hover:underline disabled:opacity-50"
            >
              Apply crop
            </button>
          </span>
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
            className={`block rounded-lg border bg-white shadow-sm ${placingId || tool === 'draw' ? 'cursor-crosshair border-brand-400' : 'border-slate-200'}`}
            onClick={onCanvasClick}
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove}
            onPointerUp={onCanvasPointerUp}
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
          {display && tool === 'editimages' && (imageSpans || spanError) && (
            <div aria-label="Existing images" className="absolute inset-0 overflow-hidden">
              {imageSpans?.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Existing image ${i + 1}`}
                  title="Edit this image"
                  onClick={() => setSelectedSpanIdx(i)}
                  className={`absolute rounded-sm outline-1 transition-colors ${
                    selectedSpanIdx === i
                      ? 'bg-brand-200/50 outline-brand-500'
                      : 'bg-transparent outline-transparent hover:bg-brand-200/50 hover:outline-brand-400'
                  }`}
                  style={{
                    left: `${s.xFrac * 100}%`,
                    top: `${s.yFrac * 100}%`,
                    width: `${s.wFrac * 100}%`,
                    height: `${s.hFrac * 100}%`,
                  }}
                />
              ))}
            </div>
          )}
          {display &&
            pageItems.map((item) => {
              const isEditing = editingId === item.id && item.type === 'text';
              const inkBox = item.type === 'ink' ? inkBBox(item.points, item.widthFrac) : null;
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
                        : item.type === 'ink'
                          ? {
                              left: `${inkBox!.xFrac * 100}%`,
                              top: `${inkBox!.yFrac * 100}%`,
                              width: `${inkBox!.wFrac * 100}%`,
                              height: `${inkBox!.hFrac * 100}%`,
                            }
                          : {
                              left: `${item.xFrac * 100}%`,
                              top: `${item.yFrac * 100}%`,
                              width: `${item.wFrac * 100}%`,
                              height: item.type === 'image' && item.hFrac !== undefined ? `${item.hFrac * 100}%` : undefined,
                            }
                  }
                >
                  {!isEditing && (
                    <>
                      {item.type === 'image' ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.src}
                          alt="Placed item"
                          className={`pointer-events-none ${item.hFrac !== undefined ? 'h-full w-full' : 'w-full'}`}
                          draggable={false}
                        />
                      ) : item.type === 'rect' ? null : item.type === 'ink' ? (
                        <svg
                          className="pointer-events-none h-full w-full"
                          viewBox="0 0 1 1"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          {inkSegmentPoints(item.points, item.breaks).map((seg, si) => (
                            <polyline
                              key={si}
                              points={seg}
                              fill="none"
                              stroke={item.color}
                              strokeWidth={item.widthFrac * display.w}
                              vectorEffect="non-scaling-stroke"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          ))}
                        </svg>
                      ) : (
                        <span className="pointer-events-none">{item.text}</span>
                      )}
                    </>
                  )}
                  {selectedId === item.id && item.type !== 'ink' && (
                    <>
                      <span
                        role="button"
                        aria-label="Resize"
                        tabIndex={0}
                        onPointerDown={(e) => onItemPointerDown(e, item, 'resize')}
                        className="absolute -bottom-2 -right-2 h-5 w-5 cursor-se-resize rounded-full border-2 border-white bg-brand-600 shadow"
                      />
                      {item.type === 'image' && (
                        <>
                          <span
                            role="button"
                            aria-label="Resize width"
                            tabIndex={0}
                            onPointerDown={(e) => onItemPointerDown(e, item, 'resize-e')}
                            className="absolute -right-2 top-1/2 h-5 w-5 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-white bg-brand-600 shadow"
                          />
                          <span
                            role="button"
                            aria-label="Resize height"
                            tabIndex={0}
                            onPointerDown={(e) => onItemPointerDown(e, item, 'resize-s')}
                            className="absolute -bottom-2 left-1/2 h-5 w-5 -translate-x-1/2 cursor-ns-resize rounded-full border-2 border-white bg-brand-600 shadow"
                          />
                        </>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          {/* active search result highlight */}
          {display && activeResult && activeResult.pageIndex === pageIdx && (
            <div
              className="pointer-events-none absolute rounded-sm bg-yellow-300/60 outline-2 outline-yellow-500"
              style={{
                left: `${activeResult.span.xFrac * 100}%`,
                top: `${activeResult.span.yFrac * 100}%`,
                width: `${activeResult.span.wFrac * 100}%`,
                height: `${activeResult.span.hFrac * 110}%`,
              }}
            />
          )}
          {/* live pencil stroke */}
          {display && stroke && stroke.length > 0 && (
            <svg
              className="pointer-events-none absolute left-0 top-0"
              width={display.w}
              height={display.h}
              aria-hidden="true"
            >
              <polyline
                points={stroke.map((p) => `${p.xFrac * display.w},${p.yFrac * display.h}`).join(' ')}
                fill="none"
                stroke={inkColor}
                strokeWidth={inkWidth * display.w}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
          {/* crop gesture overlay — sits exactly over the cropping item */}
          {display &&
            (() => {
              const cropping = items.find((it) => it.id === croppingId);
              if (!cropping || cropping.type !== 'image' || cropping.pageIndex !== pageIdx || !cropRect) return null;
              return (
                <div
                  ref={cropBoxRef}
                  className="absolute select-none touch-none"
                  style={{
                    left: `${cropping.xFrac * 100}%`,
                    top: `${cropping.yFrac * 100}%`,
                    width: `${cropping.wFrac * 100}%`,
                    height: `${itemHFrac(cropping) * 100}%`,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={cropping.src} alt="" className="pointer-events-none w-full" draggable={false} />
                  <div className="absolute inset-0 overflow-hidden">
                    <div
                      className="absolute"
                      style={{
                        left: `${cropRect.l * 100}%`,
                        top: `${cropRect.t * 100}%`,
                        width: `${(cropRect.r - cropRect.l) * 100}%`,
                        height: `${(cropRect.b - cropRect.t) * 100}%`,
                        boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.55)',
                        outline: '2px solid white',
                      }}
                    >
                      {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                        <span
                          key={corner}
                          role="button"
                          aria-label={`Crop handle ${corner}`}
                          tabIndex={0}
                          onPointerDown={(e) => onCropHandleDown(e, corner)}
                          onPointerMove={onCropHandleMove}
                          onPointerUp={onCropHandleUp}
                          className={`absolute h-5 w-5 rounded-full border-2 border-white bg-brand-600 shadow ${
                            corner === 'nw'
                              ? '-left-2 -top-2 cursor-nwse-resize'
                              : corner === 'ne'
                                ? '-right-2 -top-2 cursor-nesw-resize'
                                : corner === 'sw'
                                  ? '-bottom-2 -left-2 cursor-nesw-resize'
                                  : '-bottom-2 -right-2 cursor-nwse-resize'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}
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
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label="Close panel" title="Close panel">
                <XIcon className="h-4 w-4" aria-hidden="true" />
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
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label="Close panel" title="Close panel">
                <XIcon className="h-4 w-4" aria-hidden="true" />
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

      {/* Selected image options */}
      {selected?.type === 'image' && croppingId !== selected.id && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-slate-700">Image options</p>
            <div className="flex gap-2">
              <Button
                size="md"
                variant="ghost"
                onClick={() =>
                  reorderSelected(items.indexOf(selected) === items.length - 1 ? 'back' : 'front')
                }
                title="Change stacking order"
              >
                {items.indexOf(selected) === items.length - 1 ? (
                  <ArrowUpToLine className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                )}
                Stack
              </Button>
              <Button size="md" variant="ghost" onClick={() => removeItem(selected.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Remove
              </Button>
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label="Close panel" title="Close panel">
                <XIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <p className="text-xs font-medium text-slate-500">Transform</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <Button size="md" variant="secondary" disabled={transformBusy} onClick={() => transformSelectedImage('rotate-l')}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Rotate left
            </Button>
            <Button size="md" variant="secondary" disabled={transformBusy} onClick={() => transformSelectedImage('rotate-r')}>
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              Rotate right
            </Button>
            <Button size="md" variant="secondary" disabled={transformBusy} onClick={() => transformSelectedImage('flip-h')}>
              <FlipHorizontal className="h-4 w-4" aria-hidden="true" />
              Flip
            </Button>
            <Button size="md" variant="secondary" disabled={transformBusy} onClick={() => transformSelectedImage('flip-v')}>
              <FlipVertical className="h-4 w-4" aria-hidden="true" />
              Flip vertical
            </Button>
            <Button size="md" variant="secondary" disabled={transformBusy} onClick={startCrop}>
              <Crop className="h-4 w-4" aria-hidden="true" />
              Crop
            </Button>
          </div>
          <p className="mt-2 text-xs text-slate-400">Drag to move · corner handle keeps the shape · side handles stretch width/height.</p>
        </div>
      )}

      {/* Selected ink (pencil drawing / cross mark) */}
      {selected?.type === 'ink' && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-slate-700">Drawing</p>
            <div className="flex gap-2">
              <Button size="md" variant="ghost" onClick={() => removeItem(selected.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Remove
              </Button>
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label="Close panel" title="Close panel">
                <XIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Color</p>
              <div className="mt-1.5 flex gap-2">
                {INK_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Drawing color ${c}`}
                    aria-pressed={selected.color === c}
                    onClick={() => updateItem(selected.id, { color: c })}
                    className={`h-7 w-7 rounded-full ring-2 ring-offset-2 transition-all ${selected.color === c ? 'ring-brand-600' : 'ring-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Stroke width</p>
              <Range
                min={0.002}
                max={0.02}
                step={0.002}
                value={selected.widthFrac}
                onChange={(e) => updateItem(selected.id, { widthFrac: Number(e.target.value) })}
                className="mt-2"
                aria-label="Stroke width"
              />
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-400">Drag to move the whole drawing.</p>
        </div>
      )}

      {/* Existing-image panel (Edit Images mode) */}
      {tool === 'editimages' && !croppingId && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          {spanError ? (
            <p className="text-sm text-slate-500">
              Couldn&apos;t detect images on this page — use White-out to cover them manually.
            </p>
          ) : selectedSpanIdx !== null && imageSpans?.[selectedSpanIdx] ? (
            (() => {
              const span = imageSpans[selectedSpanIdx];
              return (
                <>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-700">Existing image</p>
                    <Button size="md" variant="ghost" onClick={() => setSelectedSpanIdx(null)} aria-label="Close panel" title="Close panel">
                      <XIcon className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {span.previewUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={span.previewUrl}
                        alt="Existing image preview"
                        className="max-h-16 max-w-32 rounded border border-slate-200"
                      />
                    )}
                    <Button
                      size="md"
                      disabled={!span.previewUrl}
                      title={span.previewUrl ? 'Lift this image out as a movable, resizable object' : "This image format can't be edited here — use Replace"}
                      onClick={() => editExistingImage(span)}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                      Edit
                    </Button>
                    <label
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
                      title="Swap this image with one of yours"
                    >
                      Replace…
                      <input
                        type="file"
                        accept="image/png,image/jpeg"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) replaceSpan(span, f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <Button size="md" variant="secondary" onClick={() => coverSpan(span)}>
                      <Eraser className="h-4 w-4" aria-hidden="true" />
                      Cover
                    </Button>
                  </div>
                  <p className="mt-2 text-xs text-slate-400">
                    Edit lifts the image out as a movable, resizable object · Replace swaps in your
                    picture · Cover paints a background-colored box over it. The original pixels stay
                    underneath, just like white-out.
                  </p>
                </>
              );
            })()
          ) : (
            <p className="text-sm text-slate-500">
              Hover an image on the page and click it to replace or cover it. (Image {imageSpans?.length ?? 0} found on this page.)
            </p>
          )}
        </div>
      )}

      {signPadOpen && <SignaturePad onInsert={insertSignature} onClose={() => setSignPadOpen(false)} />}
    </div>
  );
}
