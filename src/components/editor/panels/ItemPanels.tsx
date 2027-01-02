'use client';

import { useMemo } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Crop,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  Italic,
  Pencil,
  RotateCcw,
  RotateCw,
  Trash2,
  X as XIcon,
} from 'lucide-react';
import type { EditorItem } from '@/lib/tools/annotate';
import type { ImageSpan } from '@/lib/tools/imageSpans';
import { canUseOriginalFont, fontFamilyFromName } from '@/lib/pdf/fonts';
import type { EditorTool } from '../toolbar/EditorToolbar';
import { loadSavedStamps } from '../StampPad';
import { Button, Range, TextInput } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { EDITOR_TOOLS_UI } from '@/i18n/toolUi/editor';

const TEXT_COLORS = ['#111827', '#dc2626', '#1d4ed8', '#059669'];
/** Weight presets — `black` (900) burns Noto Sans Black; the standard-14
 * have no heavier face than bold. */
const TEXT_WEIGHTS = [
  { bold: false, black: false, css: 400 },
  { bold: true, black: false, css: 700 },
  { bold: true, black: true, css: 900 },
];
const COVER_COLORS = ['#ffffff', '#fff7ed', '#fef9c3'];
const RECT_COLORS = ['#ffffff', '#fef9c3', '#fecaca'];
const INK_COLORS = ['#111827', '#dc2626', '#1d4ed8', '#059669'];
const STAMP_COLORS = ['#dc2626', '#b91c1c', '#1d4ed8', '#059669', '#111827', '#475569'];
const STAMP_ANGLES = [-45, -15, 0, 15, 45];

interface ItemPanelsProps {
  tool: EditorTool;
  /** 'inline' renders in the toolbar flow (phones); 'floating' (default) is
   * the bottom-right desktop inspector */
  variant?: 'floating' | 'inline';
  items: EditorItem[];
  selected: EditorItem | null;
  editingId: string | null;
  setSelectedId: (id: string | null) => void;
  setEditingId: (id: string) => void;
  onCloseEditing?: () => void;
  onPanelPointerDown?: () => void;
  updateItem: (id: string, patch: Partial<EditorItem>) => void;
  removeItem: (id: string) => void;
  reorderSelected: (dir: 'front' | 'back') => void;
  croppingId: string | null;
  transformBusy: boolean;
  transformSelectedImage: (kind: 'rotate-l' | 'rotate-r' | 'flip-h' | 'flip-v') => void;
  startCrop: () => void;
  spanError: boolean;
  imageSpans: ImageSpan[] | null;
  selectedSpanIdx: number | null;
  setSelectedSpanIdx: (idx: number | null) => void;
  editExistingImage: (span: ImageSpan) => void;
  replaceSpan: (span: ImageSpan, imageFile: File) => void;
  coverSpan: (span: ImageSpan) => void;
}

/** Options panels for the selected item (text / white-out / image / ink)
 * and the Edit Images mode panel. Each panel has a ✕ close. */
export function ItemPanels({
  tool,
  variant = 'floating',
  items,
  selected,
  editingId,
  setSelectedId,
  setEditingId,
  onCloseEditing,
  onPanelPointerDown,
  updateItem,
  removeItem,
  reorderSelected,
  croppingId,
  transformBusy,
  transformSelectedImage,
  startCrop,
  spanError,
  imageSpans,
  selectedSpanIdx,
  setSelectedSpanIdx,
  editExistingImage,
  replaceSpan,
  coverSpan,
}: ItemPanelsProps) {
  const { locale, fmt } = useLocale();
  const ui = EDITOR_TOOLS_UI[locale];
  const textWeights = [
    { label: ui.weightRegular, bold: false, black: false, css: 400 },
    { label: ui.weightBold, bold: true, black: false, css: 700 },
    { label: ui.weightBlack, bold: true, black: true, css: 900 },
  ];
  const stampBorders = [
    { value: 'none' as const, label: ui.borderNone },
    { value: 'single' as const, label: ui.borderSingle },
    { value: 'double' as const, label: ui.borderDouble },
  ];
  const selectedWeightIdx =
    selected?.type === 'text' ? (selected.black ? 2 : selected.bold ? 1 : 0) : 0;
  // saved stamps persist in localStorage — refreshed when the selection changes
  const savedStamps = useMemo(
    () => (selected?.type === 'stamp' ? loadSavedStamps() : []),
    [selected?.type, selected?.id],
  );
  // every panel is gated on a selection except the editimages span listing
  const hasPanel = selected !== null || (tool === 'editimages' && !croppingId);
  if (!hasPanel) return null;
  // Floating inspector docked bottom-right (parent is the relative editor
  // root): full-width flow panels sprawled across desktop viewports, went
  // murky gray over the dark stage (bg-brand-50/50 needs a light backdrop),
  // and squeezed the page so the item being edited scrolled out of view.
  // z-60: the consent banner (z-50) must not block panel controls.
  // Phones (`inline` variant) render IN the toolbar flow instead — a bottom
  // card covered the item just placed (signatures sat dead center).
  const origActive =
    selected?.type === 'text' ? canUseOriginalFont(selected) : false;
  const origLabel =
    selected?.type === 'text' && selected.origFontName
      ? fontFamilyFromName(selected.origFontName)
      : null;
  const activeFamily = selected?.type === 'text' ? (selected.fontFamily ?? 'sans-serif') : 'sans-serif';
  const isCustomColor =
    selected?.type === 'text' &&
    !TEXT_COLORS.some((c) => c.toLowerCase() === selected.color.toLowerCase());

  const panel = (
    <div
      data-text-options-panel="true"
      onPointerDown={() => onPanelPointerDown?.()}
      className="pointer-events-auto max-h-[68vh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl bg-white shadow-2xl"
    >
        {/* Selected text item editor — stays open during inline editing so the
            user can adjust font family, size, weight, italic, and color live */}
      {selected?.type === 'text' && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-700">{ui.textOptionsTitle}</p>
            <div className="flex gap-1.5">
              {editingId === selected.id && onCloseEditing ? (
                <Button size="md" variant="secondary" onClick={onCloseEditing}>
                  {ui.finishEditingBtn}
                </Button>
              ) : (
                <Button size="md" variant="ghost" onClick={() => setEditingId(selected.id)}>
                  {ui.editInlineBtn}
                </Button>
              )}
              <Button size="md" variant="ghost" onClick={() => removeItem(selected.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {ui.removeBtn}
              </Button>
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label={ui.closePanelAria} title={ui.closePanelAria}>
                <XIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">{ui.fontLabel}</p>
                {origActive && origLabel && (
                  <span className="truncate text-[11px] font-medium text-brand-700" title={`${ui.preservingOrigPrefix} ${origLabel}`}>
                    {ui.origPrefix} {origLabel}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {selected.origFontName && (
                  <button
                    type="button"
                    aria-pressed={origActive}
                    onClick={() =>
                      updateItem(selected.id, {
                        fontFamily: selected.origFontFamily,
                        bold: selected.origBold,
                        italic: selected.origItalic,
                        black: selected.origBlack,
                      })
                    }
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition-colors ${
                      origActive
                        ? 'bg-brand-600 text-white ring-brand-600'
                        : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {ui.fontOriginal}
                  </button>
                )}
                {(
                  [
                    { id: 'sans-serif', label: ui.fontSans, sample: 'font-sans' },
                    { id: 'serif', label: ui.fontSerif, sample: 'font-serif' },
                    { id: 'monospace', label: ui.fontMono, sample: 'font-mono' },
                  ] as const
                ).map((f) => {
                  const active = !origActive && activeFamily === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateItem(selected.id, { fontFamily: f.id })}
                      className={`${f.sample} rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition-colors ${
                        active
                          ? 'bg-brand-600 text-white ring-brand-600'
                          : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{fmt(ui.sizeOfWidthLabel, { pct: Math.round(selected.fontSizeFrac * 1000) / 10 })}</p>
              <Range
                min={0.008}
                max={0.12}
                step={0.001}
                value={selected.fontSizeFrac}
                onChange={(e) => updateItem(selected.id, { fontSizeFrac: Number(e.target.value) })}
                aria-label={ui.textSizeAria}
              />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{ui.colorLabel}</p>
              <div className="mt-1.5 flex items-center gap-2">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`${ui.textColorAriaPrefix} ${c}`}
                    aria-pressed={selected.color.toLowerCase() === c.toLowerCase()}
                    onClick={() => updateItem(selected.id, { color: c })}
                    className={`h-7 w-7 rounded-full ring-2 ring-offset-2 transition-all ${
                      selected.color.toLowerCase() === c.toLowerCase() ? 'ring-brand-600' : 'ring-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <label
                  title={ui.customTextColor}
                  aria-label={ui.customTextColor}
                  className={`relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-full ring-2 ring-offset-2 transition-all ${
                    isCustomColor ? 'ring-brand-600' : 'ring-slate-300'
                  }`}
                  style={{
                    background: isCustomColor
                      ? selected.color
                      : 'conic-gradient(#ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
                  }}
                >
                  <input
                    type="color"
                    aria-label={ui.customTextColor}
                    value={selected.color}
                    onChange={(e) => updateItem(selected.id, { color: e.target.value })}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </div>
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">
                  {ui.weightLabel} ({textWeights[selectedWeightIdx].label})
                </p>
                <button
                  type="button"
                  aria-pressed={!!selected.italic}
                  onClick={() => updateItem(selected.id, { italic: !selected.italic })}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition-colors ${
                    selected.italic
                      ? 'bg-brand-600 text-white ring-brand-600'
                      : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Italic className="h-3.5 w-3.5" aria-hidden="true" />
                  {ui.italicBtn}
                </button>
              </div>
              <Range
                min={1}
                max={textWeights.length}
                step={1}
                value={selectedWeightIdx + 1}
                onChange={(e) => {
                  const w = textWeights[Number(e.target.value) - 1];
                  updateItem(selected.id, { bold: w.bold, black: w.black });
                }}
                aria-label={ui.textWeightAria}
                className="mt-1.5"
              />
              <div className="flex justify-between text-[10px] font-medium text-slate-400">
                {textWeights.map((w, idx) => (
                  <span key={idx} style={{ fontWeight: w.css }}>{w.label}</span>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xs font-medium text-slate-500">{ui.coverBehindLabel}</p>
            <div className="mt-1.5 flex gap-2">
              <button
                type="button"
                aria-pressed={!selected.backgroundColor}
                onClick={() => updateItem(selected.id, { backgroundColor: undefined })}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${!selected.backgroundColor ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-600 ring-slate-300'}`}
              >
                {ui.borderNone}
              </button>
              {COVER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`${ui.coverColorAriaPrefix} ${c}`}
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
            <p className="text-sm font-bold text-slate-700">{ui.whiteoutTitle}</p>
            <div className="flex gap-2">
              <Button
                size="md"
                variant="ghost"
                onClick={() =>
                  reorderSelected(items.indexOf(selected) === items.length - 1 ? 'back' : 'front')
                }
                title={ui.stackTitle}
              >
                {items.indexOf(selected) === items.length - 1 ? <ArrowUpToLine className="h-4 w-4" aria-hidden="true" /> : <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />}
                {ui.stackBtn}
              </Button>
              <Button size="md" variant="ghost" onClick={() => removeItem(selected.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {ui.removeBtn}
              </Button>
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label={ui.closePanelAria} title={ui.closePanelAria}>
                <XIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <p className="text-xs font-medium text-slate-500">{ui.fillLabel}</p>
          <div className="mt-1.5 flex gap-2">
            {RECT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`${ui.boxColorAriaPrefix} ${c}`}
                aria-pressed={selected.color === c}
                onClick={() => updateItem(selected.id, { color: c })}
                className={`h-7 w-7 rounded-full border border-slate-300 ring-2 ring-offset-2 transition-all ${selected.color === c ? 'ring-brand-600' : 'ring-transparent'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-400">{ui.whiteoutHint}</p>
        </div>
      )}

      {/* Selected image options */}
      {selected?.type === 'image' && croppingId !== selected.id && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-slate-700">{ui.imageOptionsTitle}</p>
            <div className="flex gap-2">
              <Button
                size="md"
                variant="ghost"
                onClick={() =>
                  reorderSelected(items.indexOf(selected) === items.length - 1 ? 'back' : 'front')
                }
                title={ui.stackTitle}
              >
                {items.indexOf(selected) === items.length - 1 ? (
                  <ArrowUpToLine className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                )}
                {ui.stackBtn}
              </Button>
              <Button size="md" variant="ghost" onClick={() => removeItem(selected.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {ui.removeBtn}
              </Button>
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label={ui.closePanelAria} title={ui.closePanelAria}>
                <XIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <p className="text-xs font-medium text-slate-500">{ui.transformLabel}</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <Button size="md" variant="secondary" disabled={transformBusy} onClick={() => transformSelectedImage('rotate-l')}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {ui.rotateLeftBtn}
            </Button>
            <Button size="md" variant="secondary" disabled={transformBusy} onClick={() => transformSelectedImage('rotate-r')}>
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              {ui.rotateRightBtn}
            </Button>
            <Button size="md" variant="secondary" disabled={transformBusy} onClick={() => transformSelectedImage('flip-h')}>
              <FlipHorizontal className="h-4 w-4" aria-hidden="true" />
              {ui.flipBtn}
            </Button>
            <Button size="md" variant="secondary" disabled={transformBusy} onClick={() => transformSelectedImage('flip-v')}>
              <FlipVertical className="h-4 w-4" aria-hidden="true" />
              {ui.flipVerticalBtn}
            </Button>
            <Button size="md" variant="secondary" disabled={transformBusy} onClick={startCrop}>
              <Crop className="h-4 w-4" aria-hidden="true" />
              {ui.cropBtn}
            </Button>
          </div>
          <p className="mt-2 text-xs text-slate-400">{ui.imageHint}</p>
        </div>
      )}

      {/* Selected ink (pencil drawing / cross mark) */}
      {selected?.type === 'ink' && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-slate-700">{ui.drawingTitle}</p>
            <div className="flex gap-2">
              <Button size="md" variant="ghost" onClick={() => removeItem(selected.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {ui.removeBtn}
              </Button>
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label={ui.closePanelAria} title={ui.closePanelAria}>
                <XIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">{ui.colorLabel}</p>
              <div className="mt-1.5 flex gap-2">
                {INK_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`${ui.drawingColorAriaPrefix} ${c}`}
                    aria-pressed={selected.color === c}
                    onClick={() => updateItem(selected.id, { color: c })}
                    className={`h-7 w-7 rounded-full ring-2 ring-offset-2 transition-all ${selected.color === c ? 'ring-brand-600' : 'ring-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{ui.strokeWidthLabel}</p>
              <Range
                min={0.002}
                max={0.02}
                step={0.002}
                value={selected.widthFrac}
                onChange={(e) => updateItem(selected.id, { widthFrac: Number(e.target.value) })}
                className="mt-2"
                aria-label={ui.strokeWidthAria}
              />
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-400">{ui.drawingHint}</p>
        </div>
      )}

      {/* Selected stamp options */}
      {selected?.type === 'stamp' && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-slate-700">{ui.stampOptionsTitle}</p>
            <div className="flex gap-2">
              <Button size="md" variant="ghost" onClick={() => removeItem(selected.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {ui.removeBtn}
              </Button>
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label={ui.closePanelAria} title={ui.closePanelAria}>
                <XIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">{ui.stampTextLabel}</p>
              <TextInput
                value={selected.text}
                onChange={(e) => updateItem(selected.id, { text: e.target.value.toUpperCase().slice(0, 24) })}
                aria-label={ui.stampTextAria}
                maxLength={24}
                className="mt-1 uppercase"
              />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{fmt(ui.sizeOfWidthLabel, { pct: Math.round(selected.fontSizeFrac * 1000) / 10 })}</p>
              <Range
                min={0.02}
                max={0.15}
                step={0.005}
                value={selected.fontSizeFrac}
                onChange={(e) => updateItem(selected.id, { fontSizeFrac: Number(e.target.value) })}
                aria-label={ui.stampSizeAria}
              />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{ui.colorLabel}</p>
              <div className="mt-1.5 flex gap-2">
                {STAMP_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`${ui.stampColorAriaPrefix} ${c}`}
                    aria-pressed={selected.color === c}
                    onClick={() => updateItem(selected.id, { color: c })}
                    className={`h-7 w-7 rounded-full ring-2 ring-offset-2 transition-all ${selected.color === c ? 'ring-brand-600' : 'ring-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{ui.stampWidthLabel}</p>
              <Range
                min={0.2}
                max={0.85}
                step={0.01}
                value={selected.wFrac}
                onChange={(e) => updateItem(selected.id, { wFrac: Number(e.target.value) })}
                aria-label={ui.stampWidthAria}
                className="mt-2"
              />
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-slate-500">{fmt(ui.stampRotationLabel, { deg: selected.rotDeg })}</p>
              <Range
                min={-45}
                max={45}
                step={5}
                value={selected.rotDeg}
                onChange={(e) => updateItem(selected.id, { rotDeg: Number(e.target.value) })}
                aria-label={ui.stampRotationAria}
              />
              <div className="mt-1 flex gap-1.5">
                {STAMP_ANGLES.map((a) => (
                  <button
                    key={a}
                    type="button"
                    aria-label={`${ui.rotateDegAriaPrefix} ${a} ${ui.rotateDegAriaSuffix}`}
                    aria-pressed={selected.rotDeg === a}
                    onClick={() => updateItem(selected.id, { rotDeg: a })}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset transition-colors ${
                      selected.rotDeg === a ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-500 ring-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {a}°
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-slate-500">{fmt(ui.stampOpacityLabel, { pct: Math.round(selected.opacity * 100) })}</p>
              <Range
                min={0.3}
                max={1}
                step={0.05}
                value={selected.opacity}
                onChange={(e) => updateItem(selected.id, { opacity: Number(e.target.value) })}
                aria-label={ui.stampOpacityAria}
              />
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-slate-500">{ui.stampBorderLabel}</p>
              <div className="mt-1.5 flex gap-2">
                {stampBorders.map((b) => (
                  <button
                    key={b.value}
                    type="button"
                    aria-pressed={selected.border === b.value}
                    onClick={() => updateItem(selected.id, { border: b.value })}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition-colors ${
                      selected.border === b.value ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
            {savedStamps.length > 0 && (
              <div className="sm:col-span-2">
                <p className="text-xs font-medium text-slate-500">{ui.savedStampsLabel}</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {savedStamps.map((s) => (
                    <button
                      key={s.text}
                      type="button"
                      aria-label={`${ui.useSavedStampAriaPrefix} ${s.text}`}
                      onClick={() => updateItem(selected.id, { ...s })}
                      className="rounded-lg px-2 py-1 text-xs font-bold ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
                      style={{ color: s.color, transform: `rotate(${s.rotDeg}deg)` }}
                    >
                      {s.text}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-400">{ui.stampHint}</p>
        </div>
      )}

      {/* Existing-image panel (Edit Images mode) */}
      {tool === 'editimages' && !croppingId && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          {spanError ? (
            <p className="text-sm text-slate-500">
              {ui.spanDetectError}
            </p>
          ) : selectedSpanIdx !== null && imageSpans?.[selectedSpanIdx] ? (
            (() => {
              const span = imageSpans[selectedSpanIdx];
              return (
                <>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-700">{ui.existingImageTitle}</p>
                    <Button size="md" variant="ghost" onClick={() => setSelectedSpanIdx(null)} aria-label={ui.closePanelAria} title={ui.closePanelAria}>
                      <XIcon className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {span.previewUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={span.previewUrl}
                        alt={ui.existingImageAlt}
                        className="max-h-16 max-w-32 rounded border border-slate-200"
                      />
                    )}
                    <Button
                      size="md"
                      disabled={!span.previewUrl}
                      title={span.previewUrl ? ui.existingImageEditTitle : ui.existingImageCantEditTitle}
                      onClick={() => editExistingImage(span)}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                      {ui.editBtn}
                    </Button>
                    <label
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
                      title={ui.replaceTitle}
                    >
                      {ui.replaceBtn}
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
                      {ui.coverBtn}
                    </Button>
                  </div>
                  <p className="mt-2 text-xs text-slate-400">
                    {ui.existingImageNote}
                  </p>
                </>
              );
            })()
          ) : (
            <p className="text-sm text-slate-500">
              {fmt(ui.hoverImageHint, { count: imageSpans?.length ?? 0 })}
            </p>
          )}
        </div>
      )}
    </div>
  );
  if (variant === 'inline') {
    // in the toolbar flow: pushes content down instead of covering the page;
    // the inner card's max-w-sm/max-h are relaxed so it fills the width
    return (
      <div className="md:hidden px-3 pb-3">
        <div className="max-h-[46vh] w-full overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white shadow-lg [&>*]:max-h-none [&>*]:max-w-none">
          {panel}
        </div>
      </div>
    );
  }
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[60] hidden justify-end p-4 md:flex">{panel}</div>
  );
}
