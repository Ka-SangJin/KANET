const CACHE_PREFIX = 'kanet-offline-';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

const scope = new URL(self.registration.scope);

const assetURLs = new Set(
  PRECACHE_FILES.map(file => new URL(file, scope).href)
);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    try {
      await cache.addAll(
        [...assetURLs].map(url =>
          new Request(url, { cache: 'reload' })
        )
      );
    } catch (error) {
      await caches.delete(CACHE_NAME);
      throw error;
    }

    // Do not replace a running game with a new version.
    // The new worker activates after old clients close.
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();

    await Promise.all(
      names
        .filter(name =>
          name.startsWith(CACHE_PREFIX) &&
          name !== CACHE_NAME
        )
        .map(name => caches.delete(name))
    );

    await self.clients.claim();
  })());
});

function getAssetURL(requestURL) {
  const url = new URL(requestURL);

  if (url.origin !== scope.origin) return null;
  if (!url.pathname.startsWith(scope.pathname)) return null;

  const relative = url.pathname.slice(
    scope.pathname.length
  );

  if (
    relative === 'api' ||
    relative.startsWith('api/')
  ) return null;

  url.search = '';
  url.hash = '';

  if (!relative) {
    return new URL('index.html', scope).href;
  }

  return assetURLs.has(url.href)
    ? url.href
    : null;
}

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const assetURL = getAssetURL(request.url);

  if (!assetURL) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(assetURL);

    if (cached) return cached;

    // Recover a missing asset when a connection is available.
    try {
      return await fetch(request);
    } catch {
      return new Response(
        'KANET offline resource unavailable.',
        {
          status: 503,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8'
          }
        }
      );
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type !== 'KANET_OFFLINE_STATUS') return;

  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    const results = await Promise.all(
      [...assetURLs].map(url => cache.match(url))
    );

    const cached = results.filter(Boolean).length;

    event.ports[0]?.postMessage({
      type: 'KANET_OFFLINE_STATUS',
      version: CACHE_VERSION,
      cached,
      total: assetURLs.size,
      ready: cached === assetURLs.size
    });
  })());
});