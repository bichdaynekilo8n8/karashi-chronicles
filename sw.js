'use strict';

const ROOT = new URL(self.registration.scope);
const NAMESPACE = 'karashi-pwa-' + encodeURIComponent(ROOT.pathname) + '-';
const SHELL = NAMESPACE + 'shell-v1';
const CONTENT = NAMESPACE + 'content-v1';
const EPISODES = NAMESPACE + 'episodes-v1';
const MEDIA = NAMESPACE + 'media-v1';
const KEEP = new Set([SHELL, CONTENT, EPISODES, MEDIA]);
const PAGES = new Set(['','index.html','library.html','series.html','catalog.html','extras.html','reader.html','offline.html']);
const APP_SHELL = [
  './', 'index.html','library.html','series.html','catalog.html','extras.html','reader.html','offline.html',
  'manifest.webmanifest','assets/mark.svg',
  'assets/pwa/icon-192.png','assets/pwa/icon-512.png','assets/pwa/icon-maskable-512.png','assets/pwa/apple-touch-icon.png',
  'assets/pwa/install.css','assets/pwa/install.js','assets/js/theme.js',
  'assets/css/site.css?v=definitive-1','assets/css/fonts.css',
  ...['library','home','catalog','extras','model','ui','reading-guide','reader','chapter-picker'].map(name => 'assets/js/'+name+'.js?v=definitive-1'),
  ...['series-links','artwork','markdown','model'].map(name => 'assets/js/'+name+'.js'),
  'assets/vendor/marked.js','assets/vendor/purify.min.js'
];
const local = path => new URL(path, ROOT).href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL).then(cache => cache.addAll(APP_SHELL.map(
    path => new Request(local(path), {cache: 'reload'})
  ))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(NAMESPACE) && !KEEP.has(key)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function boundedWrite(cache, key, response, limit) {
  try {
    await cache.put(key, response);
    if (limit) {
      const keys = await cache.keys();
      const overflow = Math.max(0, keys.length - limit);
      await Promise.all(keys.slice(0, overflow).map(old => cache.delete(old)));
    }
  } catch { /* Quota/private-mode errors should not interrupt reading. */ }
}
function responseFits(response, kind) {
  if (!response.ok || response.redirected || response.status !== 200) return false;
  const type = (response.headers.get('Content-Type') || '').toLowerCase();
  if (kind === 'page') return type.includes('text/html');
  if (kind === 'data') return type.includes('json');
  if (kind === 'chapter') return /^(text\/(plain|markdown|x-markdown)|application\/octet-stream)(?:;|$)/.test(type);
  if (kind === 'media') return /^(image\/|font\/|application\/(font-woff|octet-stream))/.test(type);
  return /^(?:application\/(?:javascript|x-javascript|manifest\+json|json)|text\/(?:javascript|css))(?:;|$)/.test(type);
}

async function serve(request, key, cacheName, kind, limit, clientId) {
  async function fallback(response) {
    if (clientId && (kind === 'data' || kind === 'chapter')) {
      try {
        const client = await self.clients.get(clientId);
        if (client) client.postMessage({type: 'KARASHI_USING_OFFLINE_COPY'});
      } catch { /* UI messaging is optional; still return the offline copy. */ }
    }
    return response;
  }
  let cache, cached;
  try { cache = await caches.open(cacheName); cached = await cache.match(key); }
  catch { /* A browser may have Cache Storage disabled. */ }
  const controller = new AbortController();
  const timer = cached && setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(request, {signal: controller.signal, cache: 'no-cache'});
    if (cache && responseFits(response, kind)) {
      await boundedWrite(cache, key, response.clone(), limit);
    } else if (cache && [404,410].includes(response.status) && (kind === 'chapter' || kind === 'data')) {
      await cache.delete(key).catch(() => {});
    } else if (cached && response.status >= 500) return fallback(cached);
    return response;
  } catch {
    if (cached) return fallback(cached);
    if (kind === 'page') {
      const fallback = await caches.match(local('offline.html')).catch(() => undefined);
      if (fallback) return fallback;
    }
    return new Response('Không có bản lưu ngoại tuyến cho nội dung này.', {status: 503,
      headers: {'Content-Type':'text/plain; charset=utf-8'}});
  } finally {
    if (timer) clearTimeout(timer);
  }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('Authorization') || req.headers.has('Range')) return;
  const url = new URL(req.url);
  if (url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  const path = url.pathname.slice(ROOT.pathname.length);
  if (req.mode === 'navigate' && PAGES.has(path)) {
    event.respondWith(serve(req, local(path || './'), SHELL, 'page'));
  } else if (req.mode !== 'navigate' && /^data\/(?:series\/[a-z0-9-]+\/)?(?:series|novel|chapters)\.json$/.test(path)) {
    event.respondWith(serve(req, url.origin + url.pathname, CONTENT, 'data', 120, event.clientId));
  } else if (req.mode !== 'navigate' && /^novels\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.md$/.test(path)) {
    event.respondWith(serve(req, url.origin + url.pathname, EPISODES, 'chapter', 80, event.clientId));
  } else if (req.mode !== 'navigate' && /^assets\/(?:illustrations|fonts|pwa)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:webp|png|jpe?g|woff2)$/i.test(path)) {
    event.respondWith(serve(req, url.origin + url.pathname, MEDIA, 'media', 48));
  } else if (req.mode !== 'navigate' && /^(?:assets\/(?:js|css|vendor|pwa)\/[a-zA-Z0-9_.-]+\.(?:js|css)|manifest\.webmanifest)$/.test(path)) {
    event.respondWith(serve(req, url.href, SHELL, 'shell'));
  }
});
