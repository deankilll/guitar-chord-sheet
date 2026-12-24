// Chord sheet service worker — v1.0.60
// The app page is fetched from the network first, so a new version on GitHub Pages shows up the next time the app is opened online.
// Without a connection, everything (page, icons, fonts) comes from the cache, so the app works offline.
const VERSION = 'gcs-v1.0.60';
const CORE = ['./', './index.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

// Only this app's old caches are deleted: the other apps on deankilll.github.io (the lessons page too) keep theirs.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('gcs-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // the app page: network first, cache as fallback (offline). Only the app page itself is kept as the offline copy:
  // not an error page, and not another page opened under the same address (versions/…)
  const scope = new URL(self.registration.scope).pathname, isApp = url.origin === location.origin && (url.pathname === scope || url.pathname === scope + 'index.html');
  if (isApp) {
    e.respondWith(
      fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); } return res; })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // Google Fonts (Heebo, Frank Ruhl Libre, Tinos, Kalam): cache on first use so text looks the same offline
  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(VERSION).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }))));
    return;
  }

  // everything else from this site: cache first
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; })));
  }
});
