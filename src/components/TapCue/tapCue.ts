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

/** Курсор: стрелка + плашка с именем, остриё стрелки — в точке касания */
const CURSOR_NAME = "Альфа-Интеллект";
const CURSOR_GRADIENT = "linear-gradient(135deg, #FF2D5B 0%, #FF26F1 55%, #FF203A 100%)";
const CURSOR_SVG = `<svg width="22" height="24" viewBox="0 0 22 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M2.2 1.6 19.4 9.4c.9.4.8 1.7-.2 2l-6.9 2.1c-.4.1-.7.4-.8.8L9.6 21.1c-.3 1-1.6 1.1-2 .2L.6 3.6C.2 2.7 1.3 1.2 2.2 1.6Z" fill="url(#tap-cursor-g)" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>
<defs><linearGradient id="tap-cursor-g" x1="1" y1="1" x2="18" y2="20" gradientUnits="userSpaceOnUse">
<stop stop-color="#FF2D5B"/><stop offset="0.55" stop-color="#FF26F1"/><stop offset="1" stop-color="#FF203A"/>
</linearGradient></defs></svg>`;

/**
 * Тайминги курсора, мс: сразу проявляется и подлетает → замирает над целью → нажимает → держит → отпускает →
 * задерживается → гаснет. Листаем в самой нажатой точке, как и с кругом.
 */
const C_MOVE = 720;
const C_SETTLE = 160;
const C_PRESS = 120;
const C_HOLD = 80;
const C_RELEASE = 320;
const C_LINGER = 260;
const C_FADE = 260;
const C_NAVIGATE = C_MOVE + C_SETTLE + C_PRESS;
/** откуда подлетает курсор — смещение от точки касания, px страницы */
const C_TRAVEL = 120;
/** подлёт: быстро трогается и заметно тормозит к концу, как живая рука */
const EASE_GLIDE = "cubic-bezier(0.16, 1, 0.3, 1)";

/**
 * Где стоит плашка с именем относительно острия, rem: угол плашки, ближний к острию,
 * в точке (x, y); left/up — плашка растёт влево/вверх от этой точки
 */
type LabelPlace = { x: number; y: number; left: boolean; up: boolean };

/** Узел курсора: внешний — в точке касания (следит за элементом), внутренний — анимируется */
function cursorElement(place: LabelPlace) {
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

  // всплеск от клика — под стрелкой, по центру острия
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
    filter: "drop-shadow(0 2rem 6rem rgba(0, 0, 0, 0.22))",
  } satisfies Partial<CSSStyleDeclaration>);

  const arrow = document.createElement("div");
  arrow.innerHTML = CURSOR_SVG;
  Object.assign(arrow.style, {
    position: "absolute",
    // остриё стрелки в SVG — примерно (1, 1)
    left: "-1.5rem",
    top: "-1.5rem",
    width: "22rem",
    height: "24rem",
    // поворачиваем вокруг острия
    transformOrigin: "1.5rem 1.5rem",
  } satisfies Partial<CSSStyleDeclaration>);
  const svg = arrow.firstElementChild as SVGElement;
  svg.style.width = svg.style.height = "100%";
  svg.style.display = "block";

  const label = document.createElement("div");
  label.textContent = CURSOR_NAME;
  Object.assign(label.style, {
    position: "absolute",
    ...(place.up ? { bottom: `${-place.y}rem` } : { top: `${place.y}rem` }),
    ...(place.left ? { right: `${-place.x}rem` } : { left: `${place.x}rem` }),
    padding: "5rem 12rem 6rem",
    borderRadius: "999rem",
    background: CURSOR_GRADIENT,
    border: "1.5rem solid #fff",
    color: "#fff",
    font: "500 14rem/18rem var(--font-ui)",
    letterSpacing: "0.1rem",
    whiteSpace: "nowrap",
  } satisfies Partial<CSSStyleDeclaration>);

  body.append(arrow, label);
  root.append(ripple, body);
  return { root, body, ripple, arrow };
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

/** Курсор «Альфа-Интеллекта»: подлетает к элементу, кликает и пропадает */
function cursorVisual(page: HTMLElement, x: number, y: number): TapVisual {
  // точка касания — в CSS px страницы, а размеры курсора — в rem (дизайн-px макета)
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  x /= rem;
  y /= rem;
  const w = page.offsetWidth / rem || 1600;
  const h = page.offsetHeight / rem || 900;
  // подлетаем со стороны центра страницы — курсор не выезжает из-за края
  const vx = w / 2 - x;
  const vy = h / 2 - y;
  const len = Math.hypot(vx, vy);
  const [dx, dy] = len < 40 ? [0.6, 0.8] : [vx / len, vy / len];
  const fromX = dx * C_TRAVEL;
  const fromY = dy * C_TRAVEL;
  // Когда тянемся вниз (кнопка у нижнего края — подлёт сверху), стрелка разворачивается
  // остриём по ходу движения; в покое остриё смотрит вверх-влево (−135°), и при подлёте
  // снизу курсор остаётся привычным, как в Figma.
  const turned = fromY < 0;
  const tip = turned ? Math.atan2(-fromY, -fromX) : (-3 * Math.PI) / 4;
  // Плашка всегда у основания стрелки — с противоположной от острия стороны.
  const bx = -Math.cos(tip);
  const by = -Math.sin(tip);
  const place: LabelPlace = { x: bx * 20, y: by * 28, left: bx < 0, up: by < 0 };
  // Неповёрнутый курсор у правого края / у нижнего (панель ассистента) — плашку внутрь страницы
  if (!turned && x > w - 220) place.left = true;
  if (!turned && y > h - 90) Object.assign(place, { up: true, y: -8 });
  const { root, body, ripple, arrow } = cursorElement(place);
  if (turned) arrow.style.transform = `rotate(${(tip * 180) / Math.PI + 135}deg)`;

  const pressAt = C_MOVE + C_SETTLE;
  const released = pressAt + C_PRESS + C_HOLD + C_RELEASE;
  const total = released + C_LINGER + C_FADE;
  const at = (ms: number) => ms / total;
  const pos = (px: number, py: number, s = 1) => `translate(${px}rem, ${py}rem) scale(${s})`;

  body.animate(
    [
      { offset: 0, opacity: 0, transform: pos(fromX, fromY), easing: EASE_GLIDE },
      { offset: at(C_MOVE * 0.18), opacity: 1 },
      { offset: at(C_MOVE), opacity: 1, transform: pos(0, 0) },
      { offset: at(pressAt), opacity: 1, transform: pos(0, 0), easing: EASE_PRESS },
      { offset: at(pressAt + C_PRESS), opacity: 1, transform: pos(0, 0, 0.86) },
      { offset: at(pressAt + C_PRESS + C_HOLD), opacity: 1, transform: pos(0, 0, 0.86), easing: SPRING },
      { offset: at(released), opacity: 1, transform: pos(0, 0) },
      { offset: at(released + C_LINGER), opacity: 1, transform: pos(0, 0), easing: "ease-in" },
      { offset: 1, opacity: 0, transform: pos(fromX * 0.25, fromY * 0.25) },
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
