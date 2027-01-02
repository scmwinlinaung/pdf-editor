'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Search, X as XIcon } from 'lucide-react';
import { setPendingFiles } from '@/lib/pendingFiles';
import type { EditorImageItem, EditorInkItem, EditorItem, EditorRectItem, EditorStampItem, EditorTextItem, StampBorder } from '@/lib/tools/annotate';
import { stampLayout, STAMP_BORDER_W, STAMP_DOUBLE_INSET, STAMP_LINE_HEIGHT, STAMP_PAD_X } from '@/lib/tools/annotate';
import type { ImageSpan } from '@/lib/tools/imageSpans';
import { cropImage, flipImage, loadImage, rotateImage, sampleCoverColor } from '@/lib/tools/imageTransforms';
import {
  canUseOriginalFont,
  getStampFontFor,
  hasTextStyleChange,
  isWinAnsi,
} from '@/lib/pdf/fonts';
import { ensurePreviewWebfont, resolvePreviewFont } from './previewFonts';
import { SignaturePad } from './SignaturePad';
import { StampPad } from './StampPad';
import { inkBBox, inkSegmentPoints } from './inkGeometry';
import { EditorToolbar, ZOOM_MIN, ZOOM_MAX } from './toolbar/EditorToolbar';
import { ItemPanels } from './panels/ItemPanels';
import { RedactPanel } from './panels/RedactPanel';
import { usePdfDocument, MAX_THUMBS } from './hooks/usePdfDocument';
import { usePageRender } from './hooks/usePageRender';
import { useEditorTextSpans, type TextSpan } from './hooks/useEditorTextSpans';
import { useDocumentSearch } from './hooks/useDocumentSearch';
import { useImageSpans } from './hooks/useImageSpans';
import { useVoiceAssistant } from './voice/useVoiceAssistant';
import { VoicePanel } from './voice/VoicePanel';
import { resolveFeedback, type VoiceCommandMatch } from '@/lib/voice/commands';
import { REDACT_CATEGORIES, redactMatchKey, scanForSensitive, type RedactCategory, type RedactMatch } from '@/lib/tools/redactScan';
import {
  findDeleteMatches,
  groupSpansIntoLines,
  resolveDeleteDecision,
  type DeleteCandidate,
  type OriginalLine,
} from '@/lib/voice/deleteMatch';
import { useLocale } from '@/i18n/LocaleProvider';
import { clientLocalePath } from '@/i18n/toolCards';
import { EDITOR_TOOLS_UI } from '@/i18n/toolUi/editor';

interface PdfEditorProps {
  file: File;
  mode: 'sign' | 'edit';
  items: EditorItem[];
  onChange: (items: EditorItem[]) => void;
  /** Toolbar Done button (pdfmaster-style). */
  onDone?: () => void;
  doneDisabled?: boolean;
  doneLabel?: string;
  /** direct export from the toolbar (see EditorToolbarProps.onExport) */
  onExport?: (kind: 'pdf' | 'word' | 'excel') => void;
  /** direct print from the toolbar (see EditorToolbarProps.onPrint) */
  onPrint?: () => void;
  exportBusy?: boolean;
}

let idCounter = 0;
const nextId = () => `item-${Date.now()}-${idCounter++}`;

/** Approximate Helvetica-Bold metrics — one paint of slightly-off wrap beats
 * a missing stamp box while the real probe font (getStampFontFor) loads. */
const STAMP_FONT_FALLBACK = { widthOfTextAtSize: (s: string, size: number) => s.length * size * 0.58 };
type StampMetricsFont = { widthOfTextAtSize(s: string, size: number): number };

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
export function PdfEditor({ file, mode, items, onChange, onDone, doneDisabled = false, doneLabel = 'Done', onExport, onPrint, exportBusy }: PdfEditorProps) {
  const { locale, fmt } = useLocale();
  const ui = EDITOR_TOOLS_UI[locale];
  // phones render the item-options panel IN the toolbar flow (a floating
  // bottom card covered items just placed, e.g. signatures); desktop keeps
  // the bottom-right inspector. One instance at a time — duplicate panels
  // break getByText strict-mode in tests.
  const [inlinePanels, setInlinePanels] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const apply = () => setInlinePanels(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placingId, setPlacingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [signPadOpen, setSignPadOpen] = useState(false);
  const [stampPadOpen, setStampPadOpen] = useState(false);
  // stamp overlay measures with the same fonts the burn embeds — Helvetica-Bold
  // is free (standard-14); NotoSans-Bold is warmed lazily by insertStamp
  const [stampFonts, setStampFonts] = useState<Record<'win' | 'uni', StampMetricsFont>>({ win: STAMP_FONT_FALLBACK, uni: STAMP_FONT_FALLBACK });
  useEffect(() => {
    let on = true;
    getStampFontFor('A')
      .then((f) => {
        if (on) setStampFonts((s) => ({ ...s, win: f }));
      })
      .catch(() => {});
    return () => {
      on = false;
    };
  }, []);
  const [tool, setTool] = useState<'move' | 'edittext' | 'editimages' | 'draw'>('move');
  const [textSpans, setTextSpans] = useState<TextSpan[] | null>(null);
  // Edit Images mode: crop gesture state (detected spans live in useImageSpans)
  const [croppingId, setCroppingId] = useState<string | null>(null);
  const [cropRect, setCropRect] = useState<CropEdges | null>(null);
  const [transformBusy, setTransformBusy] = useState(false);
  // Pencil (freehand ink) state
  const [stroke, setStroke] = useState<Array<{ xFrac: number; yFrac: number }> | null>(null);
  const [inkColor, setInkColor] = useState('#dc2626');
  const [inkWidth, setInkWidth] = useState(0.004);
  // Zoom — 1 = fit page width
  const [zoom, setZoom] = useState(1);
  const router = useRouter();
  const cropBoxRef = useRef<HTMLDivElement>(null);
  const cropDragRef = useRef<{ corner: 'nw' | 'ne' | 'sw' | 'se' } | null>(null);
  // voice delete/edit-by-content: matches remembered for "delete them all" +
  // the ambiguous-match highlight overlay (orange boxes)
  const lastDeleteMatchesRef = useRef<DeleteCandidate[]>([]);
  const [voiceMatches, setVoiceMatches] = useState<DeleteCandidate[] | null>(null);
  // intelligent redaction: category scan → review → apply black redact rects
  const [redactOpen, setRedactOpen] = useState(false);
  const [redactCats, setRedactCats] = useState<RedactCategory[]>(REDACT_CATEGORIES.map((c) => c.id));
  const [redactMatches, setRedactMatches] = useState<RedactMatch[] | null>(null);
  const [redactDismissed, setRedactDismissed] = useState<ReadonlySet<string>>(new Set());
  const [redactScanning, setRedactScanning] = useState(false);

  const { doc, numPages, pageIdx, setPageIdx, thumbs, loadError, setLoadError } = usePdfDocument(file);
  const { canvasRef, wrapperRef, wrapperW, display } = usePageRender(doc, pageIdx, zoom, setLoadError);
  const { extractSpans, getCachedSpans } = useEditorTextSpans(doc);
  const {
    searchOpen,
    setSearchOpen,
    searchQuery,
    setSearchQuery,
    searching,
    searchResults,
    searchIdx,
    activeResult,
    closeSearch,
    cycleResult,
  } = useDocumentSearch(doc, getCachedSpans, setPageIdx);
  const { imageSpans, spanError, selectedSpanIdx, setSelectedSpanIdx } = useImageSpans(tool, doc, pageIdx, file);

  // undo/redo history
  const pastRef = useRef<EditorItem[][]>([]);
  const futureRef = useRef<EditorItem[][]>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  // prevents textarea blur from closing/discarding inline editing when the
  // user clicks or drags a control inside the Text options panel
  const keepEditingRef = useRef(false);
  const [, setHistV] = useState(0);
  const bumpHist = () => setHistV((v) => v + 1);

  function handlePanelPointerDown() {
    keepEditingRef.current = true;
    const release = () => {
      setTimeout(() => {
        keepEditingRef.current = false;
      }, 0);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  }

  /** Push current items onto the undo stack and apply the next state. */
  function commit(next: EditorItem[]) {
    pastRef.current = [...pastRef.current.slice(-49), itemsRef.current];
    futureRef.current = [];
    itemsRef.current = next;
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
    const next = itemsRef.current.map((it) => (it.id === id ? ({ ...it, ...patch } as EditorItem) : it));
    itemsRef.current = next;
    onChange(next);
  }

  function removeItem(id: string) {
    commit(itemsRef.current.filter((it) => it.id !== id));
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

  /** Hand the (unedited) original file to another tool via the homepage handoff. */
  function handOff(slug: string) {
    setPendingFiles([file]);
    router.push(clientLocalePath(slug, locale));
  }

  const pageItems = items.filter((it) => it.pageIndex === pageIdx);

  /** Create a white-backed, pre-filled text item over existing text. The
   * span's original color, font family, weight, and /BaseFont ride along so
   * the replacement keeps the original look (see getOriginalFont /
   * cssFontStack). Closing the editor without a text change removes the
   * item again — the untouched original glyphs are the exact look. */
  function editExistingText(span: TextSpan) {
    const color = span.color ?? '#111827';
    const item: EditorItem = {
      id: nextId(),
      type: 'text',
      pageIndex: pageIdx,
      xFrac: span.xFrac,
      yFrac: Math.max(span.yFrac, 0),
      text: span.str,
      fontSizeFrac: span.fontSizeFrac,
      color,
      fontFamily: span.fontFamily,
      bold: span.bold,
      italic: span.italic,
      black: span.black,
      origText: span.str,
      origFontName: span.origFontName,
      origFontSizeFrac: span.fontSizeFrac,
      origColor: color,
      origFontFamily: span.fontFamily,
      origBold: span.bold,
      origItalic: span.italic,
      origBlack: span.black,
      backgroundColor: '#ffffff',
      wFrac: Math.min(span.wFrac + 0.02, 0.9),
    };
    commit([...itemsRef.current, item]);
    setSelectedId(item.id);
    setPlacingId(null);
    // open the inline editor immediately — typing updates the page live
    setEditingId(item.id);
  }

  /** Close the inline text editor. A span edit whose text AND style were kept
   * identical is a no-op cover — drop it so the original (exact font and
   * metrics) stays visible instead of a white box + redraw. Style-only edits
   * (size, color, family, weight, italic) are preserved and burned. */
  function closeTextEditor() {
    const editing = editingId
      ? (itemsRef.current.find((it) => it.id === editingId) as EditorTextItem | undefined)
      : undefined;
    if (
      editing?.origText !== undefined &&
      editing.text === editing.origText &&
      !hasTextStyleChange(editing)
    ) {
      removeItem(editing.id);
      return;
    }
    setEditingId(null);
  }

  // --- voice delete/edit-by-content helpers ---

  /** Approximate highlight box for a placed text item (mirrors the overlay's 60% width default). */
  function placedTextBox(it: EditorTextItem) {
    const wOverH = display ? display.w / display.h : 1 / 1.294;
    const wFrac = it.wFrac ?? Math.min(0.6, Math.max(0.08, it.text.length * it.fontSizeFrac * 0.6));
    return { xFrac: it.xFrac, yFrac: it.yFrac, wFrac, hFrac: it.fontSizeFrac * 1.5 * wOverH };
  }

  /** Is `box` essentially hidden under already-committed white rects? Guards against stacking duplicate voice covers. */
  function isCoveredByWhiteOut(
    box: { xFrac: number; yFrac: number; wFrac: number; hFrac: number },
    pageIndex: number,
    rects: EditorRectItem[],
  ): boolean {
    let covered = 0;
    for (const r of rects) {
      if (r.pageIndex !== pageIndex) continue;
      const w = Math.min(box.xFrac + box.wFrac, r.xFrac + r.wFrac) - Math.max(box.xFrac, r.xFrac);
      const h = Math.min(box.yFrac + box.hFrac, r.yFrac + r.hFrac) - Math.max(box.yFrac, r.yFrac);
      if (w > 0 && h > 0) covered += w * h;
    }
    return covered >= box.wFrac * box.hFrac * 0.9;
  }

  /** All original-text lines in the document, current page first. */
  async function collectOriginalLines(): Promise<OriginalLine[]> {
    if (!doc || !numPages) return [];
    const order = [pageIdx + 1, ...Array.from({ length: numPages }, (_, i) => i + 1).filter((p) => p !== pageIdx + 1)];
    const out: OriginalLine[] = [];
    for (const p of order) {
      try {
        out.push(...groupSpansIntoLines(p - 1, await getCachedSpans(p)));
      } catch {
        // skip unreadable pages
      }
    }
    return out;
  }

  /** Drop original-text candidates whose matched box is already hidden under a
   * committed white-out — covers both whole-line boxes and partial matches
   * ("delete alpha" inside "Alpha 2"), so repeating a command doesn't stack
   * duplicate covers or re-report already-hidden text. */
  function filterUncovered(ranked: DeleteCandidate[]): DeleteCandidate[] {
    const rects = items.filter((it): it is EditorRectItem => it.type === 'rect' && it.color.toLowerCase() === '#ffffff');
    return ranked.filter((m) => m.kind === 'placed' || !m.box || !isCoveredByWhiteOut(m.box, m.pageIndex, rects));
  }

  /** White-out cover over a matched original-text box (slight over-coverage pad). */
  function whiteOutRect(m: DeleteCandidate): EditorRectItem {
    const b = m.box!;
    return {
      id: nextId(),
      type: 'rect',
      pageIndex: m.pageIndex,
      xFrac: Math.max(b.xFrac - 0.002, 0),
      yFrac: Math.max(b.yFrac - 0.001, 0),
      wFrac: Math.min(b.wFrac + 0.004, 1),
      hFrac: Math.min(b.hFrac + 0.003, 1),
      color: '#ffffff',
    };
  }

  /** Act on a lone delete match: true-remove placed items, cover original text. */
  function applyDeleteCandidate(m: DeleteCandidate): string {
    if (m.kind === 'placed' && m.itemId) {
      removeItem(m.itemId);
      return `Removed "${m.text}"${m.pageIndex !== pageIdx ? ` from page ${m.pageIndex + 1}` : ''}`;
    }
    const rect = whiteOutRect(m);
    commit([...items, rect]);
    setSelectedId(rect.id);
    if (m.pageIndex !== pageIdx) setPageIdx(m.pageIndex);
    lastDeleteMatchesRef.current = [];
    setVoiceMatches(null);
    return `Covered "${m.text}" with a white-out box on page ${m.pageIndex + 1}`;
  }

  /** Editable white-backed text item over an original-text line (voice edit
   * path). The member spans' first-known color/family/weight and /BaseFont
   * ride along so the replacement keeps the original look. */
  function editExistingLine(line: OriginalLine) {
    const color = line.spans.find((s) => s.color)?.color ?? '#111827';
    const family = line.spans.find((s) => s.fontFamily)?.fontFamily;
    const bold = line.spans.some((s) => s.bold);
    const italic = line.spans.some((s) => s.italic);
    const black = line.spans.some((s) => s.black);
    const fontSizeFrac = line.fontSizeFrac ?? line.box.hFrac;
    const origFontName = line.spans.find((s) => s.origFontName)?.origFontName;
    const item: EditorTextItem = {
      id: nextId(),
      type: 'text',
      pageIndex: line.pageIndex,
      xFrac: line.box.xFrac,
      yFrac: Math.max(line.box.yFrac, 0),
      text: line.text,
      fontSizeFrac,
      color,
      fontFamily: family,
      bold: bold || undefined,
      italic: italic || undefined,
      black: black || undefined,
      origText: line.text,
      origFontName,
      origFontSizeFrac: fontSizeFrac,
      origColor: color,
      origFontFamily: family,
      origBold: bold || undefined,
      origItalic: italic || undefined,
      origBlack: black || undefined,
      backgroundColor: '#ffffff',
      wFrac: Math.min(line.box.wFrac + 0.02, 0.9),
    };
    commit([...itemsRef.current, item]);
    setSelectedId(item.id);
    setPlacingId(null);
    setEditingId(item.id);
    if (line.pageIndex !== pageIdx) setPageIdx(line.pageIndex);
  }

  // --- intelligent redaction ---

  async function runRedactScan() {
    setRedactScanning(true);
    try {
      const lines = await collectOriginalLines();
      setRedactMatches(scanForSensitive(lines, redactCats));
      setRedactDismissed(new Set());
    } catch {
      setRedactMatches([]);
    } finally {
      setRedactScanning(false);
    }
  }

  /** Review-first: selected matches become black redact rects in one commit —
   * a single undo step. Pages with redact rects are flattened at download. */
  function applyRedactions() {
    const active = (redactMatches ?? []).filter((m) => !redactDismissed.has(redactMatchKey(m)));
    if (!active.length) return;
    const rects: EditorRectItem[] = active.map((m) => ({
      id: nextId(),
      type: 'rect',
      pageIndex: m.pageIndex,
      xFrac: Math.max(m.box.xFrac - 0.001, 0),
      yFrac: Math.max(m.box.yFrac - 0.001, 0),
      wFrac: Math.min(m.box.wFrac + 0.002, 1),
      hFrac: Math.min(m.box.hFrac + 0.002, 1),
      color: '#111111',
      redact: true,
    }));
    commit([...items, ...rects]);
    setSelectedId(null);
    setRedactOpen(false);
    setRedactMatches(null);
    setRedactDismissed(new Set());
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
    /** set for stamp items — the corner handle scales the whole mark */
    stamp?: boolean;
    origFontSize?: number;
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
        item.type === 'rect' || item.type === 'image' || item.type === 'stamp'
          ? item.wFrac
          : item.type === 'text'
            ? (item.wFrac ?? 0.4)
            : 0,
      origH: isImage ? itemHFrac(item) : item.type === 'rect' ? item.hFrac : 0,
      aspect: item.type === 'image' ? item.aspect : 1,
      rect: item.type === 'rect',
      stretched: isImage ? stretched : undefined,
      origPoints: item.type === 'ink' ? item.points : undefined,
      stamp: item.type === 'stamp',
      origFontSize: item.type === 'stamp' ? item.fontSizeFrac : undefined,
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
    } else if (drag.stamp) {
      // corner on a stamp grows the whole mark — width AND font size keep
      // their proportion, so text, padding, and border scale together
      const dx = (e.clientX - drag.startX) / display.w;
      const newW = Math.min(Math.max(drag.origW + dx, 0.05), 1);
      const ratio = newW / Math.max(drag.origW, 1e-6);
      updateItem(drag.id, {
        wFrac: newW,
        fontSizeFrac: Math.min(Math.max((drag.origFontSize ?? 0.07) * ratio, 0.01), 0.2),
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
        // center the image/box/stamp horizontally on the tap point
        const wFrac =
          pending && (pending.type === 'image' || pending.type === 'rect' || pending.type === 'stamp')
            ? pending.wFrac
            : 0.4;
        updateItem(placingId, {
          xFrac: Math.min(Math.max(xFrac - wFrac / 2, 0), 1 - wFrac),
          yFrac: Math.max(yFrac, 0),
        });
      }
      setPlacingId(null);
      return;
    }
    if (editingId) closeTextEditor();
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

  /** Voice variant of addText — arrives with its content, opens inline like the toolbar flow. */
  function addTextSaying(text: string) {
    const at = visibleCenterFrac();
    const item: EditorItem = {
      id: nextId(),
      type: 'text',
      pageIndex: pageIdx,
      xFrac: at.xFrac,
      yFrac: at.yFrac,
      text,
      fontSizeFrac: 0.03,
      color: '#111827',
      wFrac: 0.4,
    };
    commit([...items, item]);
    setSelectedId(item.id);
    setPlacingId(null);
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

  /** StampPad → item: prefit the box to the text's natural width (so it never
   * shows empty padding), then tap-to-place like Sign. Also warms the unicode
   * probe font so the overlay measures CJK stamps exactly. */
  async function insertStamp(cfg: { text: string; color: string; rotDeg: number; opacity: number; border: StampBorder }) {
    setStampPadOpen(false);
    const fs = 0.07;
    const K = 1000;
    const font = await getStampFontFor(cfg.text).catch(() => STAMP_FONT_FALLBACK);
    setStampFonts((s) => ({ ...s, uni: font }));
    const widest = Math.max(...cfg.text.split('\n').map((l) => font.widthOfTextAtSize(l, fs * K))) / K;
    const item: EditorStampItem = {
      id: nextId(),
      type: 'stamp',
      pageIndex: pageIdx,
      xFrac: 0.3,
      yFrac: 0.4,
      wFrac: Math.min(Math.max(widest + 2 * STAMP_PAD_X * fs, 0.2), 0.85),
      text: cfg.text,
      fontSizeFrac: fs,
      color: cfg.color,
      rotDeg: cfg.rotDeg,
      opacity: cfg.opacity,
      border: cfg.border,
    };
    commit([...items, item]);
    setSelectedId(item.id);
    setPlacingId(item.id);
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

  // Lazily load an OFL webfont stylesheet when editing an existing span whose
  // embedded font isn't installed locally, so inline preview matches export.
  const editingItem = editingId ? items.find((it) => it.id === editingId) ?? null : null;
  const previewFontTarget =
    editingItem?.type === 'text'
      ? editingItem
      : selected?.type === 'text'
        ? selected
        : null;
  const previewFontSpec = previewFontTarget
    ? resolvePreviewFont({
        text: previewFontTarget.text,
        fontFamily: previewFontTarget.fontFamily,
        origFontName: previewFontTarget.origFontName,
        useOriginal: canUseOriginalFont(previewFontTarget),
        bold: previewFontTarget.bold,
        italic: previewFontTarget.italic,
        black: previewFontTarget.black,
      })
    : null;
  useEffect(() => {
    if (previewFontSpec?.webfontFamily) {
      ensurePreviewWebfont(previewFontSpec.webfontFamily, {
        bold: previewFontSpec.fontWeight >= 700,
        italic: previewFontSpec.fontStyle === 'italic',
      });
    }
  }, [previewFontSpec?.webfontFamily, previewFontSpec?.fontWeight, previewFontSpec?.fontStyle]);

  /** Voice-command dispatch — returns a feedback message, or null when the
   * action couldn't run (unknown context, out-of-range page, nothing selected).
   * Also receives the raw transcript for unknown speech: while a text field is
   * open for editing, the utterance becomes the field's new content (dictation). */
  async function voiceDispatch(match: VoiceCommandMatch | null, transcript: string): Promise<string | null> {
    if (!match) {
      const editing = editingId ? items.find((it) => it.id === editingId) : null;
      if (!editing || editing.type !== 'text') return null;
      const text = transcript.trim();
      if (!text) return null;
      snapshot();
      updateItem(editing.id, { text });
      return `Field now says "${text}"`;
    }
    // stale-highlight cleanup: any unrelated command clears voice match highlights/memory
    if (!['delete-content', 'delete-all-matches', 'edit-content', 'edit-content-to'].includes(match.id)) {
      lastDeleteMatchesRef.current = [];
      setVoiceMatches(null);
    }
    switch (match.id) {
      case 'go-to-page': {
        const page = Number(match.args.page);
        if (!numPages || page < 1 || page > numPages) return null;
        setPageIdx(page - 1);
        return `Page ${page}`;
      }
      case 'next-page': {
        if (!numPages) return null;
        const next = Math.min(pageIdx + 1, numPages - 1);
        setPageIdx(next);
        return `Page ${next + 1}`;
      }
      case 'prev-page': {
        const prev = Math.max(pageIdx - 1, 0);
        setPageIdx(prev);
        return `Page ${prev + 1}`;
      }
      case 'zoom-in': {
        const z = Math.min(ZOOM_MAX, zoom + 0.25);
        setZoom(z);
        return `Zoomed to ${Math.round(z * 100)}%`;
      }
      case 'zoom-out': {
        const z = Math.max(ZOOM_MIN, zoom - 0.25);
        setZoom(z);
        return `Zoomed to ${Math.round(z * 100)}%`;
      }
      case 'zoom-reset':
        setZoom(1);
        return 'Zoom reset';
      case 'undo':
        undo();
        return 'Undone';
      case 'redo':
        redo();
        return 'Redone';
      case 'add-text-saying':
        addTextSaying(String(match.args.text));
        return `Added text "${match.args.text}"`;
      case 'add-text':
        addText();
        return 'Text box added';
      case 'search-for':
        setSearchOpen(true);
        setSearchQuery(String(match.args.query));
        return `Searching for "${match.args.query}"`;
      case 'close-search':
        closeSearch();
        return 'Search closed';
      case 'delete-selected':
        if (!selectedId) return null;
        removeItem(selectedId);
        return 'Removed the selected item';
      case 'delete-content': {
        const content = String(match.args.content ?? '');
        const lines = await collectOriginalLines();
        const placedInputs = items
          .filter((it): it is EditorTextItem => it.type === 'text')
          .map((it) => ({ id: it.id, pageIndex: it.pageIndex, text: it.text, box: placedTextBox(it) }));
        const decision = resolveDeleteDecision(filterUncovered(findDeleteMatches(content, placedInputs, lines, pageIdx)));
        if (decision.outcome === 'none') {
          lastDeleteMatchesRef.current = [];
          setVoiceMatches(null);
          return `Couldn't find "${content}" — try "search for ${content}" to check the wording.`;
        }
        if (decision.outcome === 'ambiguous') {
          lastDeleteMatchesRef.current = decision.matches;
          setVoiceMatches(decision.matches);
          if (decision.matches[0].pageIndex !== pageIdx) setPageIdx(decision.matches[0].pageIndex);
          const pages = [...new Set(decision.matches.map((m) => m.pageIndex + 1))].join(', ');
          return `Found ${decision.matches.length} matches for "${content}" (page ${pages}) — highlighted. Say "delete them all" to remove every match.`;
        }
        return applyDeleteCandidate(decision.match);
      }
      case 'delete-all-matches': {
        const remembered = lastDeleteMatchesRef.current.filter(
          (m) => m.kind !== 'placed' || (m.itemId && items.some((it) => it.id === m.itemId)),
        );
        if (!remembered.length) {
          return 'Nothing to delete — say "delete" followed by the text to find matches first.';
        }
        const placedIds = new Set(remembered.filter((m) => m.kind === 'placed' && m.itemId).map((m) => m.itemId!));
        const rects = remembered.filter((m) => m.kind === 'original' && m.box).map(whiteOutRect);
        commit([...items.filter((it) => !placedIds.has(it.id)), ...rects]);
        setSelectedId(null);
        setEditingId(null);
        lastDeleteMatchesRef.current = [];
        setVoiceMatches(null);
        const parts: string[] = [];
        if (placedIds.size) parts.push(`removed ${placedIds.size} item${placedIds.size > 1 ? 's' : ''}`);
        if (rects.length) parts.push(`covered ${rects.length} match${rects.length > 1 ? 'es' : ''} with white-out`);
        return parts.join(' and ').replace(/^./, (ch) => ch.toUpperCase());
      }
      case 'edit-content': {
        const content = String(match.args.content ?? '');
        const lines = await collectOriginalLines();
        const placedInputs = items
          .filter((it): it is EditorTextItem => it.type === 'text')
          .map((it) => ({ id: it.id, pageIndex: it.pageIndex, text: it.text, box: placedTextBox(it) }));
        const decision = resolveDeleteDecision(filterUncovered(findDeleteMatches(content, placedInputs, lines, pageIdx)));
        if (decision.outcome === 'none') {
          lastDeleteMatchesRef.current = [];
          setVoiceMatches(null);
          return `Couldn't find "${content}" to edit — try "search for ${content}" to check the wording.`;
        }
        if (decision.outcome === 'ambiguous') {
          lastDeleteMatchesRef.current = decision.matches;
          setVoiceMatches(decision.matches);
          if (decision.matches[0].pageIndex !== pageIdx) setPageIdx(decision.matches[0].pageIndex);
          const pages = [...new Set(decision.matches.map((m) => m.pageIndex + 1))].join(', ');
          return `Found ${decision.matches.length} matches for "${content}" (page ${pages}) — tap the one you want to edit.`;
        }
        const m = decision.match;
        lastDeleteMatchesRef.current = [];
        setVoiceMatches(null);
        if (m.kind === 'placed' && m.itemId) {
          if (m.pageIndex !== pageIdx) setPageIdx(m.pageIndex);
          setSelectedId(m.itemId);
          setEditingId(m.itemId);
          return `Editing "${m.text}" — now say the new text, then click away to finish.`;
        }
        editExistingLine(m.line!);
        return `Added an editable box over "${m.text}" — say the new text to retype it.`;
      }
      case 'edit-content-to': {
        const content = String(match.args.content ?? '');
        const replacement = String(match.args.replacement ?? '');
        const lines = await collectOriginalLines();
        const placedInputs = items
          .filter((it): it is EditorTextItem => it.type === 'text')
          .map((it) => ({ id: it.id, pageIndex: it.pageIndex, text: it.text, box: placedTextBox(it) }));
        const decision = resolveDeleteDecision(filterUncovered(findDeleteMatches(content, placedInputs, lines, pageIdx)));
        if (decision.outcome === 'none') {
          lastDeleteMatchesRef.current = [];
          setVoiceMatches(null);
          return `Couldn't find "${content}" to change — try "search for ${content}" to check the wording.`;
        }
        if (decision.outcome === 'ambiguous') {
          lastDeleteMatchesRef.current = decision.matches;
          setVoiceMatches(decision.matches);
          if (decision.matches[0].pageIndex !== pageIdx) setPageIdx(decision.matches[0].pageIndex);
          const pages = [...new Set(decision.matches.map((m) => m.pageIndex + 1))].join(', ');
          return `Found ${decision.matches.length} matches for "${content}" (page ${pages}) — tap the one you want to change.`;
        }
        const m = decision.match;
        lastDeleteMatchesRef.current = [];
        setVoiceMatches(null);
        if (m.kind === 'placed' && m.itemId) {
          const oldText = items.find((it): it is EditorTextItem => it.id === m.itemId && it.type === 'text')?.text ?? m.text;
          snapshot();
          updateItem(m.itemId, { text: replacement });
          if (m.pageIndex !== pageIdx) setPageIdx(m.pageIndex);
          setSelectedId(m.itemId);
          return `Changed "${oldText}" to "${replacement}"`;
        }
        // original text: cover it and add an editable box holding the new content
        const rect = whiteOutRect(m);
        const item: EditorTextItem = {
          id: nextId(),
          type: 'text',
          pageIndex: m.pageIndex,
          xFrac: m.box!.xFrac,
          yFrac: Math.max(m.box!.yFrac, 0),
          text: replacement,
          fontSizeFrac: m.line?.fontSizeFrac ?? m.box!.hFrac,
          color: '#111827',
          backgroundColor: '#ffffff',
          wFrac: Math.min(m.box!.wFrac + 0.02, 0.9),
        };
        commit([...items, rect, item]);
        setSelectedId(item.id);
        setEditingId(item.id);
        if (m.pageIndex !== pageIdx) setPageIdx(m.pageIndex);
        return `Covered "${m.text}" — the box now says "${replacement}"`;
      }
      case 'download':
        if (!onDone) return null;
        onDone();
        return 'Preparing your download…';
      case 'help':
        voice.setHelpOpen(true);
        return 'Showing the command list';
      default:
        return null;
    }
  }

  const voice = useVoiceAssistant(voiceDispatch);

  // e2e hook — drive voice dispatch without ASR (mirrors the notes __notesDebug
  // hook); surfaces the same feedback panel the real mic pipeline would render.
  // __voiceDebug exposes the matcher's inputs for diagnosing dispatch outcomes.
  useEffect(() => {
    (window as unknown as { __voiceDispatch?: unknown }).__voiceDispatch = async (
      match: VoiceCommandMatch | null,
      transcript = '',
    ) => {
      const message = await voiceDispatch(match, transcript);
      voice.setFeedback({ kind: message !== null ? 'ok' : 'error', message: resolveFeedback(transcript, match, message) });
      return message;
    };
    (window as unknown as { __voiceDebug?: unknown }).__voiceDebug = async () => {
      let spans1 = -1;
      try {
        spans1 = (await getCachedSpans(1)).length;
      } catch {
        spans1 = -1;
      }
      return { hasDoc: Boolean(doc), numPages, itemCount: items.length, pageIdx, spans1 };
    };
  });
  const voiceApi = {
    supported: voice.supported,
    recording: voice.state === 'recording',
    busy: voice.state === 'loading-model' || voice.state === 'transcribing' || voice.state === 'requesting-mic',
    onToggle: voice.toggle,
  };

  if (loadError) {
    return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{loadError}</p>;
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col gap-4">
      <EditorToolbar
        mode={mode}
        tool={tool}
        setTool={setTool}
        setStroke={setStroke}
        setSelectedId={setSelectedId}
        placingId={placingId}
        setPlacingId={setPlacingId}
        addText={addText}
        addWhiteOut={addWhiteOut}
        addCross={addCross}
        addImageFile={addImageFile}
        cancelCrop={cancelCrop}
        setSignPadOpen={setSignPadOpen}
        setStampPadOpen={setStampPadOpen}
        items={items}
        selected={selected}
        selectedId={selectedId}
        removeItem={removeItem}
        duplicateSelected={duplicateSelected}
        reorderSelected={reorderSelected}
        canUndo={pastRef.current.length > 0}
        canRedo={futureRef.current.length > 0}
        undo={undo}
        redo={redo}
        handOff={handOff}
        searchOpen={searchOpen}
        setSearchOpen={setSearchOpen}
        redactOpen={redactOpen}
        setRedactOpen={setRedactOpen}
        zoom={zoom}
        setZoom={setZoom}
        pageIdx={pageIdx}
        numPages={numPages}
        setPageIdx={setPageIdx}
        onDone={onDone}
        doneDisabled={doneDisabled}
        doneLabel={doneLabel}
        onToolbarPointerDown={handlePanelPointerDown}
        voice={voiceApi}
        onExport={onExport}
        onPrint={onPrint}
        exportBusy={exportBusy}
      />
      {/* phones: item options render inside the toolbar flow (the bottom
          floating card covered items just placed, e.g. signatures) */}

      {/* Voice assistant */}
      <VoicePanel voice={voice} />

      {/* Search bar */}
      {searchOpen && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={ui.searchPlaceholder}
            className="min-w-0 flex-1 border-0 text-sm outline-none"
            aria-label={ui.searchAria}
            onKeyDown={(e) => {
              if (e.key === 'Enter') cycleResult(1);
            }}
          />
          <span className="text-xs font-medium text-slate-500" role="status">
            {searching
              ? ui.searching
              : searchQuery.trim().length < 2
                ? ui.searchMinChars
                : searchResults && searchResults.length > 0
                  ? `${searchIdx + 1} ${ui.searchOf} ${searchResults.length}`
                  : searchResults
                    ? ui.searchNoMatches
                    : ''}
          </span>
          <button
            type="button"
            onClick={() => cycleResult(-1)}
            disabled={!searchResults || searchResults.length === 0}
            aria-label={ui.searchPrevAria}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => cycleResult(1)}
            disabled={!searchResults || searchResults.length === 0}
            aria-label={ui.searchNextAria}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={closeSearch}
            aria-label={ui.searchCloseAria}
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
            {ui.placingPrefix}{' '}
            {mode === 'sign'
              ? ui.placingItemSignature
              : items.find((it) => it.id === placingId)?.type === 'rect'
                ? ui.placingItemWhiteout
                : items.find((it) => it.id === placingId)?.type === 'stamp'
                  ? ui.placingItemStamp
                  : ui.placingItemGeneric}{' '}
            {ui.placingSuffix}
          </span>
          <button
            type="button"
            onClick={() => setPlacingId(null)}
            className="shrink-0 text-xs font-semibold text-brand-600 hover:underline"
          >
            {ui.cancelBtn}
          </button>
        </p>
      )}

      {/* Crop hint */}
      {croppingId && (
        <p
          className="flex items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-medium text-brand-800"
          role="status"
        >
          <span>{ui.cropHint}</span>
          <span className="flex shrink-0 gap-3">
            <button
              type="button"
              onClick={cancelCrop}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              {ui.cancelBtn}
            </button>
            <button
              type="button"
              onClick={applyCrop}
              disabled={transformBusy}
              className="text-xs font-semibold text-brand-600 hover:underline disabled:opacity-50"
            >
              {ui.applyCropBtn}
            </button>
          </span>
        </p>
      )}

      <div className="flex min-h-0 flex-1 gap-4">
        {/* Page thumbnail sidebar (desktop) */}
        {numPages > 0 && (
          <aside className="hidden w-28 shrink-0 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 lg:block max-h-full">
            <p className="mb-2 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{ui.pagesHeading}</p>
            <ul className="space-y-2">
              {Array.from({ length: Math.min(numPages, MAX_THUMBS) }, (_, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setPageIdx(i)}
                    aria-label={`${ui.goToPageAria} ${i + 1}`}
                    aria-current={pageIdx === i}
                    className={`block w-full rounded-lg border-2 p-1 transition-colors ${
                      pageIdx === i ? 'border-brand-500 bg-brand-50' : 'border-transparent hover:bg-slate-50'
                    }`}
                  >
                    {thumbs[i] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumbs[i]} alt={`${ui.pageAlt} ${i + 1}`} className="w-full rounded" draggable={false} />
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
            <div aria-label={ui.existingTextAria} className="absolute inset-0 overflow-hidden">
              {textSpans.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  title={`${ui.editSpanTitlePrefix} ${s.str}`}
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
            <div aria-label={ui.existingImagesAria} className="absolute inset-0 overflow-hidden">
              {imageSpans?.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`${ui.existingImageAria} ${i + 1}`}
                  title={ui.editImageTitle}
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
              // same layout the burn uses → overlay wrap/height match the export
              const stampL =
                item.type === 'stamp'
                  ? stampLayout(item, stampFonts[isWinAnsi(item.text) ? 'win' : 'uni'], display.w / display.h)
                  : null;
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
                          // match the font the burn uses: keep the original /BaseFont
                          // while family/weight/italic match the span, otherwise
                          // switch preview to the newly chosen family/variant
                          ...(() => {
                            const pf = resolvePreviewFont({
                              text: item.text,
                              fontFamily: item.fontFamily,
                              origFontName: item.origFontName,
                              useOriginal: canUseOriginalFont(item),
                              bold: item.bold,
                              italic: item.italic,
                              black: item.black,
                            });
                            return {
                              fontFamily: pf.fontFamily,
                              fontWeight: pf.fontWeight,
                              fontStyle: pf.fontStyle,
                            };
                          })(),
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
                          : item.type === 'stamp'
                            ? {
                                left: `${item.xFrac * 100}%`,
                                top: `${item.yFrac * 100}%`,
                                width: `${item.wFrac * 100}%`,
                                // height is derived, never stored — boxHFracH is a
                                // fraction of PAGE HEIGHT
                                height: `${(stampL?.boxHFracH ?? 0) * 100}%`,
                                transform: `rotate(${item.rotDeg}deg)`,
                                // same pivot as the burn: the box's bottom-left
                                transformOrigin: 'left bottom',
                                opacity: item.opacity,
                                color: item.color,
                                backgroundColor: item.bgColor,
                                border:
                                  item.border === 'none'
                                    ? undefined
                                    : `${Math.max(item.fontSizeFrac * display.w * STAMP_BORDER_W, 0.75)}px solid ${item.color}`,
                                fontSize: `${item.fontSizeFrac * display.w}px`,
                                fontWeight: 700,
                                lineHeight: STAMP_LINE_HEIGHT,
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
                          alt={ui.placedItemAlt}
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
                      ) : item.type === 'stamp' && stampL ? (
                        <>
                          {/* pre-wrapped, centered per line — the burn centers
                             each wrapped line the same way, so no wrap drift */}
                          <span className="pointer-events-none flex h-full w-full flex-col items-center justify-center overflow-hidden whitespace-pre">
                            {stampL.lines.map((l, li) => (
                              <span key={li}>{l}</span>
                            ))}
                          </span>
                          {item.border === 'double' && (
                            <span
                              className="pointer-events-none absolute"
                              style={{
                                inset: item.fontSizeFrac * display.w * STAMP_DOUBLE_INSET,
                                border: `${Math.max(item.fontSizeFrac * display.w * STAMP_BORDER_W * 0.6, 0.5)}px solid ${item.color}`,
                              }}
                            />
                          )}
                        </>
                      ) : (
                        <span className="pointer-events-none">{item.text}</span>
                      )}
                    </>
                  )}
                  {selectedId === item.id && item.type !== 'ink' && (
                    <>
                      <span
                        role="button"
                        aria-label={ui.resizeAria}
                        tabIndex={0}
                        onPointerDown={(e) => onItemPointerDown(e, item, 'resize')}
                        className="absolute -bottom-2 -right-2 h-5 w-5 cursor-se-resize rounded-full border-2 border-white bg-brand-600 shadow"
                      />
                      {item.type === 'image' && (
                        <>
                          <span
                            role="button"
                            aria-label={ui.resizeWidthAria}
                            tabIndex={0}
                            onPointerDown={(e) => onItemPointerDown(e, item, 'resize-e')}
                            className="absolute -right-2 top-1/2 h-5 w-5 -translate-y-1/2 cursor-ew-resize rounded-full border-2 border-white bg-brand-600 shadow"
                          />
                          <span
                            role="button"
                            aria-label={ui.resizeHeightAria}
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
          {/* voice delete/edit match highlights (ambiguous matches, orange ≠ search yellow) */}
          {display &&
            voiceMatches
              ?.filter((m) => m.pageIndex === pageIdx && m.box)
              .map((m, i) => (
                <div
                  key={`voice-match-${i}`}
                  className="pointer-events-none absolute rounded-sm bg-orange-300/60 outline-2 outline-orange-500"
                  style={{
                    left: `${m.box!.xFrac * 100}%`,
                    top: `${m.box!.yFrac * 100}%`,
                    width: `${m.box!.wFrac * 100}%`,
                    height: `${m.box!.hFrac * 110}%`,
                  }}
                />
              ))}
          {/* redaction scan matches — review before applying (red ≠ voice orange) */}
          {display &&
            redactMatches
              ?.filter((m) => m.pageIndex === pageIdx && !redactDismissed.has(redactMatchKey(m)))
              .map((m, i) => (
                <div
                  key={`redact-${i}`}
                  className="pointer-events-none absolute rounded-sm bg-red-400/50 outline-2 outline-red-600"
                  style={{
                    left: `${m.box.xFrac * 100}%`,
                    top: `${m.box.yFrac * 100}%`,
                    width: `${m.box.wFrac * 100}%`,
                    height: `${m.box.hFrac * 110}%`,
                  }}
                />
              ))}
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
                          aria-label={`${ui.cropHandlePrefix} ${corner}`}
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
                  onBlur={(e) => {
                    const next = e.relatedTarget as HTMLElement | null;
                    if (
                      keepEditingRef.current ||
                      next?.closest('[data-text-options-panel]') ||
                      next?.closest('[data-editor-toolbar]')
                    ) {
                      return;
                    }
                    closeTextEditor();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' || ((e.metaKey || e.ctrlKey) && e.key === 'Enter')) {
                      closeTextEditor();
                    }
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
                    ...(() => {
                      const pf = resolvePreviewFont({
                        text: editing.text,
                        fontFamily: editing.fontFamily,
                        origFontName: editing.origFontName,
                        useOriginal: canUseOriginalFont(editing),
                        bold: editing.bold,
                        italic: editing.italic,
                        black: editing.black,
                      });
                      return {
                        fontFamily: pf.fontFamily,
                        fontWeight: pf.fontWeight,
                        fontStyle: pf.fontStyle,
                      };
                    })(),
                    minHeight: `${editing.fontSizeFrac * display.w * 1.4}px`,
                  }}
                  aria-label={ui.inlineTextAria}
                />
              );
            })()}
          </div>
        </div>
      </div>

      <ItemPanels
        variant={inlinePanels ? 'inline' : 'floating'}
        tool={tool}
        items={items}
        selected={selected}
        editingId={editingId}
        setSelectedId={setSelectedId}
        setEditingId={setEditingId}
        onCloseEditing={closeTextEditor}
        onPanelPointerDown={handlePanelPointerDown}
        updateItem={updateItem}
        removeItem={removeItem}
        reorderSelected={reorderSelected}
        croppingId={croppingId}
        transformBusy={transformBusy}
        transformSelectedImage={transformSelectedImage}
        startCrop={startCrop}
        spanError={spanError}
        imageSpans={imageSpans}
        selectedSpanIdx={selectedSpanIdx}
        setSelectedSpanIdx={setSelectedSpanIdx}
        editExistingImage={editExistingImage}
        replaceSpan={replaceSpan}
        coverSpan={coverSpan}
      />

      {redactOpen && (
        <RedactPanel
          scanning={redactScanning}
          scanned={redactMatches !== null}
          matches={redactMatches ?? []}
          dismissed={redactDismissed}
          categories={redactCats}
          onToggleCategory={(c) => setRedactCats((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]))}
          onScan={() => void runRedactScan()}
          onToggleDismiss={(key) =>
            setRedactDismissed((s) => {
              const next = new Set(s);
              if (next.has(key)) next.delete(key);
              else next.add(key);
              return next;
            })
          }
          onRedactSelected={applyRedactions}
          onClose={() => setRedactOpen(false)}
        />
      )}

      {signPadOpen && <SignaturePad onInsert={insertSignature} onClose={() => setSignPadOpen(false)} />}

      {stampPadOpen && <StampPad onInsert={(cfg) => void insertStamp(cfg)} onClose={() => setStampPadOpen(false)} />}
    </div>
  );
}
