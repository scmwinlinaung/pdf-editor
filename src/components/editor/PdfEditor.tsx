'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  Image as ImageIcon,
  Images,
  Move,
  MousePointerClick,
  PenLine,
  Redo2,
  RotateCcw,
  RotateCw,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { getPdfJs } from '@/lib/pdf/pdfjs';
import { loadPdf } from '@/lib/pdf/pdfLib';
import { fileToUint8Array } from '@/lib/files';
import type { EditorImageItem, EditorItem, EditorRectItem } from '@/lib/tools/annotate';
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
  const [tool, setTool] = useState<'move' | 'edittext' | 'editimages'>('move');
  const [textSpans, setTextSpans] = useState<TextSpan[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  // Edit Images mode: detected existing-image boxes + crop gesture state
  const [imageSpans, setImageSpans] = useState<ImageSpan[] | null>(null);
  const [spanError, setSpanError] = useState(false);
  const [selectedSpanIdx, setSelectedSpanIdx] = useState<number | null>(null);
  const [croppingId, setCroppingId] = useState<string | null>(null);
  const [cropRect, setCropRect] = useState<CropEdges | null>(null);
  const [transformBusy, setTransformBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [wrapperW, setWrapperW] = useState(0);
  const cropBoxRef = useRef<HTMLDivElement>(null);
  const cropDragRef = useRef<{ corner: 'nw' | 'ne' | 'sw' | 'se' } | null>(null);
  const pdfLibDocRef = useRef<Awaited<ReturnType<typeof loadPdf>> | null>(null);
  const spansCacheRef = useRef<Map<number, ImageSpan[]>>(new Map());
  const spanUrlsRef = useRef<string[]>([]);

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
    pdfLibDocRef.current = null;
    setImageSpans(null);
    setSelectedSpanIdx(null);
  }, [doc]);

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
    if (croppingId) return; // the crop gesture owns the pointer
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
    setSelectedSpanIdx(null);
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

  /** Item height as a fraction of page height. */
  function itemHFrac(item: EditorImageItem): number {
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
        // box swaps around the fixed visual center
        const wFrac2 = sel.wFrac * sel.aspect;
        const hFrac2 = sel.wFrac * (display ? display.w / display.h : 1);
        patch.wFrac = wFrac2;
        patch.xFrac = sel.xFrac + sel.wFrac / 2 - wFrac2 / 2;
        patch.yFrac = sel.yFrac + itemHFrac(sel) / 2 - hFrac2 / 2;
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
        if (croppingId) cancelCrop();
        else if (placingId) setPlacingId(null);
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
  }, [selectedId, placingId, items, croppingId]);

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
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setPlacingId(null);
                cancelCrop();
                setTool((t) => (t === 'editimages' ? 'move' : 'editimages'));
              }}
              aria-pressed={tool === 'editimages'}
              className={toolBtn(tool === 'editimages')}
              title="Replace, cover, or delete images already on the page"
            >
              <Images className="h-5 w-5" aria-hidden="true" />
              Edit Images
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
          <p className="mt-2 text-xs text-slate-400">Drag to move · blue handle to resize · Duplicate/Delete in the toolbar.</p>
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
                  <p className="mb-2 text-sm font-bold text-slate-700">Existing image</p>
                  <div className="flex flex-wrap items-center gap-3">
                    {span.previewUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={span.previewUrl}
                        alt="Existing image preview"
                        className="max-h-16 max-w-32 rounded border border-slate-200"
                      />
                    )}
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
                    Replace swaps in your picture · Cover paints a background-colored box over it
                    (tweak its color after covering). To remove it entirely, cover it — the original
                    pixels stay underneath, just like white-out.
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
