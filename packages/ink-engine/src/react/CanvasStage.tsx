'use client';

// CanvasStage — the layered page: paper → highlight → ink → live (events) →
// text overlay. The live canvas is the ONLY event target; the engine paints
// synchronously inside pointermove, committed layers re-render on page
// revisions. Geometry is cached — the page rect is NEVER measured per event.

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { InkStyle, NoteTool } from '../core/types';
import type { ShapeKind, NoteImageItem, NoteShapeItem, NoteStroke, NoteTextItem, NotePage } from '../core/model';
import { newId } from '../core/model';
import { InkEngine } from '../web/engine';
import { buildStrokeFromDraft } from '../core/commit';
import { findImageAt, findStrokeAt } from '../core/hitTest';
import { isShapeDrag, normalizeRect } from '../core/shapes';
import { rulerEdgeLine, straightenStroke, RULER_TOL_PX, type RulerState } from '../core/ruler';
import type { EraseUpdate } from '../core/erase';
import { renderCommittedHighlight, renderCommittedInk, renderImage, renderShape, renderStroke, sizeCanvas, drawRuledLines } from '../web/renderer';
import { loadImageAsset, peekImageAsset } from '../web/imageCache';
import type { UnderlayDoc } from '../web/underlayDoc';
import { RulerOverlay } from './RulerOverlay';
import { ImageOverlay } from './ImageOverlay';
import { useViewportSize } from './useViewportSize';

const MAX_RENDER_WIDTH = 1200;
const UNDERLAY_DEBOUNCE_MS = 150;
const TEXT_WFRAC = 0.6;
const TEXT_FONTSIZE_FRAC = 0.032;

function clearLive(canvas: HTMLCanvasElement): void {
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
}

export interface CanvasStageProps {
  page: NotePage;
  tool: NoteTool;
  style: InkStyle;
  palmRejection: 'auto' | 'strict' | 'off';
  /** first pencil contact/hover of this stage's life — hosts persist it so
   * strict ("Pencil only") palm rejection can arm instantly next visit */
  onPenSeen?(): void;
  zoom: number;
  /** ruled writing lines on plain pages (notebook-level setting) */
  ruled: boolean;
  /** structural pdfjs document (or a native host's equivalent) — underlay pages */
  underlayDoc: UnderlayDoc | null;
  shapeKind: ShapeKind;
  /** drawing straightedge — null when hidden */
  ruler: RulerState | null;
  onRulerChange(ruler: RulerState | null): void;
  /** stroke clock — recording-relative while recording, else wall time */
  clock?: () => number;
  onCommitStroke(stroke: NoteStroke): void;
  onEraseStart(): void;
  onErase(update: EraseUpdate): void;
  onSelect(strokeId: string | null): void;
  onCommitText(item: NoteTextItem): void;
  onUpdateText(id: string, text: string): void;
  onDeleteText(id: string): void;
  onCommitShape(shape: NoteShapeItem): void;
  /** selected placed image (select-tool tap) — null deselects */
  selectedImageId: string | null;
  onSelectImage(imageId: string | null): void;
  /** snapshot the page for undo — once per drag gesture, before the first change */
  onImageEditStart(): void;
  /** live replacement during a drag (host applies with undo:'none') */
  onUpdateImage(item: NoteImageItem): void;
  onDeleteImage(id: string): void;
}

export function CanvasStage(props: CanvasStageProps) {
  const { page, tool, style, palmRejection, zoom, ruled, underlayDoc, ruler } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLCanvasElement>(null);
  const highlightRef = useRef<HTMLCanvasElement>(null);
  const inkRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<HTMLCanvasElement>(null);
  const predRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<InkEngine | null>(null);

  const [availW, setAvailW] = useState(0);
  const [editingText, setEditingText] = useState<{ id: string; value: string } | null>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const transformRef = useRef({ cssW: 0, cssH: 0, dpr: 1 });
  // live viewport for the ruler thickness clamp — ref keeps drags render-free
  const viewport = useViewportSize();
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const strokesRef = useRef<NoteStroke[]>(page.strokes);
  const shapesRef = useRef<NoteShapeItem[]>(page.shapes);
  const imagesRef = useRef<NoteImageItem[]>(page.images);
  const propsRef = useRef(props);
  propsRef.current = props;
  // bumps when a pending image decode lands — repaints the image layer
  const [imageVer, setImageVer] = useState(0);
  // what the committed layers currently show — enables the append-only fast
  // path (a stroke commit repaints just the new stroke, not the whole page)
  // and the skip path for snapshot-only mutations. Mutators are immutable,
  // so an appended strokes array shares its prefix by reference.
  const renderedRef = useRef<{
    strokes: NoteStroke[];
    shapes: NoteShapeItem[];
    cssW: number;
    cssH: number;
    dpr: number;
  } | null>(null);
  // same bookkeeping for the image layer — page.images identity is stable
  // across stroke commits, so pen-up never re-draws the placed files
  const renderedImagesRef = useRef<{
    images: NoteImageItem[];
    cssW: number;
    cssH: number;
    dpr: number;
    pageId: string;
    ver: number;
  } | null>(null);

  const cssW = availW > 0 ? Math.min(availW * zoom, MAX_RENDER_WIDTH * zoom) : 0;
  const cssH = cssW > 0 ? cssW * page.aspect : 0;
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const selectedImage = props.selectedImageId
    ? (page.images.find((i) => i.id === props.selectedImageId) ?? null)
    : null;

  // measure the available width
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.floor(entries[0].contentRect.width) - 24;
      setAvailW(Math.max(200, Math.min(w, MAX_RENDER_WIDTH)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // cache the page rect — refreshed on layout changes + scroll, never per event
  useEffect(() => {
    const refresh = () => {
      rectRef.current = liveRef.current?.parentElement?.getBoundingClientRect() ?? null;
    };
    refresh();
    const scroller = scrollRef.current;
    scroller?.addEventListener('scroll', refresh, { passive: true });
    window.addEventListener('resize', refresh);
    return () => {
      scroller?.removeEventListener('scroll', refresh);
      window.removeEventListener('resize', refresh);
    };
  }, [cssW, cssH]);

  // keep the transform current; repaint the paper (white + ruled lines) —
  // also on page switch so a plain page never inherits an underlay's pixels
  useEffect(() => {
    transformRef.current = { cssW, cssH, dpr };
    if (cssW > 0) {
      for (const c of [paperRef.current, imageRef.current, highlightRef.current, inkRef.current, liveRef.current, predRef.current]) {
        if (c) sizeCanvas(c, cssW, cssH, dpr);
      }
      const paperCtx = paperRef.current?.getContext('2d');
      if (paperCtx) {
        paperCtx.fillStyle = '#ffffff';
        paperCtx.fillRect(0, 0, paperRef.current!.width, paperRef.current!.height);
        if (ruled && !page.underlay) drawRuledLines(paperCtx, cssW, cssH, dpr);
      }
    }
  }, [cssW, cssH, dpr, ruled, page.id, page.underlay]);

  // underlay PDF page → paper canvas (debounced on zoom/resize, cancellable)
  const underlayTaskRef = useRef<{ cancel(): void } | null>(null);
  const underlaySeqRef = useRef(0);
  useEffect(() => {
    const canvas = paperRef.current;
    const underlay = page.underlay;
    if (!canvas || cssW <= 0 || !underlayDoc || !underlay) return;
    const seq = ++underlaySeqRef.current;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const pdfPage = await underlayDoc.getPage(underlay.pageIndex + 1);
          if (seq !== underlaySeqRef.current) {
            pdfPage.cleanup();
            return;
          }
          const base = pdfPage.getViewport({ scale: 1 });
          const scale = (cssW * dpr) / base.width;
          const viewport = pdfPage.getViewport({ scale });
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const ctx = canvas.getContext('2d')!;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          underlayTaskRef.current?.cancel();
          const task = pdfPage.render({ canvas, canvasContext: ctx, viewport });
          underlayTaskRef.current = task;
          await task.promise;
          pdfPage.cleanup();
        } catch {
          // cancelled or render failure — paper stays white
        }
      })();
    }, UNDERLAY_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      underlaySeqRef.current++;
      underlayTaskRef.current?.cancel();
      underlayTaskRef.current = null;
    };
  }, [underlayDoc, page.underlay?.assetId, page.underlay?.pageIndex, cssW, cssH, dpr, page.id]);

  // committed layers re-render on page revision / resize / page switch.
  // Fast paths keep pen-up instant on full pages: a pure stroke append draws
  // just the new strokes (O(new ink) instead of O(page ink)); identical
  // content (snapshot-only mutations) skips the repaint entirely.
  useEffect(() => {
    if (cssW <= 0) return;
    strokesRef.current = page.strokes;
    shapesRef.current = page.shapes;
    imagesRef.current = page.images;
    const hlCtx = highlightRef.current?.getContext('2d');
    const inkCtx = inkRef.current?.getContext('2d');
    const t = transformRef.current;
    const rendered = renderedRef.current;
    const sameSize = rendered !== null && rendered.cssW === cssW && rendered.cssH === cssH && rendered.dpr === dpr;
    const isAppend =
      sameSize &&
      rendered!.shapes === page.shapes &&
      page.strokes.length > rendered!.strokes.length &&
      rendered!.strokes.every((s, i) => page.strokes[i] === s);
    const isIdentical =
      sameSize && rendered!.strokes === page.strokes && rendered!.shapes === page.shapes;
    if (!isIdentical) {
      if (isAppend) {
        for (const stroke of page.strokes.slice(rendered!.strokes.length)) {
          if (stroke.kind === 'pen' && inkCtx) renderStroke(inkCtx, stroke, t);
          else if (stroke.kind === 'highlighter' && hlCtx) renderStroke(hlCtx, stroke, t);
        }
      } else {
        // erase / undo / redo / page switch / resize — full re-render
        if (hlCtx) renderCommittedHighlight(hlCtx, page.strokes, t);
        if (inkCtx) renderCommittedInk(inkCtx, page.strokes, page.shapes, t);
      }
    }
    renderedRef.current = { strokes: page.strokes, shapes: page.shapes, cssW, cssH, dpr };
    engineRef.current?.invalidate();
    engineRef.current?.setAspect(page.aspect);
  }, [page, cssW, cssH, dpr]);

  // image layer: between paper and highlight — repaints on page/image-cache
  // changes; undecoded assets load async and bump imageVer to repaint.
  // Skipped entirely when nothing visually changed — the images array is
  // shared by reference across stroke commits, so pen-up is free.
  useEffect(() => {
    if (cssW <= 0) return;
    const canvas = imageRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rendered = renderedImagesRef.current;
    if (
      rendered !== null &&
      rendered.images === page.images &&
      rendered.cssW === cssW &&
      rendered.cssH === cssH &&
      rendered.dpr === dpr &&
      rendered.pageId === page.id &&
      rendered.ver === imageVer
    ) {
      return;
    }
    renderedImagesRef.current = { images: page.images, cssW, cssH, dpr, pageId: page.id, ver: imageVer };
    sizeCanvas(canvas, cssW, cssH, dpr);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const t = transformRef.current;
    for (const item of page.images) {
      const hit = peekImageAsset(item.assetId);
      if (hit) {
        renderImage(ctx, item, hit.bitmap, t);
      } else {
        void loadImageAsset(item.assetId).then((loaded) => {
          if (loaded) setImageVer((v) => v + 1);
        });
      }
    }
  }, [page.images, cssW, cssH, dpr, page.id, imageVer]);

  // create + attach the engine once
  useEffect(() => {
    const live = liveRef.current;
    if (!live) return;
    const engine = new InkEngine({
      liveCanvas: live,
      predCanvas: predRef.current,
      eraseTargets: [inkRef.current, highlightRef.current].filter(
        (c): c is HTMLCanvasElement => c !== null,
      ),
      getPageRect: () => rectRef.current,
      getTransform: () => transformRef.current,
      pageAspect: page.aspect,
      callbacks: {
        onCommitStroke: (draft) => {
          const t = transformRef.current;
          // ruler straightening: a draft that hugged the edge commits as a
          // 2-point stroke (renders/exports/erases as a straight line)
          let effective = draft;
          const ruler = propsRef.current.ruler;
          if (ruler) {
            const seg = straightenStroke(rulerEdgeLine(ruler, t.cssW, t.cssH), draft.points, RULER_TOL_PX, t.cssW, t.cssH);
            if (seg) {
              const p0 = draft.points[0];
              const p1 = draft.points[draft.points.length - 1];
              effective = {
                ...draft,
                points: [
                  { x: seg.x0, y: seg.y0, p: p0.p, t: p0.t },
                  { x: seg.x1, y: seg.y1, p: p1.p, t: p1.t },
                ],
              };
            }
          }
          const stroke = buildStrokeFromDraft(effective, { cssW: t.cssW, dpr: t.dpr, aspect: page.aspect });
          strokesRef.current = [...strokesRef.current, stroke];
          propsRef.current.onCommitStroke(stroke);
        },
        onEraseStart: () => propsRef.current.onEraseStart(),
        onErase: (update) => {
          const dead = new Set(update.removedIds);
          strokesRef.current = [
            ...strokesRef.current.filter((s) => !dead.has(s.id)),
            ...update.added,
          ];
          propsRef.current.onErase(update);
        },
        onTap: (xF, yF) => {
          const { tool: currentTool } = propsRef.current;
          if (currentTool === 'select') {
            const hit = findStrokeAt(strokesRef.current, xF, yF, 0.01, page.aspect);
            if (hit) {
              propsRef.current.onSelect(hit.id);
              propsRef.current.onSelectImage(null);
              return;
            }
            // images sit below ink — only checked when no stroke was hit
            const img = findImageAt(imagesRef.current, xF, yF, page.aspect);
            propsRef.current.onSelectImage(img?.id ?? null);
            propsRef.current.onSelect(null);
          }
        },
        onCancel: () => {},
        onPenSeen: () => propsRef.current.onPenSeen?.(),
      },
    });
    engine.setStrokeProvider(() => strokesRef.current);
    engine.setShapeProvider(() => shapesRef.current);
    engine.setImageProvider(() => imagesRef.current);
    engine.attach();
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // page.aspect is read through refs at call time — engine created once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // sync tool/style/palm settings into the engine
  useEffect(() => engineRef.current?.setTool(tool), [tool]);
  useEffect(() => engineRef.current?.setStyle(style), [style]);
  useEffect(() => engineRef.current?.setPalmRejection(palmRejection), [palmRejection]);
  // ruler edge (fraction endpoints depend on css size via the bar-height offset)
  useEffect(() => {
    const t = transformRef.current;
    engineRef.current?.setRuler(ruler ? rulerEdgeLine(ruler, t.cssW, t.cssH) : null);
  }, [ruler, cssW, cssH]);
  useEffect(() => {
    if (props.clock) engineRef.current?.setClock(props.clock);
  }, [props.clock]);

  // two-finger pan: touch-action:none blocks native scrolling on the page,
  // so finger scrolling is implemented here (matches Notability's gesture)
  useEffect(() => {
    const canvas = liveRef.current;
    const scroller = scrollRef.current;
    if (!canvas || !scroller) return;
    const touches = new Map<number, { x: number; y: number }>();
    const mid = () => {
      const [a, b] = [...touches.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !touches.has(e.pointerId)) return;
      if (touches.size !== 2) {
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        return;
      }
      const before = mid();
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = mid();
      scroller.scrollLeft -= after.x - before.x;
      scroller.scrollTop -= after.y - before.y;
    };
    const onUp = (e: PointerEvent) => touches.delete(e.pointerId);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, []);

  // text tool: tap an empty spot → place a text item and open inline editing
  useEffect(() => {
    if (tool !== 'text') return;
    const canvas = liveRef.current;
    if (!canvas) return;
    const place = (e: PointerEvent) => {
      const rect = rectRef.current;
      if (!rect) return;
      const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      const item: NoteTextItem = {
        id: newId(),
        x,
        y,
        wFrac: TEXT_WFRAC,
        fontSizeFrac: TEXT_FONTSIZE_FRAC,
        color: propsRef.current.style.color,
        text: '',
      };
      propsRef.current.onCommitText(item);
      setEditingText({ id: item.id, value: '' });
    };
    canvas.addEventListener('pointerdown', place);
    return () => canvas.removeEventListener('pointerdown', place);
  }, [tool]);

  // shape tool: drag to draw (live preview, commit on release)
  useEffect(() => {
    if (tool !== 'shape') return;
    const canvas = liveRef.current;
    if (!canvas) return;
    let anchor: { x: number; y: number } | null = null;
    const toFrac = (e: PointerEvent) => {
      const rect = rectRef.current;
      if (!rect) return null;
      return {
        x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
        y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
      };
    };
    const down = (e: PointerEvent) => {
      anchor = toFrac(e);
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!anchor) return;
      const pt = toFrac(e);
      if (!pt) return;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const r = normalizeRect(anchor.x, anchor.y, pt.x, pt.y);
      const t = transformRef.current;
      renderShape(ctx, {
        id: 'preview',
        kind: propsRef.current.shapeKind,
        x0: r.x,
        y0: r.y,
        x1: r.x + r.w,
        y1: r.y + r.h,
        color: propsRef.current.style.color,
        widthFrac: propsRef.current.style.widthFrac,
      }, t);
    };
    const up = (e: PointerEvent) => {
      if (!anchor) return;
      const pt = toFrac(e);
      const a = anchor;
      anchor = null;
      clearLive(canvas);
      if (!pt || !isShapeDrag(a.x, a.y, pt.x, pt.y)) return;
      const r = normalizeRect(a.x, a.y, pt.x, pt.y);
      propsRef.current.onCommitShape({
        id: newId(),
        kind: propsRef.current.shapeKind,
        x0: r.x,
        y0: r.y,
        x1: r.x + r.w,
        y1: r.y + r.h,
        color: propsRef.current.style.color,
        widthFrac: propsRef.current.style.widthFrac,
      });
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', () => {
      anchor = null;
      clearLive(canvas);
    });
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
    };
  }, [tool]);

  return (
    <div ref={scrollRef} className="flex-1 overflow-auto bg-slate-100">
      <div className="mx-auto w-fit px-3 py-4">
        <div
          className="relative bg-white shadow-md ring-1 ring-slate-200"
          style={{
            width: cssW > 0 ? Math.round(cssW) : 320,
            height: cssH > 0 ? Math.round(cssH) : 452,
            touchAction: 'none',
            WebkitTouchCallout: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none',
          }}
        >
          <canvas ref={paperRef} className="absolute inset-0" />
          {/* placed images — own layer so eraser punches and ink repaints never touch them */}
          <canvas ref={imageRef} className="pointer-events-none absolute inset-0" />
          <canvas ref={highlightRef} className="absolute inset-0" />
          <canvas ref={inkRef} className="absolute inset-0" />
          <canvas ref={liveRef} className="absolute inset-0" style={{ touchAction: 'none' }} />
          {/* prediction tip — own layer so clearing it never erases ink */}
          <canvas ref={predRef} className="pointer-events-none absolute inset-0" />
          {/* text items — each item interactive; the layer itself passes events
              through so placement taps reach the live canvas */}
          <div className="pointer-events-none absolute inset-0">
            {page.texts.map((item) => {
              const isEditing = editingText?.id === item.id;
              return (
                <div
                  key={item.id}
                  style={{
                    position: 'absolute',
                    left: `${item.x * 100}%`,
                    top: `${item.y * 100}%`,
                    width: `${(item.wFrac ?? TEXT_WFRAC) * 100}%`,
                    fontSize: item.fontSizeFrac * cssW,
                    color: item.color,
                    lineHeight: 1.3,
                    whiteSpace: 'pre-wrap',
                    cursor: 'text',
                    pointerEvents: 'auto',
                  }}
                  onPointerDown={(e) => {
                    if (!isEditing) e.stopPropagation(); // don't place a new text underneath
                    if (tool === 'text' || tool === 'select') {
                      e.preventDefault();
                      setEditingText({ id: item.id, value: item.text });
                    }
                  }}
                >
                  {isEditing ? (
                    <textarea
                      ref={(el) => {
                        // focus after the click that placed us finishes its
                        // default focus handling — autoFocus loses the race
                        if (el) setTimeout(() => el.focus(), 0);
                      }}
                      value={editingText.value}
                      onChange={(e) => setEditingText({ id: item.id, value: e.target.value })}
                      onBlur={() => {
                        const value = editingText.value;
                        setEditingText(null);
                        if (value.trim() === '') props.onDeleteText(item.id);
                        else props.onUpdateText(item.id, value);
                      }}
                      style={{
                        width: '100%',
                        minHeight: item.fontSizeFrac * cssW * 1.4,
                        background: 'rgba(37,99,235,0.06)',
                        outline: '2px solid rgb(37,99,235)',
                        border: 'none',
                        resize: 'none',
                        font: 'inherit',
                        color: 'inherit',
                        padding: 0,
                        overflow: 'hidden',
                      }}
                    />
                  ) : (
                    item.text || <span className="opacity-30">Text…</span>
                  )}
                </div>
              );
            })}
          </div>
          {/* selected image chrome — box + corner handles (select tool only) */}
          {tool === 'select' && selectedImage && cssW > 0 && (
            <ImageOverlay
              item={selectedImage}
              cssW={cssW}
              cssH={cssH}
              rectRef={rectRef as RefObject<DOMRect | null>}
              transformRef={transformRef as RefObject<{ cssW: number; cssH: number; dpr: number }>}
              onEditStart={props.onImageEditStart}
              onUpdateImage={props.onUpdateImage}
              onDeleteImage={() => props.onDeleteImage(selectedImage.id)}
            />
          )}
          {/* ruler straightedge — body moves, knob rotates, end handles resize
              the length, the top grip resizes thickness (screen-clamped) */}
          {ruler && cssW > 0 && (
            <RulerOverlay
              ruler={ruler}
              cssW={cssW}
              cssH={cssH}
              rectRef={rectRef as RefObject<DOMRect | null>}
              transformRef={transformRef as RefObject<{ cssW: number; cssH: number; dpr: number }>}
              viewportRef={viewportRef}
              onRulerChange={props.onRulerChange}
            />
          )}
        </div>
        <p className="mt-2 text-center text-xs text-slate-400">Page {page.order + 1}</p>
      </div>
    </div>
  );
}
