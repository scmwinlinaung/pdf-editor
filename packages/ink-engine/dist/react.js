import {
  InkEngine,
  drawRuledLines,
  inkCounters,
  renderCommittedHighlight,
  renderCommittedInk,
  renderPageThumb,
  renderShape,
  sizeCanvas
} from "./chunk-AI6ZRD4N.js";
import {
  defaultNoteStore
} from "./chunk-27UE2GIG.js";
import {
  buildStrokeFromDraft,
  createPageSaver,
  isShapeDrag,
  normalizeRect
} from "./chunk-377UU3XM.js";
import {
  DEFAULT_RULER,
  PAPER_ASPECTS,
  RULER_BAR_H_PX,
  RULER_TOL_PX,
  clonePage,
  createPage,
  findStrokeAt,
  newId,
  rulerEdgeLine,
  rulerTicks,
  snapAngle,
  straightenStroke
} from "./chunk-XE2K2QRU.js";

// src/react/NoteEditor.tsx
import { useCallback, useEffect as useEffect3, useState as useState4 } from "react";
import { ArrowLeft, ChevronUp, Pen as Pen2, Redo2, Undo2, ZoomIn, ZoomOut } from "lucide-react";

// src/react/CanvasStage.tsx
import { useEffect, useRef as useRef2, useState } from "react";

// src/react/RulerOverlay.tsx
import { useMemo, useRef } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
function RulerOverlay({ ruler, cssW, cssH, rectRef, transformRef, onRulerChange }) {
  const dragRef = useRef(null);
  const ticks = useMemo(() => rulerTicks(ruler.lenFrac * cssW), [ruler.lenFrac, cssW]);
  return /* @__PURE__ */ jsxs(
    "div",
    {
      "aria-label": "Ruler",
      style: {
        position: "absolute",
        left: `${ruler.xF * 100}%`,
        top: `${ruler.yF * 100}%`,
        width: `${ruler.lenFrac * 100}%`,
        height: RULER_BAR_H_PX,
        transform: `translate(-50%, -50%) rotate(${ruler.angle}rad)`,
        background: "rgba(255,255,255,0.94)",
        border: "1px solid #cbd5e1",
        borderRadius: 8,
        boxShadow: "0 1px 3px rgba(15,23,42,0.18), 0 4px 14px rgba(15,23,42,0.12)",
        touchAction: "none",
        cursor: "grab"
      },
      onPointerDown: (e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = { kind: "move", startX: e.clientX, startY: e.clientY, ruler };
      },
      onPointerMove: (e) => {
        const d = dragRef.current;
        if (!d || d.kind !== "move") return;
        const t = transformRef.current;
        if (!t) return;
        onRulerChange({
          ...d.ruler,
          xF: Math.min(1, Math.max(0, d.ruler.xF + (e.clientX - d.startX) / t.cssW)),
          yF: Math.min(1, Math.max(0, d.ruler.yF + (e.clientY - d.startY) / t.cssH))
        });
      },
      onPointerUp: () => {
        dragRef.current = null;
      },
      onPointerCancel: () => {
        dragRef.current = null;
      },
      children: [
        /* @__PURE__ */ jsx("div", { className: "absolute inset-x-1 top-0 h-[2px] rounded bg-slate-500/70" }),
        cssW > 0 && /* @__PURE__ */ jsxs(
          "svg",
          {
            width: "100%",
            height: "100%",
            viewBox: `0 0 ${Math.max(ruler.lenFrac * cssW, 1)} ${RULER_BAR_H_PX}`,
            preserveAspectRatio: "none",
            "aria-hidden": "true",
            children: [
              ticks.map((t, i) => /* @__PURE__ */ jsx(
                "line",
                {
                  x1: t.x,
                  y1: 0,
                  x2: t.x,
                  y2: t.len,
                  stroke: "#0f172a",
                  strokeWidth: t.label ? 1.2 : 1,
                  shapeRendering: "crispEdges"
                },
                `tick-${i}`
              )),
              ticks.map(
                (t, i) => t.label && /* @__PURE__ */ jsx(
                  "text",
                  {
                    x: t.x + 3,
                    y: 24,
                    fontSize: 9.5,
                    fill: "#334155",
                    fontFamily: "ui-sans-serif, system-ui, sans-serif",
                    children: t.label
                  },
                  `tick-label-${i}`
                )
              )
            ]
          }
        ),
        /* @__PURE__ */ jsx(
          "div",
          {
            "aria-label": "Rotate ruler",
            style: {
              position: "absolute",
              right: -10,
              top: -10,
              width: 24,
              height: 24,
              borderRadius: "50%",
              border: "2px solid white",
              background: "rgb(37,99,235)",
              boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
              touchAction: "none",
              cursor: "grab"
            },
            onPointerDown: (e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = { kind: "rotate", startX: 0, startY: 0, ruler };
            },
            onPointerMove: (e) => {
              const d = dragRef.current;
              const rect = rectRef.current;
              if (!d || d.kind !== "rotate" || !rect) return;
              const t = transformRef.current;
              const cx = rect.left + d.ruler.xF * t.cssW;
              const cy = rect.top + d.ruler.yF * t.cssH;
              onRulerChange({ ...d.ruler, angle: snapAngle(Math.atan2(e.clientY - cy, e.clientX - cx)) });
            },
            onPointerUp: () => {
              dragRef.current = null;
            },
            onPointerCancel: () => {
              dragRef.current = null;
            }
          }
        )
      ]
    }
  );
}

// src/react/CanvasStage.tsx
import { jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
var MAX_RENDER_WIDTH = 1200;
var UNDERLAY_DEBOUNCE_MS = 150;
var TEXT_WFRAC = 0.6;
var TEXT_FONTSIZE_FRAC = 0.032;
function clearLive(canvas) {
  canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
}
function CanvasStage(props) {
  const { page, tool, style, palmRejection, zoom, ruled, underlayDoc, ruler } = props;
  const scrollRef = useRef2(null);
  const paperRef = useRef2(null);
  const highlightRef = useRef2(null);
  const inkRef = useRef2(null);
  const liveRef = useRef2(null);
  const predRef = useRef2(null);
  const engineRef = useRef2(null);
  const [availW, setAvailW] = useState(0);
  const [editingText, setEditingText] = useState(null);
  const rectRef = useRef2(null);
  const transformRef = useRef2({ cssW: 0, cssH: 0, dpr: 1 });
  const strokesRef = useRef2(page.strokes);
  const shapesRef = useRef2(page.shapes);
  const propsRef = useRef2(props);
  propsRef.current = props;
  const cssW = availW > 0 ? Math.min(availW * zoom, MAX_RENDER_WIDTH * zoom) : 0;
  const cssH = cssW > 0 ? cssW * page.aspect : 0;
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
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
  useEffect(() => {
    const refresh = () => {
      rectRef.current = liveRef.current?.parentElement?.getBoundingClientRect() ?? null;
    };
    refresh();
    const scroller = scrollRef.current;
    scroller?.addEventListener("scroll", refresh, { passive: true });
    window.addEventListener("resize", refresh);
    return () => {
      scroller?.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
    };
  }, [cssW, cssH]);
  useEffect(() => {
    transformRef.current = { cssW, cssH, dpr };
    if (cssW > 0) {
      for (const c of [paperRef.current, highlightRef.current, inkRef.current, liveRef.current, predRef.current]) {
        if (c) sizeCanvas(c, cssW, cssH, dpr);
      }
      const paperCtx = paperRef.current?.getContext("2d");
      if (paperCtx) {
        paperCtx.fillStyle = "#ffffff";
        paperCtx.fillRect(0, 0, paperRef.current.width, paperRef.current.height);
        if (ruled && !page.underlay) drawRuledLines(paperCtx, cssW, cssH, dpr);
      }
    }
  }, [cssW, cssH, dpr, ruled, page.id, page.underlay]);
  const underlayTaskRef = useRef2(null);
  const underlaySeqRef = useRef2(0);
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
          const scale = cssW * dpr / base.width;
          const viewport = pdfPage.getViewport({ scale });
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const ctx = canvas.getContext("2d");
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          underlayTaskRef.current?.cancel();
          const task = pdfPage.render({ canvas, canvasContext: ctx, viewport });
          underlayTaskRef.current = task;
          await task.promise;
          pdfPage.cleanup();
        } catch {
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
  useEffect(() => {
    if (cssW <= 0) return;
    strokesRef.current = page.strokes;
    shapesRef.current = page.shapes;
    const hlCtx = highlightRef.current?.getContext("2d");
    const inkCtx = inkRef.current?.getContext("2d");
    const t = transformRef.current;
    if (hlCtx) renderCommittedHighlight(hlCtx, page.strokes, t);
    if (inkCtx) renderCommittedInk(inkCtx, page.strokes, page.shapes, t);
    engineRef.current?.invalidate();
    engineRef.current?.setAspect(page.aspect);
  }, [page, cssW, cssH]);
  useEffect(() => {
    const live = liveRef.current;
    if (!live) return;
    const engine = new InkEngine({
      liveCanvas: live,
      predCanvas: predRef.current,
      eraseTargets: [inkRef.current, highlightRef.current].filter(
        (c) => c !== null
      ),
      getPageRect: () => rectRef.current,
      getTransform: () => transformRef.current,
      pageAspect: page.aspect,
      callbacks: {
        onCommitStroke: (draft) => {
          const t = transformRef.current;
          let effective = draft;
          const ruler2 = propsRef.current.ruler;
          if (ruler2) {
            const seg = straightenStroke(rulerEdgeLine(ruler2, t.cssW, t.cssH), draft.points, RULER_TOL_PX, t.cssW, t.cssH);
            if (seg) {
              const p0 = draft.points[0];
              const p1 = draft.points[draft.points.length - 1];
              effective = {
                ...draft,
                points: [
                  { x: seg.x0, y: seg.y0, p: p0.p, t: p0.t },
                  { x: seg.x1, y: seg.y1, p: p1.p, t: p1.t }
                ]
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
            ...update.added
          ];
          propsRef.current.onErase(update);
        },
        onTap: (xF, yF) => {
          const { tool: currentTool } = propsRef.current;
          if (currentTool === "select") {
            const hit = findStrokeAt(strokesRef.current, xF, yF, 0.01, page.aspect);
            propsRef.current.onSelect(hit?.id ?? null);
          }
        },
        onCancel: () => {
        }
      }
    });
    engine.setStrokeProvider(() => strokesRef.current);
    engine.setShapeProvider(() => shapesRef.current);
    engine.attach();
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);
  useEffect(() => engineRef.current?.setTool(tool), [tool]);
  useEffect(() => engineRef.current?.setStyle(style), [style]);
  useEffect(() => engineRef.current?.setPalmRejection(palmRejection), [palmRejection]);
  useEffect(() => {
    const t = transformRef.current;
    engineRef.current?.setRuler(ruler ? rulerEdgeLine(ruler, t.cssW, t.cssH) : null);
  }, [ruler, cssW, cssH]);
  useEffect(() => {
    if (props.clock) engineRef.current?.setClock(props.clock);
  }, [props.clock]);
  useEffect(() => {
    const canvas = liveRef.current;
    const scroller = scrollRef.current;
    if (!canvas || !scroller) return;
    const touches = /* @__PURE__ */ new Map();
    const mid = () => {
      const [a, b] = [...touches.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    const onDown = (e) => {
      if (e.pointerType === "touch") touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const onMove = (e) => {
      if (e.pointerType !== "touch" || !touches.has(e.pointerId)) return;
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
    const onUp = (e) => touches.delete(e.pointerId);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, []);
  useEffect(() => {
    if (tool !== "text") return;
    const canvas = liveRef.current;
    if (!canvas) return;
    const place = (e) => {
      const rect = rectRef.current;
      if (!rect) return;
      const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      const item = {
        id: newId(),
        x,
        y,
        wFrac: TEXT_WFRAC,
        fontSizeFrac: TEXT_FONTSIZE_FRAC,
        color: propsRef.current.style.color,
        text: ""
      };
      propsRef.current.onCommitText(item);
      setEditingText({ id: item.id, value: "" });
    };
    canvas.addEventListener("pointerdown", place);
    return () => canvas.removeEventListener("pointerdown", place);
  }, [tool]);
  useEffect(() => {
    if (tool !== "shape") return;
    const canvas = liveRef.current;
    if (!canvas) return;
    let anchor = null;
    const toFrac = (e) => {
      const rect = rectRef.current;
      if (!rect) return null;
      return {
        x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
        y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))
      };
    };
    const down = (e) => {
      anchor = toFrac(e);
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
      if (!anchor) return;
      const pt = toFrac(e);
      if (!pt) return;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const r = normalizeRect(anchor.x, anchor.y, pt.x, pt.y);
      const t = transformRef.current;
      renderShape(ctx, {
        id: "preview",
        kind: propsRef.current.shapeKind,
        x0: r.x,
        y0: r.y,
        x1: r.x + r.w,
        y1: r.y + r.h,
        color: propsRef.current.style.color,
        widthFrac: propsRef.current.style.widthFrac
      }, t);
    };
    const up = (e) => {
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
        widthFrac: propsRef.current.style.widthFrac
      });
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", () => {
      anchor = null;
      clearLive(canvas);
    });
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
    };
  }, [tool]);
  return /* @__PURE__ */ jsx2("div", { ref: scrollRef, className: "flex-1 overflow-auto bg-slate-100", children: /* @__PURE__ */ jsxs2("div", { className: "mx-auto w-fit px-3 py-4", children: [
    /* @__PURE__ */ jsxs2(
      "div",
      {
        className: "relative bg-white shadow-md ring-1 ring-slate-200",
        style: {
          width: cssW > 0 ? Math.round(cssW) : 320,
          height: cssH > 0 ? Math.round(cssH) : 452,
          touchAction: "none",
          WebkitTouchCallout: "none",
          userSelect: "none",
          WebkitUserSelect: "none"
        },
        children: [
          /* @__PURE__ */ jsx2("canvas", { ref: paperRef, className: "absolute inset-0" }),
          /* @__PURE__ */ jsx2("canvas", { ref: highlightRef, className: "absolute inset-0" }),
          /* @__PURE__ */ jsx2("canvas", { ref: inkRef, className: "absolute inset-0" }),
          /* @__PURE__ */ jsx2("canvas", { ref: liveRef, className: "absolute inset-0", style: { touchAction: "none" } }),
          /* @__PURE__ */ jsx2("canvas", { ref: predRef, className: "pointer-events-none absolute inset-0" }),
          /* @__PURE__ */ jsx2("div", { className: "pointer-events-none absolute inset-0", children: page.texts.map((item) => {
            const isEditing = editingText?.id === item.id;
            return /* @__PURE__ */ jsx2(
              "div",
              {
                style: {
                  position: "absolute",
                  left: `${item.x * 100}%`,
                  top: `${item.y * 100}%`,
                  width: `${(item.wFrac ?? TEXT_WFRAC) * 100}%`,
                  fontSize: item.fontSizeFrac * cssW,
                  color: item.color,
                  lineHeight: 1.3,
                  whiteSpace: "pre-wrap",
                  cursor: "text",
                  pointerEvents: "auto"
                },
                onPointerDown: (e) => {
                  if (!isEditing) e.stopPropagation();
                  if (tool === "text" || tool === "select") {
                    e.preventDefault();
                    setEditingText({ id: item.id, value: item.text });
                  }
                },
                children: isEditing ? /* @__PURE__ */ jsx2(
                  "textarea",
                  {
                    ref: (el) => {
                      if (el) setTimeout(() => el.focus(), 0);
                    },
                    value: editingText.value,
                    onChange: (e) => setEditingText({ id: item.id, value: e.target.value }),
                    onBlur: () => {
                      const value = editingText.value;
                      setEditingText(null);
                      if (value.trim() === "") props.onDeleteText(item.id);
                      else props.onUpdateText(item.id, value);
                    },
                    style: {
                      width: "100%",
                      minHeight: item.fontSizeFrac * cssW * 1.4,
                      background: "rgba(37,99,235,0.06)",
                      outline: "2px solid rgb(37,99,235)",
                      border: "none",
                      resize: "none",
                      font: "inherit",
                      color: "inherit",
                      padding: 0,
                      overflow: "hidden"
                    }
                  }
                ) : item.text || /* @__PURE__ */ jsx2("span", { className: "opacity-30", children: "Text\u2026" })
              },
              item.id
            );
          }) }),
          ruler && cssW > 0 && /* @__PURE__ */ jsx2(
            RulerOverlay,
            {
              ruler,
              cssW,
              cssH,
              rectRef,
              transformRef,
              onRulerChange: props.onRulerChange
            }
          )
        ]
      }
    ),
    /* @__PURE__ */ jsxs2("p", { className: "mt-2 text-center text-xs text-slate-400", children: [
      "Page ",
      page.order + 1
    ] })
  ] }) });
}

// src/react/ToolDock.tsx
import { useState as useState2 } from "react";
import { ChevronDown, Circle, Highlighter, Eraser, Minus, MousePointer2, Pen, Settings2, Square, Trash2, Type } from "lucide-react";
import { Fragment, jsx as jsx3, jsxs as jsxs3 } from "react/jsx-runtime";
var COLORS = [
  "#1f2937",
  // near-black
  "#6b7280",
  // gray
  "#dc2626",
  // red (brand)
  "#ea580c",
  // orange
  "#eab308",
  // yellow
  "#16a34a",
  // green
  "#0d9488",
  // teal
  "#2563eb",
  // blue
  "#4f46e5",
  // indigo
  "#9333ea",
  // purple
  "#92400e"
  // brown
];
var WIDTH_PRESETS = [2e-3, 4e-3, 8e-3];
var TOOLS = [
  { tool: "pen", label: "Pen", icon: Pen },
  { tool: "highlighter", label: "Highlighter", icon: Highlighter },
  { tool: "eraser", label: "Eraser", icon: Eraser },
  { tool: "select", label: "Select", icon: MousePointer2 },
  { tool: "text", label: "Text", icon: Type },
  { tool: "shape", label: "Shapes", icon: Square }
];
var SHAPE_KINDS = [
  { kind: "line", label: "Line", icon: Minus },
  { kind: "rect", label: "Rectangle", icon: Square },
  { kind: "ellipse", label: "Ellipse", icon: Circle }
];
function ToolDock(props) {
  const { tool, style, palmRejection, rulerOn, hasSelection } = props;
  const [settingsOpen, setSettingsOpen] = useState2(false);
  const isPenKind = tool === "pen" || tool === "highlighter";
  return /* @__PURE__ */ jsxs3("div", { className: "relative border-t border-slate-200 bg-white", children: [
    hasSelection && /* @__PURE__ */ jsxs3(
      "button",
      {
        type: "button",
        onClick: props.onDeleteSelection,
        className: "absolute -top-14 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-rose-700",
        children: [
          /* @__PURE__ */ jsx3(Trash2, { className: "h-4 w-4", "aria-hidden": "true" }),
          " Delete stroke"
        ]
      }
    ),
    /* @__PURE__ */ jsxs3("div", { className: "mx-auto flex max-w-3xl items-center justify-between gap-1 overflow-x-auto px-2 py-2", children: [
      /* @__PURE__ */ jsx3("div", { className: "flex items-center gap-1", children: TOOLS.map(({ tool: t, label, icon: Icon }) => /* @__PURE__ */ jsx3(
        "button",
        {
          type: "button",
          title: label,
          "aria-label": label,
          "aria-pressed": tool === t,
          onClick: () => props.onToolChange(t),
          className: `rounded-lg p-2.5 transition-colors ${tool === t ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100"}`,
          children: /* @__PURE__ */ jsx3(Icon, { className: "h-5 w-5", "aria-hidden": "true" })
        },
        t
      )) }),
      tool === "shape" ? /* @__PURE__ */ jsxs3("div", { className: "flex items-center gap-1", "aria-label": "Shape type", children: [
        SHAPE_KINDS.map(({ kind, label, icon: Icon }) => /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            title: label,
            "aria-label": label,
            "aria-pressed": props.shapeKind === kind,
            onClick: () => props.onShapeKindChange(kind),
            className: `rounded-lg p-2 transition-colors ${props.shapeKind === kind ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100"}`,
            children: /* @__PURE__ */ jsx3(Icon, { className: "h-4.5 w-4.5", "aria-hidden": "true" })
          },
          kind
        )),
        /* @__PURE__ */ jsx3("div", { className: "flex items-center gap-1.5 pl-2", "aria-label": "Shape color", children: COLORS.slice(0, 6).map((c) => /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            "aria-label": `Color ${c}`,
            "aria-pressed": style.color === c,
            onClick: () => props.onStyleChange({ ...style, color: c }),
            className: `h-6 w-6 shrink-0 rounded-full border-2 ${style.color === c ? "scale-110 border-slate-800" : "border-slate-200"}`,
            style: { backgroundColor: c }
          },
          c
        )) })
      ] }) : isPenKind ? /* @__PURE__ */ jsxs3(Fragment, { children: [
        /* @__PURE__ */ jsx3("div", { className: "flex items-center gap-1.5", "aria-label": "Stroke color", children: COLORS.map((c) => /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            title: c,
            "aria-label": `Color ${c}`,
            "aria-pressed": style.color === c,
            onClick: () => props.onStyleChange({ ...style, color: c }),
            className: `h-7 w-7 shrink-0 rounded-full border-2 transition-transform ${style.color === c ? "scale-110 border-slate-800" : "border-slate-200 hover:scale-105"}`,
            style: { backgroundColor: c }
          },
          c
        )) }),
        /* @__PURE__ */ jsx3("div", { className: "flex items-center gap-1", "aria-label": "Stroke width", children: WIDTH_PRESETS.map((w) => /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            title: `Width ${w}`,
            "aria-label": `Width ${w}`,
            "aria-pressed": Math.abs(style.widthFrac - w) < 1e-6,
            onClick: () => props.onStyleChange({ ...style, widthFrac: w }),
            className: `flex h-9 w-9 items-center justify-center rounded-lg ${Math.abs(style.widthFrac - w) < 1e-6 ? "bg-slate-900/10" : "hover:bg-slate-100"}`,
            children: /* @__PURE__ */ jsx3(
              "span",
              {
                className: "block rounded-full",
                style: {
                  width: 4 + w * 800,
                  height: 4 + w * 800,
                  backgroundColor: style.color
                }
              }
            )
          },
          w
        )) })
      ] }) : /* @__PURE__ */ jsx3("div", { className: "flex-1 text-center text-xs text-slate-400", children: tool === "eraser" ? "Eraser removes only the touched ink" : tool === "text" ? "Tap the page to place text" : "Tap a stroke to select" }),
      /* @__PURE__ */ jsx3(
        "button",
        {
          type: "button",
          title: "Hide toolbar",
          "aria-label": "Hide toolbar",
          onClick: props.onHide,
          className: "rounded-lg p-2.5 text-slate-600 hover:bg-slate-100",
          children: /* @__PURE__ */ jsx3(ChevronDown, { className: "h-5 w-5", "aria-hidden": "true" })
        }
      ),
      /* @__PURE__ */ jsx3(
        "button",
        {
          type: "button",
          title: "Settings",
          "aria-label": "Settings",
          "aria-expanded": settingsOpen,
          onClick: () => setSettingsOpen((v) => !v),
          className: "rounded-lg p-2.5 text-slate-600 hover:bg-slate-100",
          children: /* @__PURE__ */ jsx3(Settings2, { className: "h-5 w-5", "aria-hidden": "true" })
        }
      )
    ] }),
    settingsOpen && /* @__PURE__ */ jsxs3("div", { className: "absolute bottom-full right-2 mb-2 w-64 rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-xl", children: [
      /* @__PURE__ */ jsxs3("label", { className: "flex items-center justify-between gap-2", children: [
        /* @__PURE__ */ jsx3("span", { children: "Palm rejection" }),
        /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            role: "switch",
            "aria-checked": palmRejection === "auto",
            onClick: () => props.onPalmChange(palmRejection === "auto" ? "off" : "auto"),
            className: `relative h-6 w-11 rounded-full transition-colors ${palmRejection === "auto" ? "bg-emerald-500" : "bg-slate-300"}`,
            children: /* @__PURE__ */ jsx3(
              "span",
              {
                className: `absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${palmRejection === "auto" ? "left-[22px]" : "left-0.5"}`
              }
            )
          }
        )
      ] }),
      /* @__PURE__ */ jsxs3("label", { className: "mt-3 flex items-center justify-between gap-2", children: [
        /* @__PURE__ */ jsx3("span", { children: "Ruler" }),
        /* @__PURE__ */ jsx3(
          "button",
          {
            type: "button",
            role: "switch",
            "aria-checked": rulerOn,
            onClick: () => props.onRulerToggle(!rulerOn),
            className: `relative h-6 w-11 rounded-full transition-colors ${rulerOn ? "bg-emerald-500" : "bg-slate-300"}`,
            children: /* @__PURE__ */ jsx3(
              "span",
              {
                className: `absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${rulerOn ? "left-[22px]" : "left-0.5"}`
              }
            )
          }
        )
      ] }),
      /* @__PURE__ */ jsx3("p", { className: "mt-2 text-xs text-slate-500", children: rulerOn ? "Draw along the ruler edge for perfectly straight lines. Drag it to move, drag the knob to rotate." : "On: while Apple Pencil is active, fingers pan but never draw. Off: finger draws too." })
    ] })
  ] });
}

// src/react/PageRail.tsx
import { useEffect as useEffect2, useMemo as useMemo2, useState as useState3 } from "react";
import { Copy, Plus, Trash2 as Trash22 } from "lucide-react";
import { jsx as jsx4, jsxs as jsxs4 } from "react/jsx-runtime";
var thumbCache = /* @__PURE__ */ new Map();
function thumbFor(page) {
  const key = `${page.id}:${page.rev}`;
  let url = thumbCache.get(key);
  if (!url) {
    url = renderPageThumb(page);
    if (thumbCache.size > 60) thumbCache.clear();
    thumbCache.set(key, url);
  }
  return url;
}
function PageRail(props) {
  const { pages, pageIndex } = props;
  const [thumbs, setThumbs] = useState3([]);
  useEffect2(() => {
    let cancelled = false;
    void (async () => {
      const next = [];
      for (const page of pages) {
        let url = null;
        if (props.renderThumb && page.underlay) {
          url = await props.renderThumb(page);
        }
        if (cancelled) return;
        next.push(url ?? thumbFor(page));
        setThumbs(next.slice());
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pages, props.renderThumb]);
  const height = useMemo2(() => 200, []);
  return /* @__PURE__ */ jsxs4("div", { className: "hidden w-28 shrink-0 flex-col border-r border-slate-200 bg-slate-50 md:flex", children: [
    /* @__PURE__ */ jsx4("div", { className: "flex-1 space-y-2 overflow-y-auto p-2", children: pages.map((page, i) => /* @__PURE__ */ jsxs4("div", { className: "group relative", children: [
      /* @__PURE__ */ jsx4(
        "button",
        {
          type: "button",
          onClick: () => props.onSelect(i),
          "aria-label": `Page ${i + 1}`,
          "aria-current": i === pageIndex,
          className: `block w-full overflow-hidden rounded-md border-2 bg-white transition-colors ${i === pageIndex ? "border-brand-600" : "border-slate-200 hover:border-slate-400"}`,
          children: thumbs[i] ? (
            // eslint-disable-next-line @next/next/no-img-element
            /* @__PURE__ */ jsx4("img", { src: thumbs[i], alt: `Page ${i + 1} thumbnail`, className: "block w-full" })
          ) : /* @__PURE__ */ jsx4("div", { style: { height: height / 2 }, className: "animate-pulse bg-slate-100" })
        }
      ),
      /* @__PURE__ */ jsxs4("div", { className: "absolute right-1 top-1 hidden gap-1 group-hover:flex", children: [
        /* @__PURE__ */ jsx4(
          "button",
          {
            type: "button",
            title: "Duplicate page",
            "aria-label": `Duplicate page ${i + 1}`,
            onClick: () => props.onDuplicate(page.id),
            className: "rounded bg-white/90 p-1 text-slate-600 shadow hover:text-slate-900",
            children: /* @__PURE__ */ jsx4(Copy, { className: "h-3.5 w-3.5", "aria-hidden": "true" })
          }
        ),
        pages.length > 1 && /* @__PURE__ */ jsx4(
          "button",
          {
            type: "button",
            title: "Delete page",
            "aria-label": `Delete page ${i + 1}`,
            onClick: () => {
              if (window.confirm(`Delete page ${i + 1}? This cannot be undone.`)) {
                props.onDelete(page.id);
              }
            },
            className: "rounded bg-white/90 p-1 text-rose-500 shadow hover:text-rose-700",
            children: /* @__PURE__ */ jsx4(Trash22, { className: "h-3.5 w-3.5", "aria-hidden": "true" })
          }
        )
      ] }),
      /* @__PURE__ */ jsx4("span", { className: "absolute bottom-1 left-1 rounded bg-white/85 px-1 text-[10px] font-medium text-slate-500", children: i + 1 })
    ] }, page.id)) }),
    /* @__PURE__ */ jsxs4(
      "button",
      {
        type: "button",
        onClick: props.onAdd,
        className: "flex items-center justify-center gap-1 border-t border-slate-200 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900",
        children: [
          /* @__PURE__ */ jsx4(Plus, { className: "h-4 w-4", "aria-hidden": "true" }),
          " Page"
        ]
      }
    )
  ] });
}

// src/react/NoteEditor.tsx
import { Fragment as Fragment2, jsx as jsx5, jsxs as jsxs5 } from "react/jsx-runtime";
var ZOOM_MIN = 0.5;
var ZOOM_MAX = 3;
function NoteEditor({
  doc,
  onClose,
  underlayDoc = null,
  clock,
  decorateStroke,
  onStrokeSelect,
  topBarExtras,
  stageOverlay,
  bottomBar
}) {
  const [tool, setTool] = useState4("pen");
  const [style, setStyle] = useState4({ kind: "pen", color: "#1f2937", widthFrac: 4e-3 });
  const [palmRejection, setPalmRejection] = useState4("auto");
  const [zoom, setZoom] = useState4(1);
  const [selectedStrokeId, setSelectedStrokeId] = useState4(null);
  const [shapeKind, setShapeKind] = useState4("line");
  const [ruler, setRuler] = useState4(null);
  const [rulerOn, setRulerOn] = useState4(false);
  const [dockHidden, setDockHidden] = useState4(false);
  const activeRuler = rulerOn ? ruler ?? DEFAULT_RULER : null;
  const renderThumb = useCallback(
    async (page) => {
      if (!page.underlay || !underlayDoc) return null;
      try {
        const pdfPage = await underlayDoc.getPage(page.underlay.pageIndex + 1);
        const base = pdfPage.getViewport({ scale: 1 });
        const viewport = pdfPage.getViewport({ scale: 160 / base.width });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await pdfPage.render({ canvas, canvasContext: canvas.getContext("2d"), viewport }).promise;
        pdfPage.cleanup();
        return canvas.toDataURL("image/jpeg", 0.7);
      } catch {
        return null;
      }
    },
    [underlayDoc]
  );
  const handleToolChange = useCallback((t) => {
    setTool(t);
    setSelectedStrokeId(null);
    if (t === "pen" || t === "highlighter") {
      setStyle((s) => ({ ...s, kind: t === "pen" ? "pen" : "highlighter" }));
    }
  }, []);
  const commitStroke = useCallback(
    (stroke) => {
      if (!doc.activePage) return;
      const next = decorateStroke ? decorateStroke(stroke) : stroke;
      doc.mutatePage(doc.activePage.id, (draft) => ({ ...draft, strokes: [...draft.strokes, next] }));
    },
    [doc, decorateStroke]
  );
  const eraseStart = useCallback(() => {
    if (!doc.activePage) return;
    doc.mutatePage(doc.activePage.id, (d) => d, { undo: "snapshot" });
  }, [doc]);
  const eraseStrokes = useCallback(
    (update) => {
      if (!doc.activePage) return;
      const dead = new Set(update.removedIds);
      doc.mutatePage(
        doc.activePage.id,
        (draft) => ({
          ...draft,
          strokes: [...draft.strokes.filter((s) => !dead.has(s.id)), ...update.added],
          shapes: draft.shapes.filter((sh) => !dead.has(sh.id))
        }),
        { undo: "none" }
      );
      if (selectedStrokeId && dead.has(selectedStrokeId)) setSelectedStrokeId(null);
    },
    [doc, selectedStrokeId]
  );
  const deleteSelection = useCallback(() => {
    if (!doc.activePage || !selectedStrokeId) return;
    doc.mutatePage(doc.activePage.id, (draft) => ({
      ...draft,
      strokes: draft.strokes.filter((s) => s.id !== selectedStrokeId)
    }));
    setSelectedStrokeId(null);
  }, [doc, selectedStrokeId]);
  const handleSelect = useCallback(
    (strokeId) => {
      setSelectedStrokeId(strokeId);
      if (!strokeId || !doc.activePage) return;
      const stroke = doc.activePage.strokes.find((s) => s.id === strokeId);
      onStrokeSelect?.(stroke ?? null);
    },
    [doc.activePage, onStrokeSelect]
  );
  const commitText = useCallback(
    (item) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({ ...draft, texts: [...draft.texts, item] }));
    },
    [doc]
  );
  const updateText = useCallback(
    (id, text) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({
        ...draft,
        texts: draft.texts.map((t) => t.id === id ? { ...t, text } : t)
      }));
    },
    [doc]
  );
  const deleteText = useCallback(
    (id) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({
        ...draft,
        texts: draft.texts.filter((t) => t.id !== id)
      }));
    },
    [doc]
  );
  const commitShape = useCallback(
    (shape) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({ ...draft, shapes: [...draft.shapes, shape] }));
    },
    [doc]
  );
  useEffect3(() => {
    const onKey = (e) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) doc.redo();
        else doc.undo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        const el = document.activeElement;
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
        if (selectedStrokeId) {
          e.preventDefault();
          deleteSelection();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doc, selectedStrokeId, deleteSelection]);
  useEffect3(() => {
    return () => {
      void doc.flush();
    };
  }, []);
  useEffect3(() => {
    window.__notesDebug = {
      strokes: () => doc.activePage?.strokes.map((s) => ({ hasAudio: Boolean(s.audioId), t0: s.t0 ?? null })) ?? [],
      texts: () => doc.activePage?.texts.map((t) => t.text) ?? [],
      shapes: () => doc.activePage?.shapes.length ?? 0,
      ink: { ...inkCounters }
    };
  });
  const [inkDebug] = useState4(
    () => typeof window !== "undefined" && window.location.search.includes("inkdebug")
  );
  useEffect3(() => {
    if (!inkDebug) return;
    const timer = setInterval(() => {
      const el = document.getElementById("ink-debug");
      if (el) el.textContent = Object.entries(inkCounters).map(([k, v]) => `${k}:${v}`).join("  ");
    }, 300);
    return () => clearInterval(timer);
  }, [inkDebug]);
  if (!doc.ready || !doc.notebook || !doc.activePage) {
    return /* @__PURE__ */ jsx5("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-white", children: /* @__PURE__ */ jsx5("p", { className: "animate-pulse text-sm text-slate-400", children: "Loading note\u2026" }) });
  }
  return /* @__PURE__ */ jsxs5("div", { className: "fixed inset-0 z-50 flex flex-col bg-white", children: [
    /* @__PURE__ */ jsxs5("div", { className: "flex h-14 shrink-0 items-center gap-2 border-b border-slate-200 px-3", children: [
      /* @__PURE__ */ jsx5(
        "button",
        {
          type: "button",
          onClick: () => {
            void doc.flush().then(onClose);
          },
          "aria-label": "Back to notes",
          className: "rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900",
          children: /* @__PURE__ */ jsx5(ArrowLeft, { className: "h-5 w-5", "aria-hidden": "true" })
        }
      ),
      /* @__PURE__ */ jsx5(
        "input",
        {
          value: doc.notebook.name,
          onChange: (e) => void doc.rename(e.target.value),
          className: "min-w-0 flex-1 rounded-lg border-none bg-transparent px-2 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none",
          "aria-label": "Note name"
        }
      ),
      /* @__PURE__ */ jsxs5("div", { className: "flex items-center gap-1", children: [
        /* @__PURE__ */ jsx5(
          "button",
          {
            type: "button",
            onClick: doc.undo,
            disabled: !doc.canUndo,
            "aria-label": "Undo",
            className: "rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30",
            children: /* @__PURE__ */ jsx5(Undo2, { className: "h-5 w-5", "aria-hidden": "true" })
          }
        ),
        /* @__PURE__ */ jsx5(
          "button",
          {
            type: "button",
            onClick: doc.redo,
            disabled: !doc.canRedo,
            "aria-label": "Redo",
            className: "rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30",
            children: /* @__PURE__ */ jsx5(Redo2, { className: "h-5 w-5", "aria-hidden": "true" })
          }
        ),
        /* @__PURE__ */ jsx5("span", { className: "mx-1 h-6 w-px bg-slate-200", "aria-hidden": "true" }),
        /* @__PURE__ */ jsx5(
          "button",
          {
            type: "button",
            onClick: () => setZoom((z) => Math.max(ZOOM_MIN, Math.round((z - 0.25) * 4) / 4)),
            disabled: zoom <= ZOOM_MIN,
            "aria-label": "Zoom out",
            className: "rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30",
            children: /* @__PURE__ */ jsx5(ZoomOut, { className: "h-5 w-5", "aria-hidden": "true" })
          }
        ),
        /* @__PURE__ */ jsxs5(
          "button",
          {
            type: "button",
            onClick: () => setZoom(1),
            "aria-label": "Fit width",
            className: "rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100",
            children: [
              Math.round(zoom * 100),
              "%"
            ]
          }
        ),
        /* @__PURE__ */ jsx5(
          "button",
          {
            type: "button",
            onClick: () => setZoom((z) => Math.min(ZOOM_MAX, Math.round((z + 0.25) * 4) / 4)),
            disabled: zoom >= ZOOM_MAX,
            "aria-label": "Zoom in",
            className: "rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30",
            children: /* @__PURE__ */ jsx5(ZoomIn, { className: "h-5 w-5", "aria-hidden": "true" })
          }
        ),
        /* @__PURE__ */ jsxs5("span", { className: "ml-1 hidden text-xs text-slate-400 sm:inline", children: [
          "Page ",
          doc.pageIndex + 1,
          "/",
          doc.pages.length
        ] }),
        topBarExtras && /* @__PURE__ */ jsxs5(Fragment2, { children: [
          /* @__PURE__ */ jsx5("span", { className: "mx-1 h-6 w-px bg-slate-200", "aria-hidden": "true" }),
          topBarExtras
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsxs5("div", { className: "flex min-h-0 flex-1", children: [
      /* @__PURE__ */ jsx5(
        PageRail,
        {
          pages: doc.pages,
          pageIndex: doc.pageIndex,
          onSelect: doc.setPageIndex,
          onAdd: () => void doc.addPage(),
          onDuplicate: (id) => void doc.duplicatePage(id),
          onDelete: (id) => void doc.removePage(id),
          renderThumb
        }
      ),
      /* @__PURE__ */ jsxs5("div", { className: "relative flex min-w-0 flex-1 flex-col", children: [
        /* @__PURE__ */ jsx5(
          CanvasStage,
          {
            page: doc.activePage,
            tool,
            style,
            palmRejection,
            zoom,
            ruled: doc.notebook.ruled,
            underlayDoc,
            shapeKind,
            ruler: activeRuler,
            onRulerChange: setRuler,
            clock,
            onCommitStroke: commitStroke,
            onEraseStart: eraseStart,
            onErase: eraseStrokes,
            onSelect: handleSelect,
            onCommitText: commitText,
            onUpdateText: updateText,
            onDeleteText: deleteText,
            onCommitShape: commitShape
          }
        ),
        stageOverlay,
        !dockHidden && /* @__PURE__ */ jsx5(
          ToolDock,
          {
            tool,
            style,
            shapeKind,
            palmRejection,
            rulerOn,
            hasSelection: Boolean(selectedStrokeId) && tool === "select",
            onToolChange: handleToolChange,
            onStyleChange: setStyle,
            onShapeKindChange: setShapeKind,
            onPalmChange: setPalmRejection,
            onRulerToggle: setRulerOn,
            onHide: () => setDockHidden(true),
            onDeleteSelection: deleteSelection
          }
        ),
        dockHidden && /* @__PURE__ */ jsx5(
          "button",
          {
            type: "button",
            onClick: () => setDockHidden(false),
            "aria-label": "Show toolbar",
            title: "Show toolbar",
            className: "absolute bottom-3 right-3 z-10 rounded-full bg-slate-900/70 p-2.5 text-white shadow-lg hover:bg-slate-900",
            children: /* @__PURE__ */ jsx5(ChevronUp, { className: "h-5 w-5", "aria-hidden": "true" })
          }
        ),
        bottomBar
      ] })
    ] }),
    doc.pages.length === 1 && doc.activePage.strokes.length === 0 && /* @__PURE__ */ jsxs5("div", { className: "pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center opacity-40", children: [
      /* @__PURE__ */ jsx5(Pen2, { className: "mx-auto h-8 w-8 text-slate-500", "aria-hidden": "true" }),
      /* @__PURE__ */ jsx5("p", { className: "mt-2 text-sm font-medium text-slate-600", children: "Write here \u2014 it autosaves as you go" })
    ] }),
    inkDebug && /* @__PURE__ */ jsx5(
      "div",
      {
        id: "ink-debug",
        className: "fixed bottom-2 left-2 z-[100] max-w-full overflow-hidden rounded bg-black/70 px-2 py-1 font-mono text-[10px] text-white"
      }
    )
  ] });
}

// src/react/useNoteDoc.ts
import { useCallback as useCallback2, useEffect as useEffect4, useMemo as useMemo3, useRef as useRef3, useState as useState5 } from "react";
var UNDO_CAP = 49;
function useNoteDoc(notebookId, enabled, store = defaultNoteStore) {
  const [notebook, setNotebook] = useState5(null);
  const [pages, setPages] = useState5([]);
  const [pageIndex, setPageIndex] = useState5(0);
  const [ready, setReady] = useState5(false);
  const [historyVersion, setHistoryVersion] = useState5(0);
  const pastRef = useRef3([]);
  const futureRef = useRef3([]);
  const storeRef = useRef3(store);
  storeRef.current = store;
  const saverRef = useRef3(createPageSaver(600, (p) => storeRef.current.putPage(p)));
  const activeIdRef = useRef3(null);
  useEffect4(() => {
    if (!enabled || !notebookId) {
      setReady(false);
      setNotebook(null);
      setPages([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      const nb = await storeRef.current.getNotebook(notebookId);
      if (cancelled) return;
      if (!nb) {
        setReady(true);
        return;
      }
      let loaded = await storeRef.current.listPages(nb.id);
      if (loaded.length === 0) {
        const first = createPage(nb.id, 0, PAPER_ASPECTS[nb.paper]);
        loaded = [first];
        await storeRef.current.putPages([first]);
        nb.pageCount = 1;
        await storeRef.current.putNotebook(nb);
      }
      if (cancelled) return;
      pastRef.current = [];
      futureRef.current = [];
      activeIdRef.current = loaded[0].id;
      setNotebook(nb);
      setPages(loaded);
      setPageIndex(0);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, notebookId]);
  const touchNotebook = useCallback2(
    (nb) => {
      const next = { ...nb, updatedAt: Date.now() };
      setNotebook(next);
      void storeRef.current.putNotebook(next);
      return next;
    },
    []
  );
  const mutatePage = useCallback2(
    (pageId, fn, opts) => {
      setPages((prev) => {
        const idx = prev.findIndex((p) => p.id === pageId);
        if (idx === -1) return prev;
        const current = prev[idx];
        if (opts?.undo !== "none") {
          pastRef.current = [...pastRef.current.slice(-UNDO_CAP + 1), clonePage(current)];
          futureRef.current = [];
        }
        const next = fn(clonePage(current));
        next.rev = current.rev + 1;
        next.updatedAt = Date.now();
        saverRef.current.schedule(next);
        const out = prev.slice();
        out[idx] = next;
        return out;
      });
      setNotebook((nb) => nb ? { ...nb, updatedAt: Date.now() } : nb);
      setHistoryVersion((v) => v + 1);
    },
    []
  );
  const undo = useCallback2(() => {
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.id === activeIdRef.current);
      if (idx === -1 || pastRef.current.length === 0) return prev;
      const past = pastRef.current;
      const snapshot = past[past.length - 1];
      const current = prev[idx];
      pastRef.current = past.slice(0, -1);
      futureRef.current = [clonePage(current), ...futureRef.current.slice(0, UNDO_CAP - 1)];
      const restored = { ...clonePage(snapshot), rev: current.rev + 1, updatedAt: Date.now() };
      saverRef.current.schedule(restored);
      const out = prev.slice();
      out[idx] = restored;
      return out;
    });
    setHistoryVersion((v) => v + 1);
  }, []);
  const redo = useCallback2(() => {
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.id === activeIdRef.current);
      if (idx === -1 || futureRef.current.length === 0) return prev;
      const [next, ...rest] = futureRef.current;
      const current = prev[idx];
      futureRef.current = rest;
      pastRef.current = [...pastRef.current.slice(-UNDO_CAP), clonePage(current)];
      const restored = { ...clonePage(next), rev: current.rev + 1, updatedAt: Date.now() };
      saverRef.current.schedule(restored);
      const out = prev.slice();
      out[idx] = restored;
      return out;
    });
    setHistoryVersion((v) => v + 1);
  }, []);
  const setPageIndexSafe = useCallback2(
    (i) => {
      void saverRef.current.flush();
      setPages((prev) => {
        if (prev[i]) activeIdRef.current = prev[i].id;
        return prev;
      });
      pastRef.current = [];
      futureRef.current = [];
      setPageIndex(i);
    },
    []
  );
  const addPage = useCallback2(async () => {
    if (!notebook) return;
    await saverRef.current.flush();
    const next = createPage(notebook.id, pages.length, PAPER_ASPECTS[notebook.paper]);
    setPages((prev) => [...prev, next]);
    activeIdRef.current = next.id;
    await storeRef.current.putPages([next]);
    const nb = { ...notebook, pageCount: pages.length + 1, updatedAt: Date.now() };
    setNotebook(nb);
    void storeRef.current.putNotebook(nb);
    pastRef.current = [];
    futureRef.current = [];
    setPageIndex(pages.length);
  }, [notebook, pages.length]);
  const duplicatePage = useCallback2(
    async (pageId) => {
      if (!notebook) return;
      const idx = pages.findIndex((p) => p.id === pageId);
      if (idx === -1) return;
      await saverRef.current.flush();
      const copy = clonePage(pages[idx]);
      copy.id = newId();
      copy.notebookId = notebook.id;
      copy.rev = 1;
      copy.updatedAt = Date.now();
      const out = pages.slice();
      out.splice(idx + 1, 0, copy);
      const renumbered = out.map((p, i) => ({ ...p, order: i }));
      setPages(renumbered);
      await storeRef.current.putPages(renumbered);
      const nb = { ...notebook, pageCount: renumbered.length, updatedAt: Date.now() };
      setNotebook(nb);
      void storeRef.current.putNotebook(nb);
    },
    [notebook, pages]
  );
  const removePage = useCallback2(
    async (pageId) => {
      if (!notebook) return;
      await saverRef.current.flush();
      const remaining = pages.filter((p) => p.id !== pageId).map((p, i) => ({ ...p, order: i }));
      await storeRef.current.deletePage(pageId);
      setPages(remaining);
      const nb = { ...notebook, pageCount: remaining.length, updatedAt: Date.now() };
      setNotebook(nb);
      void storeRef.current.putNotebook(nb);
      setPageIndex((i) => Math.max(0, Math.min(i, remaining.length - 1)));
      activeIdRef.current = remaining[Math.max(0, Math.min(pageIndex, remaining.length - 1))]?.id ?? null;
      pastRef.current = [];
      futureRef.current = [];
    },
    [notebook, pages, pageIndex]
  );
  const rename = useCallback2(
    async (name) => {
      if (!notebook) return;
      touchNotebook({ ...notebook, name: name.trim() });
    },
    [notebook, touchNotebook]
  );
  const attachAudio = useCallback2(
    async (assetId) => {
      if (!notebook || notebook.audioIds.includes(assetId)) return;
      touchNotebook({ ...notebook, audioIds: [...notebook.audioIds, assetId] });
    },
    [notebook, touchNotebook]
  );
  const flush = useCallback2(async () => {
    await saverRef.current.flush();
    if (notebook) await storeRef.current.putNotebook(notebook);
  }, [notebook]);
  useEffect4(() => {
    const onHide = () => {
      void saverRef.current.flush();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);
  const activePage = useMemo3(() => pages[pageIndex] ?? null, [pages, pageIndex]);
  const canUndo = useMemo3(() => pastRef.current.length > 0, [historyVersion]);
  const canRedo = useMemo3(() => futureRef.current.length > 0, [historyVersion]);
  return {
    ready,
    notebook,
    pages,
    pageIndex,
    activePage,
    canUndo,
    canRedo,
    setPageIndex: setPageIndexSafe,
    mutatePage,
    undo,
    redo,
    addPage,
    duplicatePage,
    removePage,
    rename,
    attachAudio,
    flush
  };
}
export {
  CanvasStage,
  NoteEditor,
  PageRail,
  RulerOverlay,
  ToolDock,
  useNoteDoc
};
//# sourceMappingURL=react.js.map