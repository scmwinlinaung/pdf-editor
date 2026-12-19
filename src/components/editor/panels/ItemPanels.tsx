'use client';

import {
  ArrowDownToLine,
  ArrowUpToLine,
  Crop,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  Pencil,
  RotateCcw,
  RotateCw,
  Trash2,
  X as XIcon,
} from 'lucide-react';
import type { EditorItem } from '@/lib/tools/annotate';
import type { ImageSpan } from '@/lib/tools/imageSpans';
import type { EditorTool } from '../toolbar/EditorToolbar';
import { Button, Range } from '@/components/ui';

const TEXT_COLORS = ['#111827', '#dc2626', '#1d4ed8', '#059669'];
/** Weight presets — `black` (900) burns Noto Sans Black; the standard-14
 * have no heavier face than bold. */
const TEXT_WEIGHTS = [
  { label: 'Regular', bold: false, black: false, css: 400 },
  { label: 'Bold', bold: true, black: false, css: 700 },
  { label: 'Black', bold: true, black: true, css: 900 },
];
const COVER_COLORS = ['#ffffff', '#fff7ed', '#fef9c3'];
const RECT_COLORS = ['#ffffff', '#fef9c3', '#fecaca'];
const INK_COLORS = ['#111827', '#dc2626', '#1d4ed8', '#059669'];

interface ItemPanelsProps {
  tool: EditorTool;
  items: EditorItem[];
  selected: EditorItem | null;
  editingId: string | null;
  setSelectedId: (id: string | null) => void;
  setEditingId: (id: string) => void;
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
  items,
  selected,
  editingId,
  setSelectedId,
  setEditingId,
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
  const selectedWeightIdx =
    selected?.type === 'text' ? (selected.black ? 2 : selected.bold ? 1 : 0) : 0;
  return (
    <>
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
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label="Close panel" title="Close panel">
                <XIcon className="h-4 w-4" aria-hidden="true" />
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
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-slate-500">
                Weight ({TEXT_WEIGHTS[selectedWeightIdx].label})
              </p>
              <Range
                min={1}
                max={TEXT_WEIGHTS.length}
                step={1}
                value={selectedWeightIdx + 1}
                onChange={(e) => {
                  const w = TEXT_WEIGHTS[Number(e.target.value) - 1];
                  updateItem(selected.id, { bold: w.bold, black: w.black });
                }}
                aria-label="Text weight"
                className="mt-1.5"
              />
              <div className="flex justify-between text-[10px] font-medium text-slate-400">
                {TEXT_WEIGHTS.map((w) => (
                  <span key={w.label} style={{ fontWeight: w.css }}>{w.label}</span>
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
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label="Close panel" title="Close panel">
                <XIcon className="h-4 w-4" aria-hidden="true" />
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
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label="Close panel" title="Close panel">
                <XIcon className="h-4 w-4" aria-hidden="true" />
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
          <p className="mt-2 text-xs text-slate-400">Drag to move · corner handle keeps the shape · side handles stretch width/height.</p>
        </div>
      )}

      {/* Selected ink (pencil drawing / cross mark) */}
      {selected?.type === 'ink' && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-slate-700">Drawing</p>
            <div className="flex gap-2">
              <Button size="md" variant="ghost" onClick={() => removeItem(selected.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Remove
              </Button>
              <Button size="md" variant="ghost" onClick={() => setSelectedId(null)} aria-label="Close panel" title="Close panel">
                <XIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Color</p>
              <div className="mt-1.5 flex gap-2">
                {INK_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Drawing color ${c}`}
                    aria-pressed={selected.color === c}
                    onClick={() => updateItem(selected.id, { color: c })}
                    className={`h-7 w-7 rounded-full ring-2 ring-offset-2 transition-all ${selected.color === c ? 'ring-brand-600' : 'ring-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Stroke width</p>
              <Range
                min={0.002}
                max={0.02}
                step={0.002}
                value={selected.widthFrac}
                onChange={(e) => updateItem(selected.id, { widthFrac: Number(e.target.value) })}
                className="mt-2"
                aria-label="Stroke width"
              />
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-400">Drag to move the whole drawing.</p>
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
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-700">Existing image</p>
                    <Button size="md" variant="ghost" onClick={() => setSelectedSpanIdx(null)} aria-label="Close panel" title="Close panel">
                      <XIcon className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {span.previewUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={span.previewUrl}
                        alt="Existing image preview"
                        className="max-h-16 max-w-32 rounded border border-slate-200"
                      />
                    )}
                    <Button
                      size="md"
                      disabled={!span.previewUrl}
                      title={span.previewUrl ? 'Lift this image out as a movable, resizable object' : "This image format can't be edited here — use Replace"}
                      onClick={() => editExistingImage(span)}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                      Edit
                    </Button>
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
                    Edit lifts the image out as a movable, resizable object · Replace swaps in your
                    picture · Cover paints a background-colored box over it. The original pixels stay
                    underneath, just like white-out.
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
    </>
  );
}
