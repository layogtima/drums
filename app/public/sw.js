// Offline support, kept small. The page itself always comes from the network when there is one,
// so a new version arrives on the next open; the copy kept here is only for when there is none.
// Built files have their content in their names, so a kept copy of one is never out of date.
// The sounds are kept after their first use. The PDFs and the drum machines (fetched from
// another site) are left alone.

const CACHE = 'hit-things-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add('./')));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const keepable = (url) => url.origin === self.location.origin && !url.pathname.endsWith('.pdf') && !url.pathname.startsWith('/.well-known/');

// The page lists what it loaded before this worker was in charge, so the first visit is kept too.
self.addEventListener('message', (e) => {
  if (e.data?.type !== 'keep' || !Array.isArray(e.data.urls)) return;
  e.waitUntil(
    caches.open(CACHE).then((c) =>
      Promise.all(
        e.data.urls
          .map((u) => new URL(u, self.location.href))
          .filter(keepable)
          .map((u) => c.match(u, { ignoreVary: true }).then((hit) => hit || c.add(u).catch(() => {}))),
      ),
    ),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!keepable(url)) return;

  // A page: the network first, the kept copy when offline. The app's own page is kept under one
  // name, whatever was after the address (?debug, a #, index.html), so it opens offline from any of them.
  if (req.mode === 'navigate') {
    const home = new URL('./', self.location.href);
    const key = url.pathname === home.pathname || url.pathname === home.pathname + 'index.html' ? home.href : url.href;
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(key, copy));
          }
          return res;
        })
        .catch(() => caches.match(key).then((hit) => hit || caches.match(home.href)).then((hit) => hit || Response.error())),
    );
    return;
  }

  // Everything else: the kept copy if there is one, otherwise fetch it and keep it.
  e.respondWith(
    // ignoreVary: a file kept from the page's list was asked for without the headers a module script sends.
    caches.match(req, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
