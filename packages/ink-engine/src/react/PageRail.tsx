'use client';

// PageRail — vertical page thumbnail strip (left side of the editor).
// Thumbnails render lazily from the stroke model; module-level cache keyed
// by page.rev so thumbails survive re-renders without re-rasterizing.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import type { NotePage } from '../core/model';
import { renderPageThumb } from '../web/pageRaster';

const thumbCache = new Map<string, string>(); // `${pageId}:${rev}` → dataURL

/** wait this long for the document to settle before re-rasterizing thumbs —
 * page.rev bumps on every stroke commit, so an eager rebuild would re-raster
 * the active page (O(page ink) + dataURL) on every pen-up while writing */
const THUMB_SETTLE_MS = 1200;

function thumbFor(page: NotePage): string {
  const key = `${page.id}:${page.rev}`;
  let url = thumbCache.get(key);
  if (!url) {
    url = renderPageThumb(page);
    if (thumbCache.size > 60) thumbCache.clear();
    thumbCache.set(key, url);
  }
  return url;
}

export interface PageRailProps {
  pages: NotePage[];
  pageIndex: number;
  onSelect(i: number): void;
  onAdd(): void;
  onDuplicate(pageId: string): void;
  onDelete(pageId: string): void;
  /** async thumbnail (PDF-backed pages); null → falls back to stroke raster */
  renderThumb?(page: NotePage): Promise<string | null>;
}

export function PageRail(props: PageRailProps) {
  const { pages, pageIndex } = props;
  // thumbs computed outside render to avoid re-rasterizing on every render
  const [thumbs, setThumbs] = useState<string[]>([]);
  const filledRef = useRef(false);
  filledRef.current = thumbs.length === pages.length && pages.length > 0;
  useEffect(() => {
    let cancelled = false;
    const build = async () => {
      const next: string[] = [];
      for (const page of pages) {
        let url: string | null = null;
        if (props.renderThumb && page.underlay) {
          url = await props.renderThumb(page);
        }
        if (cancelled) return;
        next.push(url ?? thumbFor(page));
        setThumbs(next.slice());
      }
    };
    // first fill (and add/remove page) builds immediately; while writing,
    // the per-commit rebuild is debounced to writing pauses
    if (!filledRef.current) {
      void build();
      return () => {
        cancelled = true;
      };
    }
    const timer = setTimeout(() => void build(), THUMB_SETTLE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages, props.renderThumb]);

  const height = useMemo(() => 200, []);

  return (
    <div className="hidden w-28 shrink-0 flex-col border-r border-slate-200 bg-slate-50 md:flex">
      <div className="flex-1 space-y-2 overflow-y-auto p-2">
        {pages.map((page, i) => (
          <div key={page.id} className="group relative">
            <button
              type="button"
              onClick={() => props.onSelect(i)}
              aria-label={`Page ${i + 1}`}
              aria-current={i === pageIndex}
              className={`block w-full overflow-hidden rounded-md border-2 bg-white transition-colors ${
                i === pageIndex ? 'border-brand-600' : 'border-slate-200 hover:border-slate-400'
              }`}
            >
              {thumbs[i] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumbs[i]} alt={`Page ${i + 1} thumbnail`} className="block w-full" />
              ) : (
                <div style={{ height: height / 2 }} className="animate-pulse bg-slate-100" />
              )}
            </button>
            <div className="absolute right-1 top-1 hidden gap-1 group-hover:flex">
              <button
                type="button"
                title="Duplicate page"
                aria-label={`Duplicate page ${i + 1}`}
                onClick={() => props.onDuplicate(page.id)}
                className="rounded bg-white/90 p-1 text-slate-600 shadow hover:text-slate-900"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {pages.length > 1 && (
                <button
                  type="button"
                  title="Delete page"
                  aria-label={`Delete page ${i + 1}`}
                  onClick={() => {
                    if (window.confirm(`Delete page ${i + 1}? This cannot be undone.`)) {
                      props.onDelete(page.id);
                    }
                  }}
                  className="rounded bg-white/90 p-1 text-rose-500 shadow hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <span className="absolute bottom-1 left-1 rounded bg-white/85 px-1 text-[10px] font-medium text-slate-500">
              {i + 1}
            </span>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={props.onAdd}
        className="flex items-center justify-center gap-1 border-t border-slate-200 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      >
        <Plus className="h-4 w-4" aria-hidden="true" /> Page
      </button>
    </div>
  );
}
