'use client';

import { useEffect, useRef, useState } from 'react';

import { Eraser, PenLine, Type } from 'lucide-react';
import { Button, TextInput } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { EDITOR_TOOLS_UI } from '@/i18n/toolUi/editor';

interface SignaturePadProps {
  onInsert: (dataUrl: string) => void;
  onClose: () => void;
}

type Mode = 'draw' | 'type';

const CAVEAT_FAMILY = 'CaveatEditor';

async function ensureCaveat(): Promise<string> {
  if (document.fonts.check(`700 30px ${CAVEAT_FAMILY}`)) return CAVEAT_FAMILY;
  const res = await fetch('/fonts/Caveat-Regular.ttf');
  const buf = await res.arrayBuffer();
  // the file is the variable font — register its full weight range so the
  // Bold toggle renders true 700 instead of synthetic bold
  const face = new FontFace(CAVEAT_FAMILY, buf, { weight: '400 700' });
  await face.load();
  document.fonts.add(face);
  return CAVEAT_FAMILY;
}

/** Draw-or-type signature modal. Returns a transparent PNG data URL. */
export function SignaturePad({ onInsert, onClose }: SignaturePadProps) {
  const { locale } = useLocale();
  const ui = EDITOR_TOOLS_UI[locale];
  const strokes = [
    { label: ui.sigFine, width: 2 },
    { label: ui.sigNormal, width: 3.5 },
    { label: ui.sigBold, width: 6 },
  ] as const;
  const [mode, setMode] = useState<Mode>('draw');
  const [name, setName] = useState('');
  const [strokeIdx, setStrokeIdx] = useState(1);
  const [bold, setBold] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const strokeRef = useRef<number>(3.5);
  strokeRef.current = strokes[strokeIdx].width;
  const previewRef = useRef<HTMLCanvasElement>(null);

  // live stroke preview — redraws whenever the thickness changes
  function drawPreview() {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const w = (canvas.width = canvas.offsetWidth * 2);
    const h = (canvas.height = 96);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = strokes[strokeIdx].width * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.08, h * 0.6);
    ctx.bezierCurveTo(w * 0.25, h * 0.1, w * 0.45, h * 0.95, w * 0.62, h * 0.45);
    ctx.bezierCurveTo(w * 0.75, h * 0.1, w * 0.85, h * 0.7, w * 0.92, h * 0.5);
    ctx.stroke();
  }

  useEffect(() => {
    if (mode === 'draw') drawPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokeIdx, mode]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function startDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    drawingRef.current = true;
    lastRef.current = pos(e);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function drawMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const p = pos(e);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = strokeRef.current;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const last = lastRef.current ?? p;
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    lastRef.current = p;
    setHasInk(true);
  }

  function endDraw() {
    drawingRef.current = false;
    lastRef.current = null;
  }

  function clearCanvas() {
    const canvas = canvasRef.current!;
    canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
  }

  async function insertTyped() {
    const text = name.trim();
    if (!text) return;
    const family = await ensureCaveat();
    const fontSize = 64;
    const weight = bold ? 700 : 400;
    const measure = document.createElement('canvas').getContext('2d')!;
    measure.font = `${weight} ${fontSize}px ${family}`;
    const width = Math.ceil(measure.measureText(text).width) + 40;
    const height = fontSize + 40;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.font = `${weight} ${fontSize}px ${family}`;
    ctx.fillStyle = '#111827';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 20, height / 2);
    onInsert(canvas.toDataURL('image/png'));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label={ui.sigDialogAria} className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'draw'}
            onClick={() => setMode('draw')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${mode === 'draw' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}
          >
            <PenLine className="h-4 w-4" aria-hidden="true" />
            {ui.sigTabDraw}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'type'}
            onClick={() => setMode('type')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${mode === 'type' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}
          >
            <Type className="h-4 w-4" aria-hidden="true" />
            {ui.sigTabType}
          </button>
        </div>

        {mode === 'draw' ? (
          <div className="mt-4">
            <div className="mb-3 flex items-center gap-2" role="radiogroup" aria-label={ui.sigThicknessAria}>
              <span className="text-xs font-medium text-slate-500">{ui.sigThicknessLabel}</span>
              {strokes.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={strokeIdx === i}
                  onClick={() => setStrokeIdx(i)}
                  onMouseEnter={() => setStrokeIdx(i)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition-colors ${
                    strokeIdx === i
                      ? 'bg-brand-600 text-white ring-brand-600'
                      : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <canvas
              ref={previewRef}
              aria-hidden="true"
              className="mb-3 h-12 w-full rounded-lg border border-slate-200 bg-slate-50"
            />
            <canvas
              ref={canvasRef}
              width={680}
              height={260}
              onPointerDown={startDraw}
              onPointerMove={drawMove}
              onPointerUp={endDraw}
              onPointerLeave={endDraw}
              className="w-full touch-none rounded-xl border-2 border-dashed border-slate-300 bg-slate-50"
              aria-label={ui.sigCanvasAria}
            />
            <div className="mt-4 flex items-center justify-between">
              <Button variant="ghost" onClick={clearCanvas} disabled={!hasInk}>
                <Eraser className="h-4 w-4" aria-hidden="true" />
                {ui.sigClearBtn}
              </Button>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={onClose}>{ui.cancelBtn}</Button>
                <Button onClick={() => hasInk && canvasRef.current && onInsert(canvasRef.current.toDataURL('image/png'))} disabled={!hasInk}>
                  {ui.sigInsertBtn}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <div className="flex items-center gap-3">
              <TextInput
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={ui.sigNamePlaceholder}
                aria-label={ui.sigNameAria}
                autoFocus
                className="flex-1"
              />
              <button
                type="button"
                role="switch"
                aria-checked={bold}
                onClick={() => setBold((v) => !v)}
                className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold ring-1 ring-inset transition-colors ${
                  bold
                    ? 'bg-brand-600 text-white ring-brand-600'
                    : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50'
                }`}
              >
                {ui.sigBoldToggle}
              </button>
            </div>
            <div
              className="mt-4 flex h-32 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-4xl text-slate-800"
              style={{ fontFamily: 'var(--font-caveat, cursive)', fontWeight: bold ? 700 : 400 }}
              aria-hidden="true"
            >
              {name.trim() || ui.previewPlaceholder}
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={onClose}>{ui.cancelBtn}</Button>
              <Button onClick={() => void insertTyped()} disabled={!name.trim()}>
                {ui.sigInsertBtn}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
