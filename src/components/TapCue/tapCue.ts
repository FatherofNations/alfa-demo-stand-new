"use client";

import { useCallback, useEffect, useState } from "react";
import { reducedMotion, scaleOf } from "@/components/motion/reducedMotion";

/**
 * Имитация клика перед сменой слайда: к элементу подлетает курсор «Альфа-Интеллекта»
 * (как курсор соавтора в Figma — стрелка и плашка с именем), нажимает — элемент проседает, —
 * отпускает с отдачей и пропадает; плеер листает дальше в момент нажатия.
 * Раньше вместо курсора был розовый круг-«палец» — он остался в коде (TAP_STYLE).
 *
 * Куда «нажать», задаёт слайд в конфиге сценария (`Slide.tap` — CSS-селектор внутри слайда);
 * Нет селектора или элемента (например, подсказки ещё не появились) — листаем сразу.
 * Курсор живёт внутри страницы 1600×900 (PageFrame), поэтому масштабируется вместе с ней и
 * растворяется вместе с уходящим слайдом.
 *
 * Розовый круг — Ellipse 28250 (79×79) из макета.
 */

const RING = 79;
const RING_SVG = `<svg width="${RING}" height="${RING}" viewBox="0 0 79 79" fill="none" xmlns="http://www.w3.org/2000/svg">
<circle cx="39.5" cy="39.5" r="33" stroke-width="13" stroke="url(#tap-cue-g)"/>
<defs><linearGradient id="tap-cue-g" x1="20" y1="0" x2="58" y2="79" gradientUnits="userSpaceOnUse">
<stop stop-color="#FF2D5B"/><stop offset="0.548" stop-color="#FF26F1"/><stop offset="1" stop-color="#FF203A"/>
</linearGradient></defs></svg>`;

/**
 * Тайминги, мс: круг появляется → нажатие → удержание → отпускание.
 * Листаем на NAVIGATE — в самой нажатой точке; отпускание с отдачей доигрывает уже уходящий слайд.
 */
const APPEAR = 280;
const HOVER = 140;
const PRESS = 130;
const HOLD = 70;
const RELEASE = 420;
const NAVIGATE = APPEAR + HOVER + PRESS;

const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_PRESS = "cubic-bezier(0.4, 0, 0.6, 1)";
/** пружина с небольшим перелётом — «отдача» */
const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** Круг; left/top — точка касания в локальных px страницы, центрируется отрицательным margin */
function ringElement() {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = RING_SVG;
  Object.assign(el.style, {
    position: "absolute",
    left: "0",
    top: "0",
    width: `${RING}rem`,
    height: `${RING}rem`,
    marginLeft: `${-RING / 2}rem`,
    marginTop: `${-RING / 2}rem`,
    zIndex: "1000",
    pointerEvents: "none",
    willChange: "transform, opacity",
  } satisfies Partial<CSSStyleDeclaration>);
  const svg = el.firstElementChild as SVGElement;
  svg.style.width = svg.style.height = "100%";
  svg.style.display = "block";
  return el;
}

type Box = { left: number; top: number; right: number; bottom: number };

const union = (boxes: Box[]) => {
  const left = Math.min(...boxes.map((r) => r.left));
  const top = Math.min(...boxes.map((r) => r.top));
  const right = Math.max(...boxes.map((r) => r.right));
  const bottom = Math.max(...boxes.map((r) => r.bottom));
  return {
    left,
    top,
    width: right - left,
    height: bottom - top,
    right,
    bottom,
  };
};

/**
 * Видимая часть целей: у каждой — объединение рамок дочерних элементов без декоративных
 * (`aria-hidden`: свечение поля ввода шире самого поля), а если детей нет — сам элемент;
 * у нескольких целей (строка уведомления: текст + действие) — их общая рамка.
 * Круг встаёт в её центр. У строки подсказки во всю ширину чата это иконка + текст.
 */
function contentRect(targets: HTMLElement[]) {
  return union(
    targets.flatMap((el) => {
      const kids = [...el.children]
        .filter((c) => c.getAttribute("aria-hidden") !== "true")
        .map((c) => c.getBoundingClientRect())
        .filter((r) => r.width && r.height);
      return kids.length ? kids : [el.getBoundingClientRect()];
    }),
  );
}

/** Цель уже видна (уведомление на главной проявляется не сразу) */
const visible = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return (
    r.width > 0 && r.height > 0 && Number(getComputedStyle(el).opacity) > 0.5
  );
};

/**
 * Чем показываем касание. Сейчас — курсор «Альфа-Интеллекта» в стиле мультиплеера Figma;
 * розовый круг оставлен в коде (TAP_STYLE = "ring"), но не используется.
 */
const TAP_STYLE: "cursor" | "ring" = "cursor";

/**
 * Курсор «Альфа-Интеллекта» (Figma 7081:128955): пилюля с искрой и именем + стрелка-«дротик».
 * Стрелка всегда под углом к пилюле: справа снизу от неё (остриё вниз-вправо, как в макете)
 * или справа сверху (у верхнего края — остриё вверх-вправо). Остриё — в точке касания.
 */
const CURSOR_NAME = "Альфа-Интеллект";
const CURSOR_GRADIENT = "linear-gradient(90deg, #F03637 0%, #E850A9 100%)";
const CURSOR_SPARK = `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M17.57 12.59C17.26 12.6 16.26 13.05 15.96 13.17C13.16 14.22 11.57 16.67 10.37 19.3C9.99 20.14 9.64 21.04 9.21 21.85C9.08 22.08 8.46 22.05 8.33 21.73C8.17 21.34 8.22 20.82 8.21 20.38C8.12 18.22 8.08 15.38 6.25 13.91L6.22 13.89C4.8 12.54 2.01 12.17 0.24 11.5C-0.05 11.38 -0.07 10.8 0.15 10.6C0.39 10.38 1.04 10.34 1.36 10.22C4.74 9.39 8.03 8.66 10.07 5.48C10.35 5.04 10.92 4.17 11.09 3.7C11.66 2.85 12.06 1.5 12.53 0.58C12.64 0.37 12.76 0.04 13.04 0.01C13.87 -0.08 13.76 0.71 13.78 1.28C13.79 1.83 13.79 2.42 13.85 2.95C13.79 3.82 14.19 5.59 14.5 6.37C15.43 8.76 18.23 9.46 20.42 10.07C20.94 10.22 22.33 10.39 21.93 11.22C21.89 11.31 21.81 11.42 21.73 11.45C20.4 11.92 18.9 12.09 17.57 12.59Z" fill="#fff"/>
</svg>`;
/** Дротик со скруглёнными углами, как в макете: остриё (TIP) смотрит вправо, в SVG с полем 2 под обводку */
const DART_TIP = { x: 35.63, y: 20.24 };
const CURSOR_DART = `<svg width="38" height="39" viewBox="-2 -2 38 39" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M5.71 3.10 L27.92 15.14 Q33.63 18.24 27.76 21.03 L5.87 31.41 Q0.00 34.20 1.87 27.97 L4.56 19.02 Q5.13 17.10 4.56 15.18 L1.87 6.23 Q0.00 0.00 5.71 3.10Z" fill="url(#tap-dart-g)" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
<defs><linearGradient id="tap-dart-g" x1="0" y1="0" x2="0" y2="34" gradientUnits="userSpaceOnUse">
<stop stop-color="#F0567F"/><stop offset="1" stop-color="#E8406A"/></linearGradient></defs></svg>`;
/** Наклон дротика к горизонтали, как в макете */
const DART_ANGLE = 30.85;
/** Пилюля относительно острия (макет): правый край на 37 левее, низ на 9 выше */
const PILL = { w: 224, h: 58, dx: 37, dy: 9 };
/** Поле от края страницы, rem */
const EDGE = 12;

/**
 * Тайминги курсора, мс: проявляется и подлетает сбоку → замирает над целью → нажимает → держит →
 * отпускает → задерживается → гаснет. Листаем в самой нажатой точке.
 */
const C_MOVE = 1150;
const C_SETTLE = 180;
const C_PRESS = 120;
const C_HOLD = 80;
const C_RELEASE = 320;
const C_LINGER = 260;
const C_FADE = 280;
const C_NAVIGATE = C_MOVE + C_SETTLE + C_PRESS;
/** Подлёт сбоку: в основном по горизонтали, с лёгким наклоном по ходу стрелки, rem */
const C_TRAVEL_X = 340;
const C_TRAVEL_Y = 60;
/**
 * Подлёт в духе iOS: трогается бодро и долго, плавно дотормаживает — затухающая
 * экспонента (как decelerationRate у UIScrollView), без перелёта.
 */
const EASE_GLIDE = `linear(${Array.from({ length: 41 }, (_, i) => {
  const t = i / 40;
  return ((1 - Math.exp(-4.6 * t)) / (1 - Math.exp(-4.6))).toFixed(4);
}).join(", ")})`;

/**
 * Как стоит курсор: down — пилюля сверху-слева, остриё вниз-вправо (основной вид);
 * иначе пилюля снизу-слева, остриё вверх-вправо. mirror — у самого левого края пилюля справа.
 */
type CursorPose = { down: boolean; mirror: boolean };

/** Узел курсора: внешний — в точке касания (следит за элементом), внутренний — анимируется */
function cursorElement({ down, mirror }: CursorPose) {
  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  Object.assign(root.style, {
    position: "absolute",
    left: "0",
    top: "0",
    width: "0",
    height: "0",
    zIndex: "1000",
    pointerEvents: "none",
  } satisfies Partial<CSSStyleDeclaration>);

  // всплеск от клика — под остриём
  const ripple = document.createElement("div");
  Object.assign(ripple.style, {
    position: "absolute",
    left: "-18rem",
    top: "-18rem",
    width: "36rem",
    height: "36rem",
    borderRadius: "50%",
    background: CURSOR_GRADIENT,
    opacity: "0",
    willChange: "transform, opacity",
  } satisfies Partial<CSSStyleDeclaration>);

  const body = document.createElement("div");
  Object.assign(body.style, {
    position: "absolute",
    left: "0",
    top: "0",
    transformOrigin: "0 0",
    willChange: "transform, opacity",
    opacity: "0",
    filter: "drop-shadow(0 6rem 14rem rgba(232, 64, 106, 0.28)) drop-shadow(0 2rem 4rem rgba(0, 0, 0, 0.12))",
  } satisfies Partial<CSSStyleDeclaration>);

  // дротик: остриё в (0, 0), повёрнут вокруг острия; зеркальный — отражён по горизонтали
  const arrow = document.createElement("div");
  arrow.innerHTML = CURSOR_DART;
  const angle = down ? DART_ANGLE : -DART_ANGLE;
  Object.assign(arrow.style, {
    position: "absolute",
    left: `${-DART_TIP.x}rem`,
    top: `${-DART_TIP.y}rem`,
    width: "38rem",
    height: "39rem",
    transformOrigin: `${DART_TIP.x}rem ${DART_TIP.y}rem`,
    transform: mirror ? `scaleX(-1) rotate(${angle}deg)` : `rotate(${angle}deg)`,
  } satisfies Partial<CSSStyleDeclaration>);
  const svg = arrow.firstElementChild as SVGElement;
  svg.style.width = svg.style.height = "100%";
  svg.style.display = "block";

  const label = document.createElement("div");
  label.innerHTML = CURSOR_SPARK;
  label.append(document.createTextNode(CURSOR_NAME));
  Object.assign(label.style, {
    position: "absolute",
    ...(down ? { bottom: `${PILL.dy}rem` } : { top: `${PILL.dy}rem` }),
    ...(mirror ? { left: `${PILL.dx}rem` } : { right: `${PILL.dx}rem` }),
    display: "flex",
    alignItems: "center",
    gap: "10rem",
    boxSizing: "border-box",
    height: `${PILL.h}rem`,
    padding: "0 27rem",
    borderRadius: "70rem",
    background: CURSOR_GRADIENT,
    boxShadow: "inset 0 4rem 10rem rgba(255, 255, 255, 0.65), inset 0 -5rem 4rem rgba(223, 254, 85, 0.25)",
    color: "#fff",
    font: "500 16rem/24rem var(--font-ui)",
    letterSpacing: "-0.24rem",
    whiteSpace: "nowrap",
  } satisfies Partial<CSSStyleDeclaration>);
  const spark = label.firstElementChild as SVGElement;
  Object.assign(spark.style, { width: "22rem", height: "22rem", flex: "none", display: "block" });

  body.append(label, arrow);
  root.append(ripple, body);
  return { root, body, ripple };
}

/** Проиграть касание по элементам; промис — когда пора листать */
export function playTap(targets: HTMLElement[]): Promise<void> {
  const page = targets[0]?.closest<HTMLElement>("[data-page-frame]");
  if (!page) return Promise.resolve();
  // Точка касания — центр видимой части элемента в локальных CSS px страницы (до её scale).
  // Пересчитываем каждый кадр: курсор «приклеен» к элементу при смене размера окна/ориентации
  // и если лента под ним сдвигается.
  const point = () => {
    const k = scaleOf(page);
    const a = contentRect(targets);
    const p = page.getBoundingClientRect();
    return {
      x: (a.left + a.width / 2 - p.left) / k,
      y: (a.top + a.height / 2 - p.top) / k,
      a,
      k,
    };
  };

  // элементы проседают к точке касания (строка подсказки шире своего текста);
  // в процентах — не зависит от масштаба, если окно меняют прямо во время нажатия
  const start = point();
  const cx = start.a.left + start.a.width / 2;
  const cy = start.a.top + start.a.height / 2;
  const origins = targets.map((el) => {
    const own = el.getBoundingClientRect();
    return `${((cx - own.left) / own.width) * 100}% ${((cy - own.top) / own.height) * 100}%`;
  });

  const visual = TAP_STYLE === "cursor" ? cursorVisual(page, start.x, start.y) : ringVisual(page);
  let raf = 0;
  const place = () => {
    const { x, y } = point();
    for (const el of visual.nodes) {
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    }
    raf = requestAnimationFrame(place);
  };
  place();
  page.append(...visual.nodes);

  // отдача элементов под пальцем: проседают и темнеют, отпускаются пружиной
  const { pressAt, press, hold, release } = visual;
  targets.forEach((target, i) => {
    const anim = target.animate(
      [
        {
          offset: 0,
          transform: "none",
          filter: "brightness(1)",
          easing: EASE_PRESS,
        },
        {
          offset: press / (press + hold + release),
          transform: "scale(0.96)",
          filter: "brightness(0.78)",
        },
        {
          offset: (press + hold) / (press + hold + release),
          transform: "scale(0.96)",
          filter: "brightness(0.78)",
          easing: SPRING,
        },
        { offset: 1, transform: "none", filter: "brightness(1)" },
      ],
      { duration: press + hold + release, delay: pressAt },
    );
    const prevOrigin = target.style.transformOrigin;
    target.style.transformOrigin = origins[i];
    void anim.finished.then(
      () => (target.style.transformOrigin = prevOrigin),
      () => undefined,
    );
  });

  const cleanup = () => {
    cancelAnimationFrame(raf);
    for (const el of visual.nodes) el.remove();
  };
  void wait(visual.total + 600).then(cleanup);
  return wait(visual.navigate);
}

type TapVisual = {
  nodes: HTMLElement[];
  /** когда начинается нажатие и сколько длятся его фазы — по ним проседает элемент */
  pressAt: number;
  press: number;
  hold: number;
  release: number;
  navigate: number;
  total: number;
};

/** Курсор «Альфа-Интеллекта»: подлетает сбоку к элементу, кликает и пропадает */
function cursorVisual(page: HTMLElement, x: number, y: number): TapVisual {
  // точка касания — в CSS px страницы, а размеры курсора — в rem (дизайн-px макета)
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  x /= rem;
  y /= rem;
  // Пилюля всегда по диагонали от острия: сверху-слева, у верхнего края — снизу-слева;
  // если слева не помещается (цель у самого края) — зеркально, справа.
  const down = y - PILL.dy - PILL.h >= EDGE;
  const mirror = x - PILL.dx - PILL.w < EDGE;
  const { root, body, ripple } = cursorElement({ down, mirror });
  // Подлетаем сбоку — со стороны пилюли (она едет следом), с лёгким наклоном по ходу стрелки
  const fromX = mirror ? C_TRAVEL_X : -C_TRAVEL_X;
  const fromY = down ? -C_TRAVEL_Y : C_TRAVEL_Y;

  const pressAt = C_MOVE + C_SETTLE;
  const released = pressAt + C_PRESS + C_HOLD + C_RELEASE;
  const total = released + C_LINGER + C_FADE;
  const at = (ms: number) => ms / total;
  const pos = (px: number, py: number, s = 1) => `translate(${px}rem, ${py}rem) scale(${s})`;

  body.animate(
    [
      { offset: 0, opacity: 0, transform: pos(fromX, fromY), easing: EASE_GLIDE },
      { offset: at(C_MOVE * 0.16), opacity: 1 },
      { offset: at(C_MOVE), opacity: 1, transform: pos(0, 0) },
      { offset: at(pressAt), opacity: 1, transform: pos(0, 0), easing: EASE_PRESS },
      { offset: at(pressAt + C_PRESS), opacity: 1, transform: pos(0, 0, 0.9) },
      { offset: at(pressAt + C_PRESS + C_HOLD), opacity: 1, transform: pos(0, 0, 0.9), easing: SPRING },
      { offset: at(released), opacity: 1, transform: pos(0, 0) },
      { offset: at(released + C_LINGER), opacity: 1, transform: pos(0, 0), easing: "ease-in" },
      { offset: 1, opacity: 0, transform: pos(fromX * 0.15, fromY * 0.15) },
    ],
    { duration: total, fill: "forwards" },
  );
  ripple.animate(
    [
      { opacity: 0.45, transform: "scale(0.3)" },
      { opacity: 0, transform: "scale(1.5)" },
    ],
    { duration: 520, delay: pressAt + C_PRESS * 0.5, easing: EASE_OUT, fill: "forwards" },
  );

  return {
    nodes: [root],
    pressAt,
    press: C_PRESS,
    hold: C_HOLD,
    release: C_RELEASE,
    navigate: C_NAVIGATE,
    total,
  };
}

/** Прежний розовый круг-«палец» (сейчас не используется, см. TAP_STYLE) */
function ringVisual(page: HTMLElement): TapVisual {
  void page;
  const ring = ringElement();
  // волна от нажатия — копия круга, расходится и гаснет
  const wave = ringElement();
  wave.style.opacity = "0";

  const t1 = APPEAR + HOVER;
  const t2 = t1 + PRESS + HOLD;
  const total = t2 + RELEASE + 260;
  const at = (ms: number) => ms / total;

  ring.animate(
    [
      { offset: 0, opacity: 0, transform: "scale(1.45)", easing: EASE_OUT },
      { offset: at(APPEAR), opacity: 1, transform: "scale(1)" },
      { offset: at(t1), opacity: 1, transform: "scale(1)", easing: EASE_PRESS },
      { offset: at(t1 + PRESS), opacity: 1, transform: "scale(0.78)" },
      { offset: at(t2), opacity: 1, transform: "scale(0.78)", easing: SPRING },
      {
        offset: at(t2 + RELEASE),
        opacity: 1,
        transform: "scale(1)",
        easing: "ease-in",
      },
      { offset: 1, opacity: 0, transform: "scale(1.08)" },
    ],
    { duration: total, fill: "forwards" },
  );
  wave.animate(
    [
      { opacity: 0.55, transform: "scale(0.8)" },
      { opacity: 0, transform: "scale(2)" },
    ],
    {
      duration: 560,
      delay: t1 + PRESS * 0.6,
      easing: EASE_OUT,
      fill: "forwards",
    },
  );

  return { nodes: [wave, ring], pressAt: t1, press: PRESS, hold: HOLD, release: RELEASE, navigate: NAVIGATE, total };
}

let busy = false;

/**
 * Обёртка «Далее» для ведущего (кнопка, клавиши, свайп): если у слайда задан `tap` и элемент
 * на экране, сначала касание, потом `onNext`. Пока касание идёт, повторные нажатия
 * (и «Назад» — через `isTapping`) игнорируются.
 */
export function useTapNext(onNext: () => void, selector?: string) {
  return useCallback(() => {
    if (busy) return;
    const slide = document.querySelector(
      '[aria-roledescription="слайд"][data-active]',
    );
    // селектор может выбрать несколько элементов — круг встанет в центр их общей рамки
    const targets =
      selector && slide
        ? [...slide.querySelectorAll<HTMLElement>(selector)]
        : [];
    if (!targets.length || !targets.every(visible) || reducedMotion()) {
      onNext();
      return;
    }
    busy = true;
    void playTap(targets).then(() => {
      busy = false;
      onNext();
    });
  }, [onNext, selector]);
}

export const isTapping = () => busy;

/**
 * Касание внутри слайда (не перед листанием): когда `when` становится true, над элементом
 * `selector` активного слайда проигрывается клик курсором; возвращает true, когда «нажатие»
 * случилось — например, пора открыть окно. При reduced motion или без элемента — сразу.
 */
export function useTapThen(when: boolean, selector: string) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!when) return;
    let alive = true;
    const finish = () => alive && setDone(true);
    const slide = document.querySelector('[aria-roledescription="слайд"][data-active]');
    const targets = slide ? [...slide.querySelectorAll<HTMLElement>(selector)] : [];
    if (!targets.length || !targets.every(visible) || reducedMotion()) {
      const id = window.setTimeout(finish);
      return () => {
        alive = false;
        clearTimeout(id);
      };
    }
    void playTap(targets).then(finish);
    return () => {
      alive = false;
    };
  }, [when, selector]);
  return done;
}
