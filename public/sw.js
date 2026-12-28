const CACHE_NAME = 'prajwal-site-v10';
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/hurricane.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png'
];

// Install event: Precache core shell assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_URLS);
    }).then(() => self.skipWaiting())
  );
});

// Activate event: Clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          // The voices the Library reads aloud with are kept by other code
          .filter((name) => name.startsWith('prajwal-site-') && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only handle GET requests
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  // Bypass API and dynamic backend routes completely
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // The Library's voices are hundreds of megabytes, and what loads them keeps them too
  if (url.pathname.startsWith('/speech/') || /(^|\.)(huggingface\.co|hf\.co)$/.test(url.hostname)) {
    return;
  }

  // Handle page navigation (HTML) - Network first, fallback to cached index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
            return response;
          }
          if (response && response.status === 404) {
            return caches.match('/index.html').then((cached) => cached || caches.match('/') || response);
          }
          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(request);
          // A redirected response (such as an old /admin address) can't answer a navigation
          if (cachedPage && !cachedPage.redirected) return cachedPage;
          return (await caches.match('/index.html')) || caches.match('/');
        })
    );
    return;
  }

  // Code and styles - Network first, cache only as an offline fallback.
  // bundle.js keeps the same name on every deploy, so serving it from cache first would run
  // the previous version of the site (new pages would show as 404 until a second reload).
  if (['script', 'worker', 'sharedworker'].includes(request.destination) || request.destination === 'style' || url.pathname.endsWith('.json')) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        })
        .catch(async () => (await caches.match(request)) || Response.error())
    );
    return;
  }

  // Images, fonts and other static files - Stale-While-Revalidate
  // A page sent in place of a missing file is not kept, or the file would stay broken once it is back
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          const isPage = (networkResponse.headers.get('content-type') || '').includes('text/html');
          if (networkResponse.status === 200 && !isPage) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
