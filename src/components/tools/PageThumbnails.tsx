'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, RotateCw, Trash2 } from 'lucide-react';
import { getPdfJs } from '@/lib/pdf/pdfjs';
import { fileToUint8Array } from '@/lib/files';
import type { OrganizedPage } from '@/lib/tools/organize';
import { useLocale } from '@/i18n/LocaleProvider';

interface PageThumbnailsProps {
  file: File;
  pages: OrganizedPage[];
  onChange: (pages: OrganizedPage[]) => void;
}

const THUMB_WIDTH = 150;

/**
 * Visual page grid for the Organize tool: lazy-rendered pdf.js thumbnails
 * with drag-to-reorder, rotate, and delete per page.
 */
export function PageThumbnails({ file, pages, onChange }: PageThumbnailsProps) {
  const { t, fmt } = useLocale();
  const docRef = useRef<import('pdfjs-dist').PDFDocumentProxy | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const historyRef = useRef<OrganizedPage[][]>([]);
  const renderedRef = useRef(new Set<string>());

  // load document + initialize page list
  useEffect(() => {
    let cancelled = false;
    let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;
    docRef.current = null;
    setThumbs({});
    renderedRef.current.clear();
    historyRef.current = [];

    (async () => {
      try {
        const pdfjs = await getPdfJs();
        const data = await fileToUint8Array(file);
        loadingTask = pdfjs.getDocument({ data });
        const doc = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        docRef.current = doc;
        onChange(Array.from({ length: doc.numPages }, (_, i) => ({ srcIndex: i, rotate: 0 as const })));
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : t.pageThumbs.openError);
        }
      }
    })();

    return () => {
      cancelled = true;
      void loadingTask?.destroy();
      docRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  function pushHistory(prev: OrganizedPage[]) {
    historyRef.current = [...historyRef.current.slice(-19), prev];
  }

  function mutate(next: OrganizedPage[], prev: OrganizedPage[]) {
    pushHistory(prev);
    onChange(next);
  }

  function undo() {
    const prev = historyRef.current.pop();
    if (prev) onChange(prev);
  }

  async function renderThumb(page: OrganizedPage) {
    const doc = docRef.current;
    if (!doc) return;
    const key = `${page.srcIndex}:${page.rotate}`;
    if (renderedRef.current.has(key)) return;
    renderedRef.current.add(key);
    try {
      const pdfPage = await doc.getPage(page.srcIndex + 1);
      const base = pdfPage.getViewport({ scale: 1 });
      const scale = THUMB_WIDTH / base.width;
      const viewport = pdfPage.getViewport({ scale, rotation: page.rotate });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      await pdfPage.render({ canvas, canvasContext: ctx, viewport }).promise;
      const url = canvas.toDataURL('image/jpeg', 0.75);
      setThumbs((prev) => ({ ...prev, [key]: url }));
      pdfPage.cleanup();
    } catch {
      // thumbnail render failure is non-fatal — leave placeholder
    }
  }

  // render thumbnails as the pages array (or rotations) change
  useEffect(() => {
    for (const p of pages) void renderThumb(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages]);

  const move = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= pages.length || to >= pages.length) return;
    const next = [...pages];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    mutate(next, pages);
  };

  const rotate = (index: number) => {
    const next = [...pages];
    const p = next[index];
    next[index] = { ...p, rotate: (((p.rotate + 90) % 360) as OrganizedPage['rotate']) };
    mutate(next, pages);
  };

  const remove = (index: number) => {
    if (pages.length <= 1) return;
    mutate(pages.filter((_, i) => i !== index), pages);
  };

  if (loadError) {
    return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{loadError}</p>;
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-sm">
        <p className="font-medium text-slate-600">
          {fmt(pages.length === 1 ? t.pageThumbs.pageCountOne : t.pageThumbs.pageCountMany, {
            count: pages.length,
          })}
        </p>
        <button
          type="button"
          onClick={undo}
          disabled={historyRef.current.length === 0}
          className="font-medium text-brand-600 hover:underline disabled:text-slate-300 disabled:no-underline"
        >
          {t.pageThumbs.undo}
        </button>
      </div>
      <ul
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
        aria-label={t.pageThumbs.pagesAria}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            undo();
          }
        }}
      >
        {pages.map((p, i) => {
          const key = `${p.srcIndex}:${p.rotate}`;
          const url = thumbs[key];
          return (
            <li
              key={`${p.srcIndex}-${i}`}
              tabIndex={0}
              draggable
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => {
                e.preventDefault();
                setOverIndex(i);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null) move(dragIndex, i);
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              onKeyDown={(e) => {
                if (e.altKey && e.key === 'ArrowLeft') {
                  e.preventDefault();
                  move(i, i - 1);
                } else if (e.altKey && e.key === 'ArrowRight') {
                  e.preventDefault();
                  move(i, i + 1);
                }
              }}
              className={`group relative rounded-xl border-2 bg-white p-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                overIndex === i && dragIndex !== null && dragIndex !== i
                  ? 'border-brand-500'
                  : 'border-slate-200'
              } ${dragIndex === i ? 'opacity-50' : 'cursor-grab'}`}
            >
              <div
                className="flex items-center justify-center overflow-hidden rounded-lg bg-slate-100"
                style={{ minHeight: THUMB_WIDTH * 1.1 }}
              >
                {url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={url} alt={fmt(t.pageThumbs.pageAlt, { n: p.srcIndex + 1 })} className="max-h-56 max-w-full" draggable={false} />
                ) : (
                  <div className="flex h-48 w-full animate-pulse items-center justify-center rounded-lg bg-slate-200" />
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between px-0.5">
                <span className="text-xs font-semibold text-slate-400">{i + 1}</span>
                <span className="flex gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  <button
                    type="button"
                    onClick={() => move(i, i - 1)}
                    disabled={i === 0}
                    aria-label={fmt(t.pageThumbs.moveLeftAria, { n: i + 1 })}
                    title={t.pageThumbs.moveLeftTitle}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-600 disabled:text-slate-200"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, i + 1)}
                    disabled={i === pages.length - 1}
                    aria-label={fmt(t.pageThumbs.moveRightAria, { n: i + 1 })}
                    title={t.pageThumbs.moveRightTitle}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-600 disabled:text-slate-200"
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => rotate(i)}
                    aria-label={fmt(t.pageThumbs.rotateAria, { n: i + 1 })}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-600"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    disabled={pages.length <= 1}
                    aria-label={fmt(t.pageThumbs.deleteAria, { n: i + 1 })}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:text-slate-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              </div>
              {p.rotate !== 0 && (
                <span className="absolute right-1 top-1 rounded bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {p.rotate}°
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex items-center gap-1 text-xs text-slate-400">
        <ArrowUp className="h-3 w-3" aria-hidden="true" />
        <ArrowDown className="h-3 w-3" aria-hidden="true" />
        {t.pageThumbs.hint}
      </p>
    </div>
  );
}
