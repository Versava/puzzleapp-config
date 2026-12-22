// Lets a game that is under way survive a reload without a connection. With a
// connection every file comes from the site as usual; the kept copies are only
// for when that fails. page.js puts today's files in the cache.
const KEPT = 'daily-pause-play';

async function answer(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const copy = response.clone();
      caches.open(KEPT).then(cache => cache.put(request, copy)).catch(() => {}); // storage may be full
    }
    return response;
  } catch (error) {
    const copy = await caches.match(request, {ignoreSearch: true});
    if (copy) return copy;
    throw error;
  }
}

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const {request} = event, {origin, pathname} = new URL(request.url);
  // The puzzle itself is kept with the progress, so only files are answered here.
  if (request.method === 'GET' && origin === self.location.origin && !pathname.startsWith('/api/')) event.respondWith(answer(request));
});
