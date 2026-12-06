const CACHE = 'new-arrivals-public-v2';
const PUBLIC_API = ['/api/v1/products/', '/api/v1/categories/', '/api/v1/phone-models/', '/api/v1/site-config/', '/api/v1/banners/', '/api/v1/reviews/'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(['/', '/catalog-data/catalog.json', '/favicon.svg'])));
  self.skipWaiting();
});
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()),
));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const publicApi = sameOrigin && PUBLIC_API.some(prefix => url.pathname.startsWith(prefix)) && !request.headers.has('Authorization');
  const staticAsset = sameOrigin && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/catalog/') || url.pathname === '/catalog-data/catalog.json');
  if (url.pathname === '/catalog-data/catalog.json') {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) caches.open(CACHE).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(() => caches.match(request).then(hit => hit || Promise.reject(new Error('offline')))));
  } else if (staticAsset) {
    event.respondWith(caches.match(request).then(hit => hit || fetch(request).then(response => {
      if (response.ok) caches.open(CACHE).then(cache => cache.put(request, response.clone()));
      return response;
    })));
  } else if (publicApi || (sameOrigin && request.mode === 'navigate')) {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) caches.open(CACHE).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(() => caches.match(request).then(hit => hit || (request.mode === 'navigate' ? caches.match('/') : Promise.reject(new Error('offline'))))));
  }
});
