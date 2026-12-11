"use client";

import bundled from "@/lib/cursorPaths.json";
import { scaleOf } from "@/components/motion/reducedMotion";
import { CURSOR } from "./cursorConfig";

/**
 * Запись настоящих движений мыши для курсора «Альфа-Интеллекта».
 *
 * Режим записи — страница с `?record`: подсказок и нашего курсора нет, слайды листаются кликами
 * ведущего по тем же элементам, по которым обычно кликает курсор. Мышь пишется непрерывно; путь
 * до каждого клика сохраняется под ключом этого клика (слайд + какой по счёту клик на нём).
 *
 * При показе курсор появляется и жмёт в прежние моменты (тайминги — в cursorConfig), но летит
 * по записанной траектории: её разгон и торможение растягиваются на время подлёта, а сама она
 * подгоняется под элементы — начало ставится туда, где курсор был, конец — в ту же точку
 * элемента, куда кликнули при записи (элемент мог сдвинуться или поменять размер).
 *
 * Записи лежат в localStorage (сразу видны в обычном режиме этого же браузера) и в
 * src/lib/cursorPaths.json (их видят все) — туда кладём JSON из кнопки «Скачать».
 */

/** Точка пути: мс от начала движения, x, y — дизайн-px страницы 1600×900 */
type Sample = [t: number, x: number, y: number];
export type RecordedPath = {
  pts: Sample[];
  /** Рамка цели в момент клика: left, top, width, height (дизайн-px) */
  rect: [number, number, number, number];
};
type Store = { v: 1; paths: Record<string, RecordedPath> };
export type ClientBox = { left: number; top: number; right: number; bottom: number };

const STORAGE = "cursor-paths";

/* ── режим ── */

let recording: boolean | null = null;
export function isRecording() {
  if (recording === null) {
    recording = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("record");
  }
  return recording;
}

/* ── ключи ── */

/** Ключ слайда (сценарий/глава/номер в главе) — с обёртки слайда в SlideViewport */
export function scopeOf(el: Element | null | undefined) {
  return el?.closest<HTMLElement>("[data-cue-scope]")?.dataset.cueScope ?? "unknown";
}

export const activeSlide = () =>
  document.querySelector<HTMLElement>('[aria-roledescription="слайд"][data-active]');

export const activeScope = () => scopeOf(activeSlide());

/* ── хранилище ── */

function readLocal(): Store {
  try {
    const raw = localStorage.getItem(STORAGE);
    if (raw) return JSON.parse(raw) as Store;
  } catch {
    // пусто или испорчено — начинаем заново
  }
  return { v: 1, paths: {} };
}

const listeners = new Set<() => void>();
export const subscribePaths = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

function saveLocal(key: string, path: RecordedPath) {
  const store = readLocal();
  store.paths[key] = path;
  localStorage.setItem(STORAGE, JSON.stringify(store));
  listeners.forEach((fn) => fn());
}

export function localPaths() {
  return readLocal();
}

export function clearLocalPaths() {
  localStorage.removeItem(STORAGE);
  listeners.forEach((fn) => fn());
}

/** Запись для ключа: свежая из этого браузера важнее общей из репозитория */
export function recordedPath(key: string | undefined): RecordedPath | null {
  if (!key || typeof window === "undefined") return null;
  const local = readLocal().paths[key];
  if (local) return local;
  return (bundled as Store).paths?.[key] ?? null;
}

/* ── запись ── */

type Expect = {
  /** Функция — ключ считается в момент клика (цель листания живёт дольше одного слайда) */
  key: string | (() => string);
  targets: () => HTMLElement[];
  /**
   * Рамка, в которую при показе целится курсор (экранные px). Нужна та же, что при показе
   * (например, рамка содержимого, а не всего элемента), иначе точка клика внутри неё съедет.
   * Нет — рамка элемента под кликом.
   */
  box?: () => ClientBox | null;
  /** Клик попал в цель */
  onClick?: () => void;
  /** Ждём один клик (листание) или можно перезаписывать, пока цель на экране */
  once: boolean;
};

const expected = new Set<Expect>();
const recListeners = new Set<() => void>();
export const subscribeExpected = (fn: () => void) => {
  recListeners.add(fn);
  return () => void recListeners.delete(fn);
};
const emit = () => recListeners.forEach((fn) => fn());
const keyOf = (e: Expect) => (typeof e.key === "function" ? e.key() : e.key);
export const expectedKeys = () => [...expected].map(keyOf);

/**
 * В режиме записи: ждать клика ведущего по `targets` и сохранить путь под `key`.
 * Возвращает отмену.
 */
export function expectClick(
  key: Expect["key"],
  targets: () => HTMLElement[],
  onClick?: () => void,
  once = true,
  box?: Expect["box"],
) {
  const entry: Expect = { key, targets, onClick, once, box };
  expected.add(entry);
  emit();
  return () => {
    expected.delete(entry);
    emit();
  };
}

/** Промис — когда ведущий кликнул по цели (для цепочек кликов внутри слайда) */
export function waitClick(key: string, targets: () => HTMLElement[], signal?: AbortSignal, box?: Expect["box"]) {
  return new Promise<boolean>((resolve) => {
    const cancel = expectClick(key, targets, () => resolve(true), true, box);
    signal?.addEventListener("abort", () => {
      cancel();
      resolve(false);
    });
  });
}

const visibleBox = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && Number(getComputedStyle(el).opacity) > 0.3 ? r : null;
};

/** Мышь за последние секунды в координатах страницы активного слайда */
const trail: { t: number; cx: number; cy: number }[] = [];
const TRAIL_MS = 6000;
/** Остановка дольше этого — начало нового движения */
const STILL_MS = 140;
/** Самый длинный путь к клику */
const MAX_PATH_MS = 2500;

function toPage(page: HTMLElement, cx: number, cy: number) {
  const k = scaleOf(page);
  const p = page.getBoundingClientRect();
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  return { x: (cx - p.left) / k / rem, y: (cy - p.top) / k / rem };
}

function rectToPage(page: HTMLElement, r: ClientBox): RecordedPath["rect"] {
  const a = toPage(page, r.left, r.top);
  const b = toPage(page, r.right, r.bottom);
  return [a.x, a.y, b.x - a.x, b.y - a.y].map(round) as RecordedPath["rect"];
}

const round = (v: number) => Math.round(v * 10) / 10;

/** Путь к клику: от последней остановки (или не дальше MAX_PATH_MS) до точки клика */
function cutPath(page: HTMLElement, click: { t: number; cx: number; cy: number }): Sample[] {
  const pts = [...trail.filter((p) => p.t <= click.t), click];
  let start = 0;
  for (let i = pts.length - 1; i > 0; i--) {
    if (pts[i].t - pts[i - 1].t > STILL_MS || click.t - pts[i - 1].t > MAX_PATH_MS) {
      start = i - 1;
      break;
    }
  }
  const seg = pts.slice(start);
  // курсор стоял — первая точка «висит» в прошлом: начало движения — чуть раньше второй точки
  if (seg.length > 1 && seg[1].t - seg[0].t > STILL_MS) seg[0] = { ...seg[0], t: seg[1].t - 16 };
  const t0 = seg[0].t;
  return seg.map((p) => {
    const q = toPage(page, p.cx, p.cy);
    return [Math.round(p.t - t0), round(q.x), round(q.y)];
  });
}

let started = false;
/** Включить запись (один раз): слушаем мышь и клики во всём окне */
export function startRecorder() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      const now = performance.now();
      trail.push({ t: now, cx: e.clientX, cy: e.clientY });
      while (trail.length && now - trail[0].t > TRAIL_MS) trail.shift();
    },
    { passive: true, capture: true },
  );
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0) return;
      const slide = activeSlide();
      const page = slide?.querySelector<HTMLElement>("[data-page-frame]");
      if (!page || !slide?.contains(e.target as Node)) return;
      // какая из ожидаемых целей под курсором (с полем — по тексту попасть легче)
      let hit: { entry: Expect; box: DOMRect } | null = null;
      let best = Infinity;
      for (const entry of expected) {
        for (const el of entry.targets()) {
          const box = visibleBox(el);
          if (!box) continue;
          const pad = 16;
          const dx = Math.max(box.left - pad - e.clientX, 0, e.clientX - box.right - pad);
          const dy = Math.max(box.top - pad - e.clientY, 0, e.clientY - box.bottom - pad);
          const d = Math.hypot(dx, dy);
          if (d === 0) {
            const centre = Math.hypot(e.clientX - (box.left + box.width / 2), e.clientY - (box.top + box.height / 2));
            if (centre < best) {
              best = centre;
              hit = { entry, box };
            }
          }
        }
      }
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      const click = { t: performance.now(), cx: e.clientX, cy: e.clientY };
      const aim = hit.entry.box?.() ?? hit.box;
      saveLocal(keyOf(hit.entry), { pts: cutPath(page, click), rect: rectToPage(page, aim) });
      flash(e.clientX, e.clientY);
      if (hit.entry.once) {
        expected.delete(hit.entry);
        emit();
      }
      hit.entry.onClick?.();
    },
    { capture: true },
  );
}

/** Отметка «записано» в точке клика */
function flash(x: number, y: number) {
  const dot = document.createElement("div");
  Object.assign(dot.style, {
    position: "fixed",
    left: `${x - 14}px`,
    top: `${y - 14}px`,
    width: "28px",
    height: "28px",
    borderRadius: "50%",
    border: "3px solid #ef3124",
    zIndex: "100000",
    pointerEvents: "none",
  } satisfies Partial<CSSStyleDeclaration>);
  document.body.append(dot);
  dot.animate([{ opacity: 1, transform: "scale(0.6)" }, { opacity: 0, transform: "scale(1.8)" }], {
    duration: 500,
    easing: "ease-out",
  }).onfinish = () => dot.remove();
}

/* ── показ ── */

/**
 * Кадры переезда по записи — сдвиги transform узла travel относительно точки цели (unit).
 *
 * Все величины — в дизайн-px страницы, поэтому запись не зависит от размера окна: и при записи,
 * и при показе страница одна и та же, меняются только её ширина/высота и адаптив, то есть
 * положение элементов. Поэтому путь привязан к элементам, а не к странице:
 *  - конец — та же точка цели, куда кликнули при записи (в долях её рамки — цель могла
 *    сдвинуться или стать шире);
 *  - весь путь переносится вместе с целью — форма движения (изгибы, разгон, торможение)
 *    повторяется один в один;
 *  - если курсор уже на экране (from) и стоит не там, где при записи начиналось движение,
 *    разница плавно убирается по ходу пути: в начале — вся, к клику — ноль. Без поворотов и
 *    растяжений — изгибы остаются такими же и направленными туда же.
 *
 * from — откуда курсор едет (сдвиг от точки цели); без него — с того же места относительно цели,
 * что при записи. target — рамка цели сейчас (дизайн-px относительно точки цели).
 */
export function recordedFrames(
  path: RecordedPath,
  from: { x: number; y: number } | null,
  target: { left: number; top: number; width: number; height: number },
  unit: "px" | "rem",
  scale = 1,
): { frames: Keyframe[]; end: { x: number; y: number } } | null {
  const pts = path.pts;
  if (pts.length < 3) return null;
  const first = pts[0];
  const last = pts[pts.length - 1];
  // почти без движения (клик на месте) — показывать нечего, остаётся обычный подлёт
  if (Math.hypot(last[1] - first[1], last[2] - first[2]) < 8) return null;
  const [rl, rt, rw, rh] = path.rect;
  const u = rw ? (last[1] - rl) / rw : 0.5;
  const v = rh ? (last[2] - rt) / rh : 0.5;
  const end = { x: target.left + target.width * clamp(u), y: target.top + target.height * clamp(v) };

  // запись, перенесённая вместе с целью: клик записи → end
  const dx = end.x - last[1];
  const dy = end.y - last[2];
  // откуда курсор на самом деле стартует и сколько это от начала записи
  const gap = from ? { x: from.x - (first[1] + dx), y: from.y - (first[2] + dy) } : { x: 0, y: 0 };

  // доля пройденного пути (по длине) — по ней убирается разница старта
  const along = [0];
  for (let i = 1; i < pts.length; i++) {
    along.push(along[i - 1] + Math.hypot(pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  }
  const total = along[along.length - 1] || 1;

  // равномерно по времени: разгон и торможение — как у руки
  const T = last[0] || 1;
  const n = CURSOR.arc.samples;
  let j = 0;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * T;
    while (j < pts.length - 2 && pts[j + 1][0] < t) j++;
    const p = pts[j];
    const q = pts[Math.min(j + 1, pts.length - 1)];
    const f = q[0] > p[0] ? Math.min(1, Math.max(0, (t - p[0]) / (q[0] - p[0]))) : 1;
    const x = p[1] + (q[1] - p[1]) * f;
    const y = p[2] + (q[2] - p[2]) * f;
    const k = 1 - smooth((along[j] + (along[Math.min(j + 1, pts.length - 1)] - along[j]) * f) / total);
    const mx = x + dx + gap.x * k;
    const my = y + dy + gap.y * k;
    frames.push({ transform: `translate(${mx * scale}${unit}, ${my * scale}${unit})` });
  }
  return { frames, end };
}

/** Плавная доля 0→1 без рывка на концах */
const smooth = (v: number) => {
  const c = clamp(v);
  return c * c * (3 - 2 * c);
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Рамка видимой части целей в дизайн-px относительно точки (px страницы) */
export function rectAround(
  page: HTMLElement,
  box: { left: number; top: number; width: number; height: number },
  point: { x: number; y: number },
) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  const k = scaleOf(page);
  const p = page.getBoundingClientRect();
  return {
    left: ((box.left - p.left) / k - point.x) / rem,
    top: ((box.top - p.top) / k - point.y) / rem,
    width: box.width / k / rem,
    height: box.height / k / rem,
  };
}

/** Удалить записи одного слайда (перезаписать заново) */
export function clearScope(scope: string) {
  const store = readLocal();
  for (const key of Object.keys(store.paths)) if (key.startsWith(`${scope}#`)) delete store.paths[key];
  localStorage.setItem(STORAGE, JSON.stringify(store));
  listeners.forEach((fn) => fn());
}
