const VERSION = "__PRECACHE_VERSION__";
const CACHE = "demo-" + VERSION;
const downloads = new Map();
// префикс сайта из области действия SW: "" локально, "/alfa-demo-stand-new" на GitHub Pages
const BASE = new URL(self.registration.scope).pathname.replace(/\/$/, "");

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([new Request(`${BASE}/`, { cache: "reload" }), new Request(`${BASE}/v1/`, { cache: "reload" }), new Request(`${BASE}/v2/`, { cache: "reload" })]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("demo-") && key !== CACHE)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function remember(cache, key, response) {
  if (response.ok && response.status === 200 && response.type !== "opaque") {
    // Сбой записи (например, исчерпана квота) не должен мешать показу.
    await cache.put(key, response.clone()).catch(() => undefined);
  }
  return response;
}

async function navigate(request) {
  const cache = await caches.open(CACHE);
  // офлайн-запасная страница: своя для плееров v1 и v2
  const path = new URL(request.url).pathname;
  const shell = path.startsWith(`${BASE}/v2`) ? `${BASE}/v2/` : path.startsWith(`${BASE}/v1`) ? `${BASE}/v1/` : `${BASE}/`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(request, { signal: controller.signal });
    if (response.ok) {
      // Заголовки могут прийти сразу, а загрузка HTML всё ещё ждать сеть.
      await response.clone().arrayBuffer();
      return remember(cache, request, response);
    }
    return (await cache.match(request)) ?? (await cache.match(shell)) ?? response;
  } catch {
    return (await cache.match(request)) ?? (await cache.match(shell)) ?? Response.error();
  } finally {
    clearTimeout(timer);
  }
}

async function fullResponse(key, request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(key);
  if (cached) return cached;

  // Полные запросы одного URL используют общую загрузку.
  let download = downloads.get(key);
  if (!download) {
    download = fetch(request).then((response) => remember(cache, key, response))
      .finally(() => downloads.delete(key));
    downloads.set(key, download);
  }
  return (await download).clone();
}

function rangeError(size) {
  return new Response(null, {
    status: 416,
    headers: { "Content-Range": `bytes */${size}`, "Accept-Ranges": "bytes" },
  });
}

async function rangeResponse(response, range) {
  if (!response.ok || response.status !== 200) return response;
  const blob = await response.blob();
  const size = blob.size;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range);
  if (!size || !match || (!match[1] && !match[2])) return rangeError(size);

  const [, first, last] = match;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  if (start > end || start >= size) return rangeError(size);

  const contentType = response.headers.get("Content-Type") ?? "application/octet-stream";
  return new Response(blob.slice(start, end + 1, contentType), {
    status: 206,
    headers: {
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
    },
  });
}

async function respondToRange(key, request, range) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(key);
  if (cached) return rangeResponse(cached, range);

  const download = downloads.get(key);
  if (download) return rangeResponse((await download).clone(), range);

  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // путь внутри сайта, без префикса
  if (BASE && !url.pathname.startsWith(`${BASE}/`)) return;
  const pathname = url.pathname.slice(BASE.length);
  // У мобильного стенда свой index.html. Подстановка десктопной страницы
  // при ошибке сети снова отправила бы телефон на /mobile/.
  if (pathname === "/mobile" || pathname.startsWith("/mobile/")) return;
  if (pathname === "/precache-manifest.json" || pathname === "/sw.js") {
    event.respondWith(fetch(request, { cache: "no-store" }));
  } else if (request.mode === "navigate") {
    event.respondWith(navigate(request));
  } else if (/^\/(assets|audio|svg|video|_next\/static)\//.test(pathname)
    || /^\/(?:[^/]*icon[^/]*\.(?:ico|png|svg|webp)|manifest\.webmanifest)$/i.test(pathname)) {
    const range = request.headers.get("Range");
    // Next.js добавляет к favicon query, а PWA-манифест ссылается на тот же файл без него.
    const key = pathname === "/favicon.ico" ? new URL(`${BASE}/favicon.ico`, url).href : url.href;
    event.respondWith(range === null ? fullResponse(key, request) : respondToRange(key, request, range));
  }
});
