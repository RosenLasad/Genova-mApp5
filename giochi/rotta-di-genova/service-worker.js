// Service Worker - Rotta di Genova
// Offline strategy:
// - Precache the "app shell" (HTML/CSS/JS/data + a few essential assets)
// - Runtime-cache images (caselle/sfondo/pedine/icons) the first time they are requested
// Result: the game works offline AFTER it has been opened at least once online.

const VERSION = "v5";
const STATIC_CACHE = `rotta-di-genova-static-${VERSION}`;
const RUNTIME_CACHE = `rotta-di-genova-runtime-${VERSION}`;

// Core files needed to boot the game.
// Keep paths relative (./) so the SW works even if the site is served from a subfolder.
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",

  // Data
  "./data/layout.js",
  "./data/squares.js",
  "./data/quiz.js",
  "./data/choices.js",

  // UI
  "./css/style.css",
  "./js/board.js",
  "./js/game.js",

  // Essentials (icons + a few UI assets)
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",

  "./assetes/ui/flag.svg",
  "./assetes/ui/refresh.svg",
  "./assetes/ui/coins.svg",
  "./assetes/ui/bubble.svg",
  "./assetes/ui/dice.svg",

  "./assetes/pedine/doria.svg",
  "./assetes/pedine/fieschi.svg",
  "./assetes/pedine/spinola.svg",
  "./assetes/pedine/grimaldi.svg",

  "./sfondo/tab1.png",
  "./istruzioni/istruzioni.html",
];

const IMAGE_EXT_RE = /\.(png|jpg|jpeg|svg|webp|gif|avif)$/i;

// Basic cache size guard, so the runtime cache doesn't grow forever.
// Tweak if you add a ton of caselle images.
const MAX_RUNTIME_ENTRIES = 220;

async function precache() {
  const cache = await caches.open(STATIC_CACHE);

  // IMPORTANT:
  // cache.addAll() fails the *whole* install if even one file is missing.
  // Humans rename files all the time, so we do a safer per-file add.
  await Promise.all(
    PRECACHE_URLS.map((url) =>
      cache.add(url).catch(() => {
        // Ignore missing files so the SW still installs.
        // (Better partial offline than a dead SW.)
      })
    )
  );
}

async function cleanOldCaches() {
  const keep = new Set([STATIC_CACHE, RUNTIME_CACHE]);
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)));
}

async function limitRuntimeCache() {
  const cache = await caches.open(RUNTIME_CACHE);
  const keys = await cache.keys();
  const extra = keys.length - MAX_RUNTIME_ENTRIES;
  if (extra <= 0) return;

  // Delete the oldest entries first (Cache.keys() order is insertion order in practice).
  await Promise.all(keys.slice(0, extra).map((req) => cache.delete(req)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(cleanOldCaches());
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Only cache same-origin requests.
  if (url.origin !== self.location.origin) return;

  const isNavigation = req.mode === "navigate";
  const isImage = req.destination === "image" || IMAGE_EXT_RE.test(url.pathname);

  // 1) Navigations: network-first so you get updates when online,
  //    but fall back to cached index when offline.
  if (isNavigation) {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          // Optionally refresh the cached app shell when the user loads it.
          // (Avoid overwriting index.html with other pages like /istruzioni/.)
          if (
            url.pathname === "/" ||
            url.pathname.endsWith("/index.html") ||
            url.pathname.endsWith("/")
          ) {
            const cache = await caches.open(STATIC_CACHE);
            cache.put("./index.html", fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch (e) {
          // If that exact page exists in cache (e.g. istruzioni), serve it.
          const cached = await caches.match(req);
          return cached || (await caches.match("./index.html")) || (await caches.match("./"));
        }
      })()
    );
    return;
  }

  // 2) App shell + known assets: cache-first (STATIC)
  event.respondWith(
    (async () => {
      const cachedStatic = await caches.match(req);
      if (cachedStatic) return cachedStatic;

      // 3) Images: cache-first (RUNTIME) + store on first download
      if (isImage) {
        const runtime = await caches.open(RUNTIME_CACHE);
        const cachedImg = await runtime.match(req);
        if (cachedImg) return cachedImg;

        try {
          const fresh = await fetch(req);
          if (fresh && (fresh.ok || fresh.type === "opaque")) {
            runtime.put(req, fresh.clone()).catch(() => {});
            limitRuntimeCache().catch(() => {});
          }
          return fresh;
        } catch (e) {
          // Offline and not cached yet.
          return Response.error();
        }
      }

      // 4) Everything else: network, with a small offline fallback to cache if present.
      try {
        return await fetch(req);
      } catch (e) {
        return (await caches.match(req)) || Response.error();
      }
    })()
  );
});
