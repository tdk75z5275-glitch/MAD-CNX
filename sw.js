// Cache the static game only. Leave puzzle requests and word lookups online.
const cacheName = "mad-cnx-shell-v8";
const shell = ["analytics.js","privacy.html","support.html","online.js","play.css","play.js","results.js","progress.js","index.html","mad.html","mad.css","app.js","daily.js","mad.js","guess-limit.js",
  "app.webmanifest","icon.svg","icon-192.png","icon-512.png","words.txt","word-list-license.txt"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("mad-cnx-shell-") && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  const path = url.pathname.slice(1) || "index.html";
  if (url.origin !== self.location.origin || event.request.method !== "GET" || !shell.includes(path)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(path);
    if (path === "words.txt" && saved) return saved;
    try {
      const response = await fetch(event.request);
      if (!response.ok && saved) return saved;
      if (response.ok) await cache.put(path, response.clone()).catch(() => {});
      return response;
    } catch (error) {
      if (saved) return saved;
      throw error;
    }
  })());
});
