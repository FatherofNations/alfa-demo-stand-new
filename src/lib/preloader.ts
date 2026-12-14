import manifest from "./assets-manifest.json";
import { assetUrl, getAssetFormat, type AssetFormat, type AssetName } from "./assetFormat";
import { scenarios, slideAssets } from "@/scenarios";
import { asset, BASE_PATH } from "@/lib/basePath";
import { INTRO_MP4, INTRO_WEBM, introVideoPath } from "@/lib/introVideo";
import { INTRO_MUSIC } from "@/components/IntroPlayback/music";

/**
 * Сразу после оболочки загружаем группу intro. Музыка нужна уже на экране Face ID,
 * а резервный ролик ММБ — на следующем слайде.
 */
type Group = "shell" | "intro" | "small" | "video" | "large";
const PRELOAD_GROUPS: Group[] = ["shell", "intro", "small", "video", "large"];
const RETRY_MS = [500, 1500, 4000];
const CONCURRENCY = 4;

type PrecacheManifest = {
  groups: Record<Group, string[]>;
  avif: string[];
  webp: string[];
};

let started = false;
let queue = new Set<string>();
const active = new Set<string>();
const retrying = new Set<string>();
const exhausted = new Set<string>();
const attempts = new Map<string, number>();
const loaded = new Map<string, ServiceWorker | null>();
const waiters = new Set<() => void>();
let serviceWorkers: ServiceWorkerContainer | undefined;
let fontLoads: Promise<void> | undefined;
let fontsReady = false;
let exportedUrls: Promise<string[]> | undefined;
let svgUrls: string[] | undefined;

function fallbackUrls(format: AssetFormat) {
  const shell = (Object.keys(manifest) as AssetName[]).filter((name) => /^(welcome|player|final)\//.test(name));
  const selected = (names: AssetName[]) => names.map((name) => assetUrl(name, format));
  return [
    ...selected(shell),
    asset(INTRO_MUSIC),
    asset(introVideoPath()),
    ...selected(scenarios.small.slides.flatMap(slideAssets)),
    ...selected(scenarios.large.slides.flatMap(slideAssets)),
  ];
}

function loadManifest() {
  exportedUrls ??= (async () => {
    try {
      // манифест есть только в production-сборке (postbuild); в next dev — сразу фоллбэк
      if (process.env.NODE_ENV !== "production") throw new Error("dev");
      const response = await fetch(asset("/precache-manifest.json"), { cache: "no-store" });
      if (!response.ok) throw new Error("Precache manifest unavailable");
      const raw: PrecacheManifest = await response.json();
      // в манифесте пути от корня сайта — добавляем префикс (GitHub Pages)
      const prefix = (urls: string[]) => urls.map(asset);
      const data: PrecacheManifest = {
        ...raw,
        groups: Object.fromEntries(Object.entries(raw.groups).map(([k, v]) => [k, prefix(v)])) as PrecacheManifest["groups"],
        avif: prefix(raw.avif),
        webp: prefix(raw.webp),
      };
      // из двух вариантов ролика входа качаем только тот, что будет играть
      const skipIntro = asset(introVideoPath() === INTRO_WEBM ? INTRO_MP4 : INTRO_WEBM);
      const urls = PRELOAD_GROUPS.flatMap((group) => data.groups[group] ?? []).filter((url) => url !== skipIntro);
      svgUrls = urls.filter((url) => url.startsWith(asset("/svg/")));
      const excluded = new Set((await getAssetFormat()) === "avif" ? data.webp : data.avif);
      return urls.filter((url) => !excluded.has(url));
    } catch {
      svgUrls = [];
      return fallbackUrls(await getAssetFormat());
    }
  })();
  return exportedUrls;
}

function replayThroughWorker() {
  const controller = serviceWorkers?.controller;
  if (!controller) return;
  for (const [url, worker] of loaded) {
    if (worker !== controller && !active.has(url) && !retrying.has(url) && !exhausted.has(url)) {
      queue.add(url);
    }
  }
  pump();
}

function pump() {
  for (const url of queue) {
    if (active.size >= CONCURRENCY) break;
    queue.delete(url);
    active.add(url);
    void download(url);
  }
}

async function download(url: string) {
  const controller = serviceWorkers?.controller ?? null;
  try {
    const response = await fetch(url);
    if (!response.ok || response.status !== 200) throw new Error("Asset unavailable");
    await response.arrayBuffer();
    loaded.set(url, controller);
    attempts.delete(url);
    for (const notify of waiters) notify();
    // Запрос мог начаться до clients.claim(), но завершиться после controllerchange.
    if (serviceWorkers?.controller && serviceWorkers.controller !== controller) queue.add(url);
  } catch {
    const attempt = attempts.get(url) ?? 0;
    const delay = RETRY_MS[attempt];
    if (delay === undefined) {
      exhausted.add(url);
      attempts.delete(url);
    } else {
      attempts.set(url, attempt + 1);
      retrying.add(url);
      window.setTimeout(() => {
        retrying.delete(url);
        queue.add(url);
        pump();
      }, delay);
    }
  } finally {
    active.delete(url);
    pump();
  }
}

function shouldQueue(url: string) {
  return !loaded.has(url) && !active.has(url) && !retrying.has(url) && !exhausted.has(url);
}

export function startPreloading() {
  if (started) return;
  started = true;
  // В разработке SW мешает: если он остался от production-сборки на этом же адресе, он отдаёт
  // старые файлы из кэша. Снимаем его и чистим наш кэш.
  if (process.env.NODE_ENV !== "production" && "serviceWorker" in navigator) {
    void navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => void r.unregister()));
    void caches?.keys().then((keys) => keys.filter((k) => k.startsWith("demo-")).forEach((k) => void caches.delete(k)));
  }
  if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
    serviceWorkers = navigator.serviceWorker;
    serviceWorkers.addEventListener("controllerchange", replayThroughWorker);
    void serviceWorkers.register(asset("/sw.js"), { scope: asset("/") }).catch(() => undefined);
  }
  const start = () => {
    void navigator.storage?.persist?.().catch(() => undefined);
    void loadFonts();
    void loadManifest().then((urls) => {
      for (const url of urls) if (shouldQueue(url)) queue.add(url);
      pump();
    });
  };
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(start, { timeout: 200 });
  else window.setTimeout(start, 200);
}

export function prioritize(urls: string[]) {
  queue = new Set([...urls.filter(shouldQueue), ...queue]);
  pump();
}

export function areLoaded(urls: string[]) {
  return urls.every((url) => loaded.has(url));
}

export function whenLoaded(urls: string[], timeoutMs: number): Promise<void> {
  prioritize(urls);
  if (areLoaded(urls)) return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      window.clearTimeout(timer);
      waiters.delete(check);
      resolve();
    };
    const check = () => {
      if (areLoaded(urls)) finish();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    waiters.add(check);
  });
}

export function iconsForSlide(names: AssetName[]) {
  const folders = new Set(names.map((name) => name.split("/")[0]));
  if (!["dashboard", "assistant", "accountant", "feedback"].some((folder) => folders.has(folder))) return [];
  return svgUrls?.filter((url) => folders.has(url.slice(BASE_PATH.length).split("/")[2])
    || (folders.has("feedback") && url === asset("/svg/assistant/action-dislike.svg")));
}

export async function whenIconsKnown(names: AssetName[]) {
  if (iconsForSlide(names) === undefined) await loadManifest();
  return iconsForSlide(names) ?? [];
}

export function areFontsReady() {
  return fontsReady;
}

export function loadFonts() {
  fontLoads ??= (async () => {
    const style = getComputedStyle(document.documentElement);
    const faces = [
      ["--font-alfa", [400, 500, 700]],
      ["--font-styrene", [500, 700]],
    ] as const;
    await Promise.all(faces.flatMap(([variable, weights]) => {
      const family = style.getPropertyValue(variable).split(",")[0].trim();
      return family ? weights.map((weight) => document.fonts.load(`${weight} 1rem ${family}`)) : [];
    }));
    fontsReady = true;
  })().catch(() => undefined);
  return fontLoads;
}
