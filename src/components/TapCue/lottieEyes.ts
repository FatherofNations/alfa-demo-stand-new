/**
 * «Глаза» Альфа-Интеллекта в пилюле курсора — две Lottie-анимации от дизайнера:
 *  - logo-to-idle: искра-логотип раскалывается на два глаза (с перелётом и пружинкой);
 *  - idle-to-logo: глаза сближаются, поворачиваются и сливаются обратно в искру.
 * Обе — 60 кадров при 60 fps, один слой из двух фигур с белой заливкой.
 * Курсор сейчас показывает только Idle-Blink (ниже); переходы остались для шара первого входа.
 *
 * Тянуть ради них lottie-web (~250 КБ) незачем: в файлах только анимированные контуры и
 * трансформы групп с безье-сглаживанием — их и считаем сами, рисуя в обычный SVG.
 */
import idleToLogo from "./lottie/idle-to-logo.json";
import logoToIdle from "./lottie/logo-to-idle.json";
import idleBlink from "./lottie/idle-blink.json";

type Num = number | number[];
type Key<T> = { t: number; s: T; o?: { x: Num; y: Num }; i?: { x: Num; y: Num } };
type Prop<T> = { a: number; k: T | Key<T>[] };
type Path = { c: boolean; v: number[][]; i: number[][]; o: number[][] };
type Group = {
  ty: string;
  it: (
    | { ty: "sh"; ks: Prop<Path[]> }
    | { ty: "tr"; p: Prop<number[]>; r: Prop<number[] | number>; s: Prop<number[]> }
    | { ty: string }
  )[];
};
type Anim = { fr: number; op: number; layers: { shapes: Group[] }[] };

export const LOGO_TO_IDLE = logoToIdle as unknown as Anim;
export const IDLE_TO_LOGO = idleToLogo as unknown as Anim;

/** cubic-bezier(x1, y1, x2, y2) — как в CSS: по доле времени x находим долю значения y */
function bezier(x1: number, y1: number, x2: number, y2: number, x: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const f = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0;
  let hi = 1;
  let t = x;
  for (let n = 0; n < 24; n++) {
    const v = f(x1, x2, t);
    if (Math.abs(v - x) < 1e-5) break;
    if (v < x) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  return f(y1, y2, t);
}

const first = (n: Num) => (Array.isArray(n) ? n[0] : n);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** Значение свойства в кадре `f` с учётом сглаживания между ключами */
function value<T>(prop: Prop<T>, f: number, mix: (a: T, b: T, p: number) => T): T {
  if (!prop.a) return prop.k as T;
  const keys = prop.k as Key<T>[];
  if (f <= keys[0].t) return keys[0].s;
  for (let n = 0; n < keys.length - 1; n++) {
    const a = keys[n];
    const b = keys[n + 1];
    if (f < b.t) {
      const x = (f - a.t) / (b.t - a.t);
      const p = a.o && a.i ? bezier(first(a.o.x), first(a.o.y), first(a.i.x), first(a.i.y), x) : x;
      return mix(a.s, b.s, p);
    }
  }
  return keys[keys.length - 1].s;
}

const mixNums = (a: number[], b: number[], p: number) => a.map((v, i) => lerp(v, b[i], p));
const mixPts = (a: number[][], b: number[][], p: number) => a.map((v, i) => mixNums(v, b[i], p));
const mixPath = (a: Path[], b: Path[], p: number): Path[] => [
  { c: a[0].c, v: mixPts(a[0].v, b[0].v, p), i: mixPts(a[0].i, b[0].i, p), o: mixPts(a[0].o, b[0].o, p) },
];

const r2 = (n: number) => Math.round(n * 100) / 100;

function pathData({ v, i, o, c }: Path) {
  let d = `M${r2(v[0][0])} ${r2(v[0][1])}`;
  const seg = (a: number, b: number) =>
    `C${r2(v[a][0] + o[a][0])} ${r2(v[a][1] + o[a][1])} ${r2(v[b][0] + i[b][0])} ${r2(v[b][1] + i[b][1])} ${r2(v[b][0])} ${r2(v[b][1])}`;
  for (let n = 1; n < v.length; n++) d += seg(n - 1, n);
  if (c) d += `${seg(v.length - 1, 0)}Z`;
  return d;
}

/** Обе фигуры анимации в кадре `f`: контур и трансформ группы */
export function eyeAnimationFrame(anim: Anim, f: number) {
  return anim.layers[0].shapes
    .filter((g) => g.ty === "gr")
    .map((g) => {
      const sh = g.it.find((x) => x.ty === "sh") as { ks: Prop<Path[]> };
      const tr = g.it.find((x) => x.ty === "tr") as {
        p: Prop<number[]>;
        r: Prop<number[] | number>;
        s: Prop<number[]>;
      };
      const d = pathData(value(sh.ks, f, mixPath)[0]);
      const [px, py] = value(tr.p, f, mixNums);
      const r = first(value(tr.r, f, (a, b, p) => mixNums([first(a)], [first(b)], p)));
      const [sx, sy] = value(tr.s, f, mixNums);
      return { d, transform: `translate(${r2(px)} ${r2(py)}) rotate(${r2(r)}) scale(${r2(sx / 100)} ${r2(sy / 100)})` };
    });
}

/**
 * Idle-Blink (003_Idle_Blink от дизайнера): глаза моргают (кадры 0–16), потом 3 с слегка «дышат».
 * Устроена иначе, чем переходы: слой Eyes без групп — две фигуры с покадровыми контурами,
 * трансформ слоя (центр 560, масштаб 700%) общий. Матовая маска-круг для курсора не нужна.
 */
type BlinkAnim = { fr: number; op: number; layers: { nm: string; shapes: { ty: string; ks?: Prop<Path[]> }[] }[] };
export const IDLE_BLINK = idleBlink as unknown as BlinkAnim;
const blinkShapes = IDLE_BLINK.layers
  .find((layer) => layer.nm === "Eyes")!
  .shapes.filter((shape) => shape.ty === "sh")
  .map((shape) => shape.ks!);
const BLINK_TRANSFORM = "translate(560 560) scale(7 7)";

/** Обе фигуры Idle-Blink в кадре `f` (зациклено) */
export function blinkFrame(f: number) {
  const frame = ((f % (IDLE_BLINK.op - 1)) + IDLE_BLINK.op - 1) % (IDLE_BLINK.op - 1);
  return blinkShapes.map((ks) => ({ d: pathData(value(ks, frame, mixPath)[0]), transform: BLINK_TRANSFORM }));
}

/**
 * Глаза курсора всё время в Idle-Blink: моргают раз в цикл (3 с) и дышат. Сдвиг фазы —
 * чтобы первое моргание пришлось на подлёт к цели, а не на невидимое начало.
 */
export const BLINK_PHASE_MS = 640;
export const blinkFrameAt = (ms: number) => ((ms - BLINK_PHASE_MS) / 1000) * IDLE_BLINK.fr;

/**
 * Рамка, в которую влезают и глаза, и искра во всех кадрах обеих анимаций (холст 1120×1120):
 * глаза — по x 362…759, искра — ±140 вокруг центра 556. Пропорция 28×22, как место под иконку.
 */
// y — по центру глаз Idle-Blink (в переходах искра была чуть ниже)
export const EYES_VIEWBOX = "348 365 424 333";

/** SVG с глазами и функция, которая рисует в нём кадр `f` анимации `anim` */
export function eyesElement() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", EYES_VIEWBOX);
  svg.setAttribute("fill", "#fff");
  svg.style.overflow = "visible";
  const paths = [document.createElementNS(ns, "path"), document.createElementNS(ns, "path")];
  svg.append(...paths);
  const draw = (anim: Anim, f: number) => {
    const shapes = eyeAnimationFrame(anim, Math.max(0, Math.min(f, anim.op - 1)));
    shapes.forEach((s, n) => {
      paths[n].setAttribute("d", s.d);
      paths[n].setAttribute("transform", s.transform);
    });
  };
  /** Кадр Idle-Blink через `ms` после появления курсора */
  const blink = (ms: number) => {
    blinkFrame(blinkFrameAt(ms)).forEach((s, n) => {
      paths[n].setAttribute("d", s.d);
      paths[n].setAttribute("transform", s.transform);
    });
  };
  return { svg, draw, blink };
}

/** Длительность анимации при скорости 1, мс */
export const durationOf = (anim: Anim) => ((anim.op - 1) / anim.fr) * 1000;
