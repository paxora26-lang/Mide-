const CACHE_VERSION = 'midecoys-studio-v7';
const STATIC_CACHE = `${CACHE_VERSION}-static`;

const PRECACHE_ASSETS = [
  '/offline.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/assets/studio/photographer-portrait.svg',
  '/assets/studio/photographer-bw-studio.svg',
  '/assets/studio/case-marete.svg',
  '/assets/studio/case-grao-miudo.svg',
  '/assets/studio/case-oiticica.svg',
  '/assets/studio/case-pedeserra.svg',
  '/assets/studio/case-juazeiro.svg',
  '/assets/studio/case-casamento.svg',
];

// Never intercept or cache ANY API requests, admin routes, or live CMS data
function isPrivateOrUncacheable(url, requestMethod) {
  if (requestMethod !== 'GET') return true;
  const pathname = url.pathname;
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/cmssuperadmin2026') ||
    pathname.startsWith('/@vite') ||
    pathname.startsWith('/@fs') ||
    pathname.includes('hot-update')
  ) {
    return true;
  }
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never intercept cross-origin requests, mutations, or ANY /api/ or admin routes
  if (url.origin !== self.location.origin || isPrivateOrUncacheable(url, request.method)) {
    return;
  }

  // HTML Page Navigation: Always Network-First with cache: 'no-store', falling back to /offline.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(async () => {
        const offline = await caches.match('/offline.html');
        return offline || Response.error();
      })
    );
    return;
  }

  // 3. Application JS & CSS bundles: Always Network-First so newly deployed CMS & site fixes
  // take effect immediately on refresh instead of executing stale cached bundles.
  if (
    url.origin === self.location.origin &&
    (url.pathname.endsWith('.js') || url.pathname.endsWith('.css'))
  ) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || Response.error();
        })
    );
    return;
  }

  // 4. Static Image Assets & Icons: Stale-While-Revalidate
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/assets/') ||
      url.pathname.endsWith('.svg') ||
      url.pathname.endsWith('.png') ||
      url.pathname.endsWith('.webp') ||
      url.pathname.endsWith('.jpg'))
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const networkFetch = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const clone = networkResponse.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);
        return cachedResponse || networkFetch;
      })
    );
  }
});
