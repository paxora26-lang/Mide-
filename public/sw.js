const CACHE_VERSION = 'davi-arraes-studio-v2';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const PUBLIC_DATA_CACHE = `${CACHE_VERSION}-public-data`;

const PRECACHE_ASSETS = [
  '/',
  '/offline.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/assets/studio/hero-portrait.svg',
  '/assets/studio/studio-bw.svg',
  '/assets/studio/case-marete.svg',
  '/assets/studio/case-grao-miudo.svg',
  '/assets/studio/case-oiticica.svg',
  '/assets/studio/case-pe-de-serra.svg',
  '/assets/studio/case-atelier-norte.svg',
  '/assets/studio/case-casa-caju.svg',
];

// Security rule: NEVER cache private admin routes, admin APIs, inquiry submissions, or bookings
function isPrivateOrUncacheable(url, requestMethod) {
  if (requestMethod !== 'GET') return true;
  const pathname = url.pathname;
  if (
    pathname.startsWith('/cmssuperadmin2026') ||
    pathname.startsWith('/api/admin') ||
    pathname.startsWith('/api/enquiries') ||
    pathname.startsWith('/api/bookings')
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
            .filter((k) => k !== STATIC_CACHE && k !== PUBLIC_DATA_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never intercept cross-origin mutations or private admin/inquiry endpoints
  if (isPrivateOrUncacheable(url, request.method)) {
    return;
  }

  // 1. Public CMS Read Endpoint: Network-First so published edits & new portfolio photos appear immediately
  if (url.pathname === '/api/cms/public') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(PUBLIC_DATA_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return new Response(JSON.stringify({ offline: true }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          });
        })
    );
    return;
  }

  // 2. HTML Page Navigation: Network-First with fallback to cached shell or /offline.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200 && !url.pathname.startsWith('/cmssuperadmin2026')) {
            const clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put('/', clone));
          }
          return response;
        })
        .catch(async () => {
          const cachedRoot = await caches.match('/');
          if (cachedRoot) return cachedRoot;
          return caches.match('/offline.html');
        })
    );
    return;
  }

  // 3. Public Static Assets & Photographs: Stale-While-Revalidate
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/assets/') ||
      url.pathname.endsWith('.svg') ||
      url.pathname.endsWith('.png') ||
      url.pathname.endsWith('.webp') ||
      url.pathname.endsWith('.jpg') ||
      url.pathname.endsWith('.css') ||
      url.pathname.endsWith('.js'))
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
