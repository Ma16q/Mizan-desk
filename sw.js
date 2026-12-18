// Network first, cache as fallback: updates show on the next load, and the app still opens offline.
const CACHE = "mizan-v8";
const FONTS = "mizan-fonts";
const SHELL = [
  "./", "./index.html", "./styles.css", "./manifest.json", "./icon.svg", "./icons/favicon.svg",
  ...["app", "capture", "closing", "copy", "dial", "dialog", "focus", "glyph", "icons", "logic", "motion", "scale", "seal", "share", "sound", "split", "store", "timer"].map((f) => `./js/${f}.js`),
  ...["day", "money", "parts", "plans", "record", "settings"].map((f) => `./js/views/${f}.js`),
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    return (await cache.match(request, { ignoreSearch: true })) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(FONTS);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin) e.respondWith(networkFirst(e.request));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(cacheFirst(e.request));
});

// Tapping "the session ended" goes back to the app instead of opening a second one.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window" }).then(([open]) => (open ? open.focus() : self.clients.openWindow("./index.html")))
  );
});
