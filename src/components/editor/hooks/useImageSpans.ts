'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { loadPdf } from '@/lib/pdf/pdfLib';
import { fileToUint8Array } from '@/lib/files';
import { toImageSpan, type ImageSpan } from '@/lib/tools/imageSpans';

/**
 * Edit Images mode — detect existing-image boxes on the current page
 * (pdf-lib extractContents), with object-URL previews and per-page caches.
 * A new document, leaving the mode, or unmount revokes previews and clears caches.
 */
export function useImageSpans(
  tool: string,
  doc: import('pdfjs-dist').PDFDocumentProxy | null,
  pageIdx: number,
  file: File,
) {
  const [imageSpans, setImageSpans] = useState<ImageSpan[] | null>(null);
  const [spanError, setSpanError] = useState(false);
  const [selectedSpanIdx, setSelectedSpanIdx] = useState<number | null>(null);
  const pdfLibDocRef = useRef<Awaited<ReturnType<typeof loadPdf>> | null>(null);
  const spansCacheRef = useRef<Map<number, ImageSpan[]>>(new Map());
  const spanUrlsRef = useRef<string[]>([]);

  // Edit Images mode teardown — revoke preview URLs and drop per-page caches
  const exitImageMode = useCallback(() => {
    for (const u of spanUrlsRef.current) URL.revokeObjectURL(u);
    spanUrlsRef.current = [];
    spansCacheRef.current.clear();
    setImageSpans(null);
    setSelectedSpanIdx(null);
    setSpanError(false);
  }, []);

  useEffect(() => {
    if (tool !== 'editimages') exitImageMode();
    return exitImageMode; // also on unmount
  }, [tool, exitImageMode]);

  // a new document invalidates all cached spans and their previews
  useEffect(() => {
    for (const u of spanUrlsRef.current) URL.revokeObjectURL(u);
    spanUrlsRef.current = [];
    spansCacheRef.current.clear();
    pdfLibDocRef.current = null;
    setImageSpans(null);
    setSelectedSpanIdx(null);
  }, [doc]);

  // extract clickable existing-image boxes when Edit Images mode is active
  useEffect(() => {
    if (tool !== 'editimages' || !doc) {
      setImageSpans(null);
      setSelectedSpanIdx(null);
      return;
    }
    const cached = spansCacheRef.current.get(pageIdx);
    if (cached) {
      setSpanError(false);
      setImageSpans(cached);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        if (!pdfLibDocRef.current) {
          pdfLibDocRef.current = await loadPdf(await fileToUint8Array(file));
        }
        const page = await pdfLibDocRef.current.getPage(pageIdx); // pdf-lib pages are 0-indexed
        const { width: pageW, height: pageH } = page.getSize();
        const spans: ImageSpan[] = [];
        const urls: string[] = [];
        for (const asset of page.extractContents()) {
          if (asset.kind !== 'image') continue;
          const span = toImageSpan(asset, pageW, pageH);
          if (!span) continue;
          try {
            const bytes = asset.getBytes();
            if (bytes && bytes.byteLength > 0 && bytes.byteLength <= 8 * 1024 * 1024) {
              // getBytes() returns a fresh copy, so its buffer is the whole array
              const url = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: span.mime }));
              span.previewUrl = url;
              urls.push(url);
            }
          } catch {
            // preview is optional — unsupported color spaces return no bytes
          }
          spans.push(span);
        }
        if (cancelled) {
          for (const u of urls) URL.revokeObjectURL(u);
          return;
        }
        spansCacheRef.current.set(pageIdx, spans);
        spanUrlsRef.current.push(...urls);
        setSpanError(false);
        setImageSpans(spans);
      } catch {
        if (!cancelled) {
          setSpanError(true);
          setImageSpans(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tool, doc, pageIdx, file]);

  return { imageSpans, spanError, selectedSpanIdx, setSelectedSpanIdx, exitImageMode };
}
