'use client';

// ImageOverlay — selection chrome for a placed image: bounding box, drag the
// body to move, drag a corner to resize (aspect-locked — see core/image),
// floating delete button. All geometry lives in core/image (pure, smoke-
// tested); this component only converts pointer events to page fractions.

import { useRef } from 'react';
import { Trash2 } from 'lucide-react';
import type { NoteImageItem } from '../core/model';
import { imageHFrac, moveImageFrac, resizeImageCornerFrac, type ImageCorner } from '../core/image';

export interface ImageOverlayProps {
  item: NoteImageItem;
  cssW: number;
  cssH: number;
  /** page viewport rect in screen coords — drags read it */
  rectRef: React.RefObject<DOMRect | null>;
  /** cached css/dpr transform */
  transformRef: React.RefObject<{ cssW: number; cssH: number; dpr: number }>;
  /** snapshot the page for undo — called once per edit gesture, before the first change */
  onEditStart(): void;
  /** live replacement during a drag (host applies with undo:'none') */
  onUpdateImage(item: NoteImageItem): void;
  onDeleteImage(): void;
}

const CORNERS: Array<{ c: ImageCorner; cursor: string }> = [
  { c: 'nw', cursor: 'nwse-resize' },
  { c: 'ne', cursor: 'nesw-resize' },
  { c: 'sw', cursor: 'nesw-resize' },
  { c: 'se', cursor: 'nwse-resize' },
];

export function ImageOverlay({ item, cssW, cssH, rectRef, transformRef, onEditStart, onUpdateImage, onDeleteImage }: ImageOverlayProps) {
  // gesture bookkeeping — 'started' gates the one-shot undo snapshot
  const dragRef = useRef<{ kind: 'move' | ImageCorner; startXF: number; startYF: number; item: NoteImageItem; started: boolean } | null>(null);

  const pageAspect = cssH > 0 ? cssH / cssW : 1;
  const hFrac = imageHFrac(item, pageAspect);

  const begin = (kind: 'move' | ImageCorner, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = rectRef.current;
    const t = transformRef.current;
    if (!rect || !t) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      kind,
      startXF: (e.clientX - rect.left) / t.cssW,
      startYF: (e.clientY - rect.top) / t.cssH,
      item,
      started: false,
    };
  };

  const move = (e: React.PointerEvent) => {
    const d = dragRef.current;
    const rect = rectRef.current;
    const t = transformRef.current;
    if (!d || !rect || !t) return;
    const pXF = (e.clientX - rect.left) / t.cssW;
    const pYF = (e.clientY - rect.top) / t.cssH;
    if (!d.started && Math.abs(pXF - d.startXF) < 0.001 && Math.abs(pYF - d.startYF) < 0.001) return;
    if (!d.started) {
      d.started = true;
      onEditStart();
    }
    const next =
      d.kind === 'move'
        ? moveImageFrac(d.item, pXF - d.startXF, pYF - d.startYF, pageAspect)
        : resizeImageCornerFrac(d.item, d.kind, pXF, pYF, pageAspect);
    onUpdateImage(next);
  };

  const end = () => {
    dragRef.current = null;
  };

  return (
    <>
      <div
        aria-label="Selected image"
        style={{
          position: 'absolute',
          left: `${item.x * 100}%`,
          top: `${item.y * 100}%`,
          width: `${item.wFrac * 100}%`,
          height: `${hFrac * 100}%`,
          border: '1.5px solid rgb(37,99,235)',
          boxShadow: '0 0 0 1px rgba(37,99,235,0.35)',
          touchAction: 'none',
          cursor: 'move',
        }}
        onPointerDown={(e) => begin('move', e)}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        {/* delete — floating above the top-right corner */}
        <button
          type="button"
          aria-label="Delete image"
          title="Delete image"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onDeleteImage();
          }}
          className="absolute -right-3 -top-11 z-10 flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg hover:bg-rose-700"
          style={{ touchAction: 'none' }}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
        </button>
      </div>
      {CORNERS.map(({ c, cursor }) => (
        <div
          key={c}
          aria-label={`Resize image ${c}`}
          style={{
            position: 'absolute',
            left: `${((c === 'nw' || c === 'sw' ? item.x : item.x + item.wFrac) * 100)}%`,
            top: `${((c === 'nw' || c === 'ne' ? item.y : item.y + hFrac) * 100)}%`,
            width: 22,
            height: 22,
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            border: '2px solid white',
            background: 'rgb(37,99,235)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
            touchAction: 'none',
            cursor,
          }}
          onPointerDown={(e) => begin(c, e)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        />
      ))}
    </>
  );
}
