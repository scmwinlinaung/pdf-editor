'use client';

// RulerOverlay — the physical-ruler straightedge: white body with tick marks
// and unit numbers hanging from the ticked (top) drawing edge. Drag the body
// to move, drag the knob to rotate (snaps within 3° of 45° multiples), drag
// an end handle to resize the length, drag the top grip to resize thickness.
// Length/thickness stay inside screen-derived clamps (see core/ruler).

import { useMemo, useRef, type RefObject } from 'react';
import {
  resizeBarHPx,
  resizeLenFrac,
  rulerTicks,
  snapAngle,
  RULER_BAR_H_PX,
  type RulerState,
} from '../core/ruler';

export interface RulerOverlayProps {
  ruler: RulerState;
  cssW: number;
  cssH: number;
  /** page viewport rect in screen coords — resize/rotate pivots read it */
  rectRef: RefObject<DOMRect | null>;
  /** cached css/dpr transform */
  transformRef: RefObject<{ cssW: number; cssH: number; dpr: number }>;
  /** viewport size for the thickness clamp (SSR-safe fallbacks) */
  viewportRef?: RefObject<{ w: number; h: number }>;
  onRulerChange(ruler: RulerState | null): void;
}

type DragKind = 'move' | 'rotate' | 'len' | 'thick';

export function RulerOverlay({ ruler, cssW, cssH, rectRef, transformRef, viewportRef, onRulerChange }: RulerOverlayProps) {
  const dragRef = useRef<{ kind: DragKind; startX: number; startY: number; ruler: RulerState } | null>(null);
  // thickness is ambient until the user drags the top grip — the explicit
  // barHPx then rides the state (NoteEditor re-clamps it to the screen range)
  const barH = ruler.barHPx ?? RULER_BAR_H_PX;
  const k = barH / RULER_BAR_H_PX;
  const ticks = useMemo(() => rulerTicks(ruler.lenFrac * cssW, barH), [ruler.lenFrac, cssW, barH]);

  /** pointer position as page fractions (rect = the page viewport rect) */
  const pointerFrac = (e: { clientX: number; clientY: number }) => {
    const rect = rectRef.current;
    const t = transformRef.current;
    if (!rect || !t) return null;
    return { xF: (e.clientX - rect.left) / t.cssW, yF: (e.clientY - rect.top) / t.cssH };
  };

  return (
    <div
      aria-label="Ruler"
      style={{
        position: 'absolute',
        left: `${ruler.xF * 100}%`,
        top: `${ruler.yF * 100}%`,
        width: `${ruler.lenFrac * 100}%`,
        height: barH,
        transform: `translate(-50%, -50%) rotate(${ruler.angle}rad)`,
        background: 'rgba(255,255,255,0.94)',
        border: '1px solid #cbd5e1',
        borderRadius: 8,
        boxShadow: '0 1px 3px rgba(15,23,42,0.18), 0 4px 14px rgba(15,23,42,0.12)',
        touchAction: 'none',
        cursor: 'grab',
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        dragRef.current = { kind: 'move', startX: e.clientX, startY: e.clientY, ruler };
      }}
      onPointerMove={(e) => {
        const d = dragRef.current;
        if (!d || d.kind !== 'move') return;
        const t = transformRef.current;
        if (!t) return;
        // drop barHPx — thickness stays ambient unless the user grips it
        const { barHPx: _ambient, ...rest } = d.ruler;
        onRulerChange({
          ...rest,
          xF: Math.min(1, Math.max(0, d.ruler.xF + (e.clientX - d.startX) / t.cssW)),
          yF: Math.min(1, Math.max(0, d.ruler.yF + (e.clientY - d.startY) / t.cssH)),
        });
      }}
      onPointerUp={() => {
        dragRef.current = null;
      }}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
    >
      {/* steel drawing edge along the ticked top */}
      <div className="absolute inset-x-1 top-0 h-[2px] rounded bg-slate-500/70" />
      {/* tick marks + unit numbers hanging from the top edge */}
      {cssW > 0 && (
        <svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${Math.max(ruler.lenFrac * cssW, 1)} ${barH}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {ticks.map((t, i) => (
            <line
              key={`tick-${i}`}
              x1={t.x}
              y1={0}
              x2={t.x}
              y2={t.len}
              stroke="#0f172a"
              strokeWidth={t.label ? 1.2 : 1}
              shapeRendering="crispEdges"
            />
          ))}
          {ticks.map(
            (t, i) =>
              t.label && (
                <text
                  key={`tick-label-${i}`}
                  x={t.x + 3}
                  y={Math.round(24 * k)}
                  fontSize={9.5 * k}
                  fill="#334155"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {t.label}
                </text>
              ),
          )}
        </svg>
      )}
      {/* thickness grip — top-center tab, drag perpendicular to the bar */}
      <div
        aria-label="Resize ruler thickness"
        style={{
          position: 'absolute',
          left: '50%',
          top: -9,
          transform: 'translateX(-50%)',
          width: 34,
          height: 16,
          borderRadius: 4,
          border: '1px solid #cbd5e1',
          background: '#f8fafc',
          boxShadow: '0 1px 2px rgba(15,23,42,0.2)',
          touchAction: 'none',
          cursor: 'ns-resize',
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          dragRef.current = { kind: 'thick', startX: e.clientX, startY: e.clientY, ruler };
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          const p = d && d.kind === 'thick' ? pointerFrac(e) : null;
          const vp = viewportRef?.current;
          if (!d || !p || !vp) return;
          onRulerChange({
            ...d.ruler,
            barHPx: resizeBarHPx(d.ruler, p, transformRef.current?.cssW ?? cssW, transformRef.current?.cssH ?? cssH, vp.w, vp.h),
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
      >
        {/* grip lines */}
        <div className="pointer-events-none absolute inset-x-1.5 top-1/2 -translate-y-1/2 space-y-[2px]">
          <div className="h-[1.5px] rounded bg-slate-400" />
          <div className="h-[1.5px] rounded bg-slate-400" />
        </div>
      </div>
      {/* length handles — both ends, drag outward/inward (center stays fixed) */}
      {(['left', 'right'] as const).map((side) => (
        <div
          key={side}
          aria-label={`Resize ruler length ${side}`}
          style={{
            position: 'absolute',
            [side]: -11,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 20,
            height: 20,
            borderRadius: '50%',
            border: '2px solid white',
            background: '#475569',
            boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
            touchAction: 'none',
            cursor: 'ew-resize',
          }}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            dragRef.current = { kind: 'len', startX: e.clientX, startY: e.clientY, ruler };
          }}
          onPointerMove={(e) => {
            const d = dragRef.current;
            const p = d && d.kind === 'len' ? pointerFrac(e) : null;
            if (!d || !p) return;
            // strip barHPx — a length drag must not freeze ambient thickness
            const { barHPx: _ambient, ...rest } = d.ruler;
            onRulerChange({ ...rest, lenFrac: resizeLenFrac(d.ruler, p, transformRef.current?.cssW ?? cssW, transformRef.current?.cssH ?? cssH) });
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
        />
      ))}
      {/* rotate knob */}
      <div
        aria-label="Rotate ruler"
        style={{
          position: 'absolute',
          right: -10,
          top: -10,
          width: 24,
          height: 24,
          borderRadius: '50%',
          border: '2px solid white',
          background: 'rgb(37,99,235)',
          boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
          touchAction: 'none',
          cursor: 'grab',
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          dragRef.current = { kind: 'rotate', startX: 0, startY: 0, ruler };
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          const rect = rectRef.current;
          if (!d || d.kind !== 'rotate' || !rect) return;
          const t = transformRef.current;
          const cx = rect.left + d.ruler.xF * t.cssW;
          const cy = rect.top + d.ruler.yF * t.cssH;
          // drop barHPx — a rotate drag must not freeze ambient thickness
          const { barHPx: _ambient, ...rest } = d.ruler;
          onRulerChange({ ...rest, angle: snapAngle(Math.atan2(e.clientY - cy, e.clientX - cx)) });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
      />
    </div>
  );
}
