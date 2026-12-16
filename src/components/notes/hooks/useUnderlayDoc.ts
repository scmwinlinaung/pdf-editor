'use client';

// useUnderlayDoc — loads the pdfjs document backing a note's underlay pages.
// The document stays alive while the editor is open; the loading task is
// destroyed on unmount / asset change (same pattern as usePdfDocument).

import { useEffect, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { getAsset } from '@winlinaung/ink-engine/web';
import { getPdfJs } from '@/lib/pdf/pdfjs';

export function useUnderlayDoc(assetId: string | null): PDFDocumentProxy | null {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);

  useEffect(() => {
    if (!assetId) {
      setDoc(null);
      return;
    }
    let cancelled = false;
    let loaded: PDFDocumentProxy | null = null;
    let loadingTask: { destroy(): void } | null = null;
    void (async () => {
      try {
        const asset = await getAsset(assetId);
        if (!asset || cancelled) return;
        const buf = await asset.blob.arrayBuffer();
        if (cancelled) return;
        const pdfjs = await getPdfJs();
        const task = pdfjs.getDocument({ data: new Uint8Array(buf) });
        loadingTask = task;
        loaded = await task.promise;
        if (cancelled) {
          void task.destroy();
          return;
        }
        setDoc(loaded);
      } catch {
        if (!cancelled) setDoc(null);
      }
    })();
    return () => {
      cancelled = true;
      void loadingTask?.destroy();
    };
  }, [assetId]);

  return doc;
}
