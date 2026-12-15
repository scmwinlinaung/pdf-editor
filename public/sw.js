// Minimal service worker — offline launch + instant repeat loads.
// Deliberately lean:
//   - content-hashed assets (_next/static, /icons): cache-first
//   - everything else same-origin (pages, worker, og): network-first with
//     cache fallback, so deploys always win while online
//   - cross-origin (ads, analytics, Google sign-in): untouched
//   - large self-hosted binaries with their own caching (/kokoro, /whisper,
//     /tesseract) are excluded — transformers.js manages them via Cache API
// Bump VERSION on each deploy that changes cached assets.

const VERSION = 'v1';
const STATIC_CACHE = `pdfeditor-static-${VERSION}`;
const PAGE_CACHE = `pdfeditor-pages-${VERSION}`;
const EXCLUDE = [/\/kokoro\//, /\/whisper\//, /\/tesseract\//];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith('pdfeditor-') && !n.endsWith(`-${VERSION}`))
          .map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (EXCLUDE.some((re) => re.test(url.pathname))) return;

  // content-hashed build assets → cache-first (immutable in practice)
  const isStatic = url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/');
  if (isStatic) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  // pages + other same-origin → network-first, cache fallback (offline)
  event.respondWith(
    (async () => {
      try {
        const res = await fetch(req);
        if (res.ok && (req.mode === 'navigate' || res.type === 'basic')) {
          const cache = await caches.open(PAGE_CACHE);
          cache.put(req, res.clone());
        }
        return res;
      } catch {
        const cached = await caches.match(req);
        if (cached) return cached;
        // offline navigation miss → the cached home page
        if (req.mode === 'navigate') {
          const home = await caches.match('/');
          if (home) return home;
        }
        throw new Error('offline');
      }
    })(),
  );
});
