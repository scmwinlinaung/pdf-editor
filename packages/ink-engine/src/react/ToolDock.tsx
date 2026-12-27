'use client';

// ToolDock — bottom toolbar (iPad-thumb friendly): tools, color palette,
// width presets, palm-rejection toggle. Deliberately flat — no nested
// dropdowns that fight iOS Safari stacking quirks.

import { useRef, useState } from 'react';
import { ChevronDown, Circle, Highlighter, Eraser, ImagePlus, Minus, MousePointer2, Pen, Ruler, Settings2, Square, Trash2, Type } from 'lucide-react';
import type { InkStyle, NoteTool } from '../core/types';
import type { ShapeKind } from '../core/model';

const COLORS = [
  '#1f2937', // near-black
  '#6b7280', // gray
  '#dc2626', // red (brand)
  '#ea580c', // orange
  '#eab308', // yellow
  '#16a34a', // green
  '#0d9488', // teal
  '#2563eb', // blue
  '#4f46e5', // indigo
  '#9333ea', // purple
  '#92400e', // brown
] as const;

const WIDTH_PRESETS = [0.002, 0.004, 0.008] as const;

const isPresetColor = (c: string) => (COLORS as readonly string[]).includes(c);

/** Rainbow-ringed "pick any color" circle — opens the platform color picker
 * (hidden <input type="color">). While a non-preset color is active, the
 * circle itself shows it so the choice stays visible after the picker closes. */
function CustomColorDot({
  color,
  className,
  onPick,
}: {
  color: string;
  className: string;
  onPick(color: string): void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const custom = !isPresetColor(color);
  return (
    <>
      <button
        type="button"
        title="Custom color"
        aria-label="Custom color"
        aria-pressed={custom}
        onClick={() => inputRef.current?.click()}
        className={`shrink-0 rounded-full border-2 transition-transform ${
          custom ? 'scale-110 border-slate-800' : 'border-slate-200'
        } ${className}`}
        style={{
          background: custom
            ? color
            : 'conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)',
        }}
      />
      <input
        ref={inputRef}
        type="color"
        value={color}
        aria-hidden="true"
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => onPick(e.target.value)}
      />
    </>
  );
}

const TOOLS: Array<{ tool: NoteTool; label: string; icon: typeof Pen }> = [
  { tool: 'pen', label: 'Pen', icon: Pen },
  { tool: 'highlighter', label: 'Highlighter', icon: Highlighter },
  { tool: 'eraser', label: 'Eraser', icon: Eraser },
  { tool: 'select', label: 'Select', icon: MousePointer2 },
  { tool: 'text', label: 'Text', icon: Type },
  { tool: 'shape', label: 'Shapes', icon: Square },
  { tool: 'image', label: 'Image / PDF', icon: ImagePlus },
];

const SHAPE_KINDS: Array<{ kind: ShapeKind; label: string; icon: typeof Pen }> = [
  { kind: 'line', label: 'Line', icon: Minus },
  { kind: 'rect', label: 'Rectangle', icon: Square },
  { kind: 'ellipse', label: 'Ellipse', icon: Circle },
];

export interface ToolDockProps {
  tool: NoteTool;
  style: InkStyle;
  shapeKind: ShapeKind;
  palmRejection: 'auto' | 'strict' | 'off';
  /** drawing straightedge visible */
  rulerOn: boolean;
  hasSelection: boolean;
  onToolChange(tool: NoteTool): void;
  onStyleChange(style: InkStyle): void;
  onShapeKindChange(kind: ShapeKind): void;
  onPalmChange(mode: 'auto' | 'strict' | 'off'): void;
  onRulerToggle(on: boolean): void;
  onHide(): void;
  onDeleteSelection(): void;
  /** file picked by the Image tool's chooser — host decodes + places it */
  onInsertImage(file: File): void;
  /** PDF picked by the same chooser — host appends its pages as underlay
   * pages of the open notebook. Absent → PDFs are not offered. */
  onInsertPdf?(file: File): void;
}

export function ToolDock(props: ToolDockProps) {
  const { tool, style, palmRejection, rulerOn, hasSelection } = props;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const isPenKind = tool === 'pen' || tool === 'highlighter';

  return (
    <div className="relative border-t border-slate-200 bg-white">
      {/* Image tool is an action, not a mode: the toolbar icon opens the
          chooser directly and insertion keeps the current tool. Images place
          on the page; PDFs append their pages as underlay pages (when the
          host supports it). */}
      <input
        ref={fileRef}
        type="file"
        accept={props.onInsertPdf ? 'image/*,application/pdf,.pdf' : 'image/*'}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
              if (props.onInsertPdf) props.onInsertPdf(f);
              else window.alert('PDF insertion is not available here.');
            } else {
              props.onInsertImage(f);
            }
          }
          e.target.value = ''; // allow re-picking the same file
        }}
      />
      {hasSelection && (
        <button
          type="button"
          onClick={props.onDeleteSelection}
          className="absolute -top-14 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-sm font-medium text-white shadow-lg hover:bg-rose-700"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete stroke
        </button>
      )}
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-1 overflow-x-auto px-2 py-2">
        <div className="flex items-center gap-1">
          {TOOLS.map(({ tool: t, label, icon: Icon }) => (
            <button
              key={t}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={tool === t}
              onClick={() => (t === 'image' ? fileRef.current?.click() : props.onToolChange(t))}
              className={`rounded-lg p-2.5 transition-colors ${
                tool === t ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            title="Ruler"
            aria-label="Ruler"
            aria-pressed={rulerOn}
            onClick={() => props.onRulerToggle(!rulerOn)}
            className={`rounded-lg p-2.5 transition-colors ${
              rulerOn ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Ruler className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {tool === 'shape' ? (
          <div className="flex items-center gap-1" aria-label="Shape type">
            {SHAPE_KINDS.map(({ kind, label, icon: Icon }) => (
              <button
                key={kind}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={props.shapeKind === kind}
                onClick={() => props.onShapeKindChange(kind)}
                className={`rounded-lg p-2 transition-colors ${
                  props.shapeKind === kind ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            ))}
            <div className="flex items-center gap-1.5 pl-2" aria-label="Shape color">
              {COLORS.slice(0, 6).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  aria-pressed={style.color === c}
                  onClick={() => props.onStyleChange({ ...style, color: c })}
                  className={`h-6 w-6 shrink-0 rounded-full border-2 ${
                    style.color === c ? 'scale-110 border-slate-800' : 'border-slate-200'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <CustomColorDot
                color={style.color}
                className="h-6 w-6"
                onPick={(c) => props.onStyleChange({ ...style, color: c })}
              />
            </div>
          </div>
        ) : isPenKind ? (
          <>
            <div className="flex items-center gap-1.5" aria-label="Stroke color">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  title={c}
                  aria-label={`Color ${c}`}
                  aria-pressed={style.color === c}
                  onClick={() => props.onStyleChange({ ...style, color: c })}
                  className={`h-7 w-7 shrink-0 rounded-full border-2 transition-transform ${
                    style.color === c ? 'scale-110 border-slate-800' : 'border-slate-200 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <CustomColorDot
                color={style.color}
                className="h-7 w-7"
                onPick={(c) => props.onStyleChange({ ...style, color: c })}
              />
            </div>
            <div className="flex items-center gap-1" aria-label="Stroke width">
              {WIDTH_PRESETS.map((w) => (
                <button
                  key={w}
                  type="button"
                  title={`Width ${w}`}
                  aria-label={`Width ${w}`}
                  aria-pressed={Math.abs(style.widthFrac - w) < 1e-6}
                  onClick={() => props.onStyleChange({ ...style, widthFrac: w })}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                    Math.abs(style.widthFrac - w) < 1e-6 ? 'bg-slate-900/10' : 'hover:bg-slate-100'
                  }`}
                >
                  <span
                    className="block rounded-full"
                    style={{
                      width: 4 + w * 800,
                      height: 4 + w * 800,
                      backgroundColor: style.color,
                    }}
                  />
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="flex-1 text-center text-xs text-slate-400">
            {tool === 'eraser'
              ? 'Eraser removes ink — and whole images it touches'
              : tool === 'text'
                ? 'Tap the page to place text'
                : 'Tap a stroke or image to select'}
          </div>
        )}

        <button
          type="button"
          title="Hide toolbar"
          aria-label="Hide toolbar"
          onClick={props.onHide}
          className="rounded-lg p-2.5 text-slate-600 hover:bg-slate-100"
        >
          <ChevronDown className="h-5 w-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          title="Settings"
          aria-label="Settings"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen((v) => !v)}
          className="rounded-lg p-2.5 text-slate-600 hover:bg-slate-100"
        >
          <Settings2 className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {settingsOpen && (
        <div className="absolute bottom-full right-2 mb-2 w-64 rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-xl">
          <p className="font-medium text-slate-700">Palm rejection</p>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1" role="radiogroup" aria-label="Palm rejection mode">
            {([
              { mode: 'off', label: 'Off' },
              { mode: 'auto', label: 'Auto' },
              { mode: 'strict', label: 'Pencil only' },
            ] as const).map(({ mode, label }) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={palmRejection === mode}
                onClick={() => props.onPalmChange(mode)}
                className={`rounded-md px-1 py-1.5 text-xs font-medium transition-colors ${
                  palmRejection === mode ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {palmRejection === 'off'
              ? 'Everything draws.'
              : palmRejection === 'strict'
                ? 'Once the pencil has been used, touch never draws — and while writing, any second contact is a palm.'
                : 'Rejects palm-sized contacts (works without a pencil — finger or any stylus); after the pencil rests, finger draws again.'}
          </p>
        </div>
      )}
    </div>
  );
}
