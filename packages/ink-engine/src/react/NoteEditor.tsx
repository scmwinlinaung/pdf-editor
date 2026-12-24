'use client';

// NoteEditor — fullscreen notes surface (package component). Owns tool/style/
// zoom/ruler/dock state and wires CanvasStage to the host-provided document
// (the host calls useNoteDoc so app features can share state). App-side
// features — audio record/playback, OCR search, exports/backups, underlay
// loading — are injected through slots/props; see NoteEditorProps.

import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowLeft, ChevronUp, Pen, Redo2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import type {
  EraseUpdate,
  InkStyle,
  NoteImageItem,
  NotePage,
  NoteShapeItem,
  NoteStroke,
  NoteTextItem,
  NoteTool,
  RulerState,
  ShapeKind,
} from '../core';
import { DEFAULT_RULER, defaultLenFrac, rulerBarH, rulerBarHClamp } from '../core/ruler';
import { insertImageFrac } from '../core/image';
import { newId } from '../core/model';
import { inkCounters } from '../web/engine';
import { putAsset } from '../web/noteStore';
import { prepareImageFile } from '../web/imageFile';
import type { UnderlayDoc } from '../web/underlayDoc';
import { CanvasStage } from './CanvasStage';
import { ToolDock } from './ToolDock';
import { PageRail } from './PageRail';
import { useViewportSize } from './useViewportSize';
import type { UseNoteDoc } from './useNoteDoc';

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;

export interface NoteEditorProps {
  /** document owner — the host calls useNoteDoc() so app features share state */
  doc: UseNoteDoc;
  onClose(): void;
  /** imported-PDF underlay document (pdfjs on web; structural type) */
  underlayDoc?: UnderlayDoc | null;
  /** stroke clock — recording-relative while the host records, else wall time */
  clock?: () => number;
  /** applied before a committed stroke is stored (e.g. link recording id) */
  decorateStroke?(stroke: NoteStroke): NoteStroke;
  /** stroke selected via tap — hosts do tap-to-seek here */
  onStrokeSelect?(stroke: NoteStroke | null): void;
  /** top bar right side: search button, export menu (host-rendered) */
  topBarExtras?: ReactNode;
  /** overlay in the stage column (e.g. an OCR search panel) */
  stageOverlay?: ReactNode;
  /** rendered below the stage (e.g. an audio bar) */
  bottomBar?: ReactNode;
  /** theme accent — recolors active tool buttons and the page-rail selection
   * (any CSS color; default stays the Tailwind `brand` palette). Scoped as
   * CSS variables on the editor root, so a value here beats both the host's
   * `--color-brand-600/700` definitions and this prop. */
  accent?: string;
  /** palm rejection mode. Controlled when the host passes BOTH this and
   * `onPalmRejectionChange` (e.g. to persist the choice); otherwise the
   * editor keeps its own session state (default 'auto'). */
  palmRejection?: 'auto' | 'strict' | 'off';
  onPalmRejectionChange?(mode: 'auto' | 'strict' | 'off'): void;
  /** first pencil contact/hover — persist it and pre-arm strict mode on the
   * next visit (call notePenActivity with a timestamp outside the window) */
  onPenSeen?(): void;
  /** PDF picked from the toolbar's insert chooser — the host appends its
   * pages as underlay pages of the open notebook (pdfjs stays app-side).
   * Absent → the chooser offers images only. */
  onInsertPdf?(file: File): void;
}

export function NoteEditor({
  doc,
  onClose,
  underlayDoc = null,
  clock,
  decorateStroke,
  onStrokeSelect,
  topBarExtras,
  stageOverlay,
  bottomBar,
  accent,
  palmRejection: controlledPalm,
  onPalmRejectionChange,
  onPenSeen,
  onInsertPdf,
}: NoteEditorProps) {
  const [tool, setTool] = useState<NoteTool>('pen');
  const [style, setStyle] = useState<InkStyle>({ kind: 'pen', color: '#1f2937', widthFrac: 0.004 });
  const [internalPalm, setInternalPalm] = useState<'auto' | 'strict' | 'off'>('auto');
  const palmRejection = controlledPalm ?? internalPalm;
  const setPalmRejection = (mode: 'auto' | 'strict' | 'off') => {
    setInternalPalm(mode);
    onPalmRejectionChange?.(mode);
  };
  const [zoom, setZoom] = useState(1);
  const [selectedStrokeId, setSelectedStrokeId] = useState<string | null>(null);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [shapeKind, setShapeKind] = useState<ShapeKind>('line');
  // drawing straightedge (session-level; position survives toggle off/on)
  const [ruler, setRuler] = useState<RulerState | null>(null);
  const [rulerOn, setRulerOn] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);
  // ruler thickness is ambient (viewport-scaled — see rulerBarH) until the
  // user resizes it with the top grip; an explicitly set `barHPx` then wins
  // (still re-clamped to the screen-derived range on window resize). Length
  // stays user-owned — the screen-aware default applies only until the first drag.
  const { w: vw, h: vh } = useViewportSize();
  const barHPx = rulerBarH(vw, vh);
  const defaultRuler = useMemo(
    () => ({ ...DEFAULT_RULER, lenFrac: defaultLenFrac(vw), barHPx }),
    [vw, barHPx],
  );
  const activeRuler = useMemo(
    () => (rulerOn ? (ruler ? { ...ruler, barHPx: rulerBarHClamp(ruler.barHPx ?? barHPx, vw, vh) } : defaultRuler) : null),
    [rulerOn, ruler, defaultRuler, barHPx, vw, vh],
  );

  // PDF-backed thumbnail for the page rail (falls back to stroke raster)
  const renderThumb = useCallback(
    async (page: NotePage): Promise<string | null> => {
      if (!page.underlay || !underlayDoc) return null;
      try {
        const pdfPage = await underlayDoc.getPage(page.underlay.pageIndex + 1);
        const base = pdfPage.getViewport({ scale: 1 });
        const viewport = pdfPage.getViewport({ scale: 160 / base.width });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await pdfPage.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise;
        pdfPage.cleanup();
        return canvas.toDataURL('image/jpeg', 0.7);
      } catch {
        return null;
      }
    },
    [underlayDoc],
  );

  const handleToolChange = useCallback((t: NoteTool) => {
    setTool(t);
    setSelectedStrokeId(null);
    setSelectedImageId(null);
    if (t === 'pen' || t === 'highlighter') {
      setStyle((s) => ({ ...s, kind: t === 'pen' ? 'pen' : 'highlighter' }));
    }
  }, []);

  const commitStroke = useCallback(
    (stroke: NoteStroke) => {
      if (!doc.activePage) return;
      const next = decorateStroke ? decorateStroke(stroke) : stroke;
      doc.mutatePage(doc.activePage.id, (draft) => ({ ...draft, strokes: [...draft.strokes, next] }));
    },
    [doc, decorateStroke],
  );

  const eraseStart = useCallback(() => {
    if (!doc.activePage) return;
    doc.mutatePage(doc.activePage.id, (d) => d, { undo: 'snapshot' });
  }, [doc]);

  const eraseStrokes = useCallback(
    (update: EraseUpdate) => {
      if (!doc.activePage) return;
      const dead = new Set(update.removedIds);
      doc.mutatePage(
        doc.activePage.id,
        (draft) => ({
          ...draft,
          strokes: [...draft.strokes.filter((s) => !dead.has(s.id)), ...update.added],
          shapes: draft.shapes.filter((sh) => !dead.has(sh.id)),
          images: draft.images.filter((i) => !dead.has(i.id)),
        }),
        { undo: 'none' },
      );
      if (selectedStrokeId && dead.has(selectedStrokeId)) setSelectedStrokeId(null);
      if (selectedImageId && dead.has(selectedImageId)) setSelectedImageId(null);
    },
    [doc, selectedStrokeId, selectedImageId],
  );

  const deleteSelection = useCallback(() => {
    if (!doc.activePage) return;
    if (selectedStrokeId) {
      doc.mutatePage(doc.activePage.id, (draft) => ({
        ...draft,
        strokes: draft.strokes.filter((s) => s.id !== selectedStrokeId),
      }));
      setSelectedStrokeId(null);
    } else if (selectedImageId) {
      doc.mutatePage(doc.activePage.id, (draft) => ({
        ...draft,
        images: draft.images.filter((i) => i.id !== selectedImageId),
      }));
      setSelectedImageId(null);
    }
  }, [doc, selectedStrokeId, selectedImageId]);

  const handleSelect = useCallback(
    (strokeId: string | null) => {
      setSelectedStrokeId(strokeId);
      if (!strokeId || !doc.activePage) return;
      const stroke = doc.activePage.strokes.find((s) => s.id === strokeId);
      onStrokeSelect?.(stroke ?? null);
    },
    [doc.activePage, onStrokeSelect],
  );

  const commitText = useCallback(
    (item: NoteTextItem) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({ ...draft, texts: [...draft.texts, item] }));
    },
    [doc],
  );
  const updateText = useCallback(
    (id: string, text: string) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({
        ...draft,
        texts: draft.texts.map((t) => (t.id === id ? { ...t, text } : t)),
      }));
    },
    [doc],
  );
  const deleteText = useCallback(
    (id: string) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({
        ...draft,
        texts: draft.texts.filter((t) => t.id !== id),
      }));
    },
    [doc],
  );
  const commitShape = useCallback(
    (shape: NoteShapeItem) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({ ...draft, shapes: [...draft.shapes, shape] }));
    },
    [doc],
  );

  // --- images ---------------------------------------------------------------

  /** Picked from the toolbar icon's chooser → decode/downsample → store the
   * blob → place centered → select it on the Select tool, so the move/resize
   * handles are visible the moment the photo lands (tap elsewhere or pick a
   * tool to deselect). The asset is written BEFORE the page mutation so the
   * first render always finds its bitmap. */
  const insertImage = useCallback(
    async (file: File) => {
      if (!doc.activePage || !doc.notebook) return;
      let prepared: Awaited<ReturnType<typeof prepareImageFile>>;
      try {
        prepared = await prepareImageFile(file);
      } catch (err) {
        alert(err instanceof Error ? err.message : 'That image could not be added.');
        return;
      }
      const assetId = newId();
      await putAsset({
        id: assetId,
        notebookId: doc.notebook.id,
        kind: 'image',
        mime: prepared.mime,
        blob: prepared.blob,
        createdAt: Date.now(),
      });
      const aspect = Number.isFinite(prepared.aspect) && prepared.aspect > 0 ? prepared.aspect : 1;
      const placed = {
        ...insertImageFrac(assetId, aspect, doc.activePage.aspect),
        id: newId(),
      };
      doc.mutatePage(doc.activePage.id, (draft) => ({ ...draft, images: [...draft.images, placed] }));
      setSelectedStrokeId(null);
      setSelectedImageId(placed.id);
      setTool('select');
    },
    [doc],
  );

  const imageEditStart = useCallback(() => {
    if (!doc.activePage) return;
    doc.mutatePage(doc.activePage.id, (d) => d, { undo: 'snapshot' });
  }, [doc]);

  const updateImage = useCallback(
    (item: NoteImageItem) => {
      if (!doc.activePage) return;
      doc.mutatePage(
        doc.activePage.id,
        (draft) => ({ ...draft, images: draft.images.map((i) => (i.id === item.id ? item : i)) }),
        { undo: 'none' },
      );
    },
    [doc],
  );

  const deleteImage = useCallback(
    (id: string) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({
        ...draft,
        images: draft.images.filter((i) => i.id !== id),
      }));
      if (selectedImageId === id) setSelectedImageId(null);
    },
    [doc, selectedImageId],
  );

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) doc.redo();
        else doc.undo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        const el = document.activeElement;
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
        if (selectedStrokeId || selectedImageId) {
          e.preventDefault();
          deleteSelection();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc, selectedStrokeId, selectedImageId, deleteSelection]);

  // flush pending writes when the editor unmounts
  useEffect(() => {
    return () => {
      void doc.flush();
    };
    // doc.flush identity changes with notebook — read latest via ref pattern
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // e2e test hook — read-only stroke info for browser tests
  useEffect(() => {
    (window as unknown as { __notesDebug?: unknown }).__notesDebug = {
      strokes: () =>
        doc.activePage?.strokes.map((s) => ({ hasAudio: Boolean(s.audioId), t0: s.t0 ?? null })) ?? [],
      texts: () => doc.activePage?.texts.map((t) => t.text) ?? [],
      shapes: () => doc.activePage?.shapes.length ?? 0,
      images: () =>
        doc.activePage?.images.map((i) => ({ assetId: i.assetId, x: i.x, y: i.y, wFrac: i.wFrac, aspect: i.aspect })) ?? [],
      ink: { ...inkCounters },
    };
  });

  // ink diagnostics overlay (?inkdebug) — per-path stroke counters, live
  const [inkDebug] = useState(
    () => typeof window !== 'undefined' && window.location.search.includes('inkdebug'),
  );
  useEffect(() => {
    if (!inkDebug) return;
    const timer = setInterval(() => {
      const el = document.getElementById('ink-debug');
      if (el) el.textContent = Object.entries(inkCounters).map(([k, v]) => `${k}:${v}`).join('  ');
    }, 300);
    return () => clearInterval(timer);
  }, [inkDebug]);

  if (!doc.ready || !doc.notebook || !doc.activePage) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-white">
        <p className="animate-pulse text-sm text-slate-400">Loading note…</p>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white"
      style={accent ? ({ '--color-brand-600': accent, '--color-brand-700': accent } as CSSProperties) : undefined}
    >
      {/* top bar */}
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-slate-200 px-3">
        <button
          type="button"
          onClick={() => {
            void doc.flush().then(onClose);
          }}
          aria-label="Back to notes"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <input
          value={doc.notebook.name}
          onChange={(e) => void doc.rename(e.target.value)}
          className="min-w-0 flex-1 rounded-lg border-none bg-transparent px-2 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
          aria-label="Note name"
        />
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={doc.undo}
            disabled={!doc.canUndo}
            aria-label="Undo"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <Undo2 className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={doc.redo}
            disabled={!doc.canRedo}
            aria-label="Redo"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <Redo2 className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="mx-1 h-6 w-px bg-slate-200" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(ZOOM_MIN, Math.round((z - 0.25) * 4) / 4))}
            disabled={zoom <= ZOOM_MIN}
            aria-label="Zoom out"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <ZoomOut className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Fit width"
            className="rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(ZOOM_MAX, Math.round((z + 0.25) * 4) / 4))}
            disabled={zoom >= ZOOM_MAX}
            aria-label="Zoom in"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <ZoomIn className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="ml-1 hidden text-xs text-slate-400 sm:inline">
            Page {doc.pageIndex + 1}/{doc.pages.length}
          </span>
          {topBarExtras && (
            <>
              <span className="mx-1 h-6 w-px bg-slate-200" aria-hidden="true" />
              {topBarExtras}
            </>
          )}
        </div>
      </div>

      {/* body */}
      <div className="flex min-h-0 flex-1">
        <PageRail
          pages={doc.pages}
          pageIndex={doc.pageIndex}
          onSelect={doc.setPageIndex}
          onAdd={() => void doc.addPage()}
          onDuplicate={(id) => void doc.duplicatePage(id)}
          onDelete={(id) => void doc.removePage(id)}
          renderThumb={renderThumb}
        />
        <div className="relative flex min-w-0 flex-1 flex-col">
          <CanvasStage
            page={doc.activePage}
            tool={tool}
            style={style}
            palmRejection={palmRejection}
            onPenSeen={onPenSeen}
            zoom={zoom}
            ruled={doc.notebook.ruled}
            underlayDoc={underlayDoc}
            shapeKind={shapeKind}
            ruler={activeRuler}
            onRulerChange={setRuler}
            clock={clock}
            onCommitStroke={commitStroke}
            onEraseStart={eraseStart}
            onErase={eraseStrokes}
            onSelect={handleSelect}
            onCommitText={commitText}
            onUpdateText={updateText}
            onDeleteText={deleteText}
            onCommitShape={commitShape}
            selectedImageId={selectedImageId}
            onSelectImage={setSelectedImageId}
            onImageEditStart={imageEditStart}
            onUpdateImage={updateImage}
            onDeleteImage={deleteImage}
          />
          {stageOverlay}
          {!dockHidden && (
            <ToolDock
              tool={tool}
              style={style}
              shapeKind={shapeKind}
              palmRejection={palmRejection}
              rulerOn={rulerOn}
              hasSelection={(Boolean(selectedStrokeId) || Boolean(selectedImageId)) && tool === 'select'}
              onToolChange={handleToolChange}
              onStyleChange={setStyle}
              onShapeKindChange={setShapeKind}
              onPalmChange={setPalmRejection}
              onRulerToggle={setRulerOn}
              onHide={() => setDockHidden(true)}
              onDeleteSelection={deleteSelection}
              onInsertImage={(f) => void insertImage(f)}
              {...(onInsertPdf ? { onInsertPdf: (f: File) => onInsertPdf(f) } : {})}
            />
          )}
          {dockHidden && (
            <button
              type="button"
              onClick={() => setDockHidden(false)}
              aria-label="Show toolbar"
              title="Show toolbar"
              className="absolute bottom-3 right-3 z-10 rounded-full bg-slate-900/70 p-2.5 text-white shadow-lg hover:bg-slate-900"
            >
              <ChevronUp className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          {bottomBar}
        </div>
      </div>

      {/* hint for first-time users, dismissible */}
      {doc.pages.length === 1 && doc.activePage.strokes.length === 0 && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center opacity-40">
          <Pen className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-slate-600">Write here — it autosaves as you go</p>
        </div>
      )}

      {/* ink diagnostics (?inkdebug): counter per commit/drop path */}
      {inkDebug && (
        <div
          id="ink-debug"
          className="fixed bottom-2 left-2 z-[100] max-w-full overflow-hidden rounded bg-black/70 px-2 py-1 font-mono text-[10px] text-white"
        />
      )}
    </div>
  );
}
