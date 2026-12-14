'use client';

import { useEffect, useState } from 'react';
import type { TextSpan } from './useEditorTextSpans';

export interface SearchHit {
  pageIndex: number;
  span: TextSpan;
}

/**
 * Document search — debounced query matching over lazily extracted (cached)
 * per-page text spans; jumping to a result opens its page.
 */
export function useDocumentSearch(
  doc: import('pdfjs-dist').PDFDocumentProxy | null,
  getCachedSpans: (pageNum: number) => Promise<TextSpan[]>,
  setPageIdx: (pageIndex: number) => void,
) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchHit[] | null>(null);
  const [searchIdx, setSearchIdx] = useState(-1);
  const [searching, setSearching] = useState(false);

  // match the query — lazily extract text per page (cached)
  useEffect(() => {
    if (!searchOpen || !doc) return;
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) {
      setSearchResults(null);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const found: SearchHit[] = [];
        for (let p = 1; p <= doc.numPages && found.length < 200; p++) {
          const spans = await getCachedSpans(p);
          for (const span of spans) {
            if (span.str.toLowerCase().includes(q)) {
              found.push({ pageIndex: p - 1, span });
              if (found.length >= 200) break;
            }
          }
          if (cancelled) return;
        }
        if (cancelled) return;
        setSearchResults(found);
        setSearchIdx(found.length > 0 ? 0 : -1);
        setSearching(false);
      } catch {
        if (!cancelled) {
          setSearchResults([]);
          setSearchIdx(-1);
          setSearching(false);
        }
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchOpen, searchQuery, doc, getCachedSpans]);

  // a new document clears the current results
  useEffect(() => {
    setSearchResults(null);
    setSearchIdx(-1);
  }, [doc]);

  const activeResult = searchResults && searchIdx >= 0 ? searchResults[searchIdx] : null;

  // jumping to a search result opens its page
  useEffect(() => {
    if (activeResult) setPageIdx(activeResult.pageIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setPageIdx is a stable state setter
  }, [activeResult]);

  function closeSearch() {
    setSearchOpen(false);
    setSearchQuery('');
    setSearchResults(null);
    setSearchIdx(-1);
  }

  function cycleResult(dir: 1 | -1) {
    const n = searchResults?.length ?? 0;
    if (!n) return;
    setSearchIdx((i) => (i + dir + n) % n);
  }

  return {
    searchOpen,
    setSearchOpen,
    searchQuery,
    setSearchQuery,
    searching,
    searchResults,
    searchIdx,
    setSearchIdx,
    activeResult,
    closeSearch,
    cycleResult,
  };
}
