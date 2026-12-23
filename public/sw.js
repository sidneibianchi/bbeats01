const CACHE_NAME = 'sb-beats-offline-v1';
const APP_ROOT = new URL('/', self.location.origin);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const response = await fetch(APP_ROOT, { cache: 'reload' });

    if (response.ok) {
      const html = await response.clone().text();
      await cache.put(APP_ROOT, response.clone());
      await cache.put(new URL('/index.html', self.location.origin), response.clone());

      const assets = [...html.matchAll(/(?:src|href)=["']([^"'#]+)["']/g)]
        .map((match) => new URL(match[1], self.location.origin))
        .filter((url) => url.origin === self.location.origin);

      await Promise.all(assets.map(async (url) => {
        try {
          const assetResponse = await fetch(url, { cache: 'reload' });
          if (assetResponse.ok) {
            await cache.put(url, assetResponse);
          }
        } catch (error) {
          console.warn('Could not cache app asset for offline use:', url.pathname, error);
        }
      }));
    }

    try {
      const manifestUrl = new URL('/manifest.json', self.location.origin);
      const manifestResponse = await fetch(manifestUrl, { cache: 'reload' });
      if (manifestResponse.ok) await cache.put(manifestUrl, manifestResponse);
    } catch (error) {
      console.warn('Could not cache app manifest:', error);
    }

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith('sb-beats-offline-') && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/')
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(APP_ROOT, response.clone());
          await cache.put(new URL('/index.html', self.location.origin), response.clone());
        }
        return response;
      } catch {
        const cachedPage = await caches.match(request) ||
          await caches.match(new URL('/index.html', self.location.origin)) ||
          await caches.match(APP_ROOT);
        if (cachedPage) return cachedPage;
        throw new Error('The app shell is not cached for offline use yet.');
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/samples/') && url.pathname !== '/samples/index.json') {
    return;
  }

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      const cachedResponse = await caches.match(request);
      if (cachedResponse) return cachedResponse;
      throw new Error(`This app resource is not cached for offline use: ${url.pathname}`);
    }
  })());
});
