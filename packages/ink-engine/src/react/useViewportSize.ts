'use client';

// useViewportSize — live window dimensions for ambient UI sizing (ruler bar
// thickness). Lazy init avoids first-paint flicker; identical-size bails keep
// iOS's resize-on-scroll from re-rendering.

import { useEffect, useState } from 'react';

export interface ViewportSize {
  w: number;
  h: number;
}

export function useViewportSize(): ViewportSize {
  const [size, setSize] = useState<ViewportSize>(() =>
    typeof window === 'undefined' ? { w: 0, h: 0 } : { w: window.innerWidth, h: window.innerHeight },
  );
  useEffect(() => {
    const onResize = () => {
      const next = { w: window.innerWidth, h: window.innerHeight };
      setSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : next));
    };
    window.addEventListener('resize', onResize, { passive: true });
    onResize(); // catch changes between init and effect mount
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
}
