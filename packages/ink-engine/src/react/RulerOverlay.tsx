'use client';

// RulerOverlay — the physical-ruler straightedge: white body with tick marks
// and unit numbers hanging from the ticked (top) drawing edge. Drag the body
// to move, drag the knob to rotate (snaps within 3° of 45° multiples).

import { useMemo, useRef, type RefObject } from 'react';
import { rulerTicks, snapAngle, RULER_BAR_H_PX, type RulerState } from '../core/ruler';

export interface RulerOverlayProps {
  ruler: RulerState;
  cssW: number;
  cssH: number;
  /** page viewport rect in screen coords — the rotate pivot reads it */
  rectRef: RefObject<DOMRect | null>;
  /** cached css/dpr transform */
  transformRef: RefObject<{ cssW: number; cssH: number; dpr: number }>;
  onRulerChange(ruler: RulerState | null): void;
}

export function RulerOverlay({ ruler, cssW, cssH, rectRef, transformRef, onRulerChange }: RulerOverlayProps) {
  const dragRef = useRef<{ kind: 'move' | 'rotate'; startX: number; startY: number; ruler: RulerState } | null>(null);
  // thickness is ambient — carried on RulerState so overlay + snap math agree
  const barH = ruler.barHPx ?? RULER_BAR_H_PX;
  const k = barH / RULER_BAR_H_PX;
  const ticks = useMemo(() => rulerTicks(ruler.lenFrac * cssW, barH), [ruler.lenFrac, cssW, barH]);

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
        onRulerChange({
          ...d.ruler,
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
          onRulerChange({ ...d.ruler, angle: snapAngle(Math.atan2(e.clientY - cy, e.clientX - cx)) });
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
