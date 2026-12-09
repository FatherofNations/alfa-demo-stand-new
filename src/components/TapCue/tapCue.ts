"use client";

import { useCallback, useEffect, useState } from "react";
import { reducedMotion, scaleOf } from "@/components/motion/reducedMotion";

/**
 * Имитация касания перед сменой слайда (как в промо-роликах Telegram): над элементом
 * появляется розовый круг-«палец», нажимает — элемент проседает, — отпускает с отдачей,
 * и только потом плеер листает дальше.
 *
 * Куда «нажать», задаёт слайд в конфиге сценария (`Slide.tap` — CSS-селектор внутри слайда);
 * в макете это розовый круг Ellipse 28250 (79×79) на кадре. Нет селектора или элемента
 * (например, подсказки ещё не появились) — листаем сразу.
 * Круг живёт внутри страницы 1600×900 (PageFrame), поэтому масштабируется вместе с ней и
 * растворяется вместе с уходящим слайдом.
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

/** Проиграть касание по элементам; промис — когда пора листать */
export function playTap(targets: HTMLElement[]): Promise<void> {
  const page = targets[0]?.closest<HTMLElement>("[data-page-frame]");
  if (!page) return Promise.resolve();
  // Точка касания — центр видимой части элемента в локальных CSS px страницы (до её scale).
  // Пересчитываем каждый кадр: круг «приклеен» к элементу при смене размера окна/ориентации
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

  const ring = ringElement();
  // волна от нажатия — копия круга, расходится и гаснет
  const wave = ringElement();
  wave.style.opacity = "0";
  let raf = 0;
  const place = () => {
    const { x, y } = point();
    for (const el of [ring, wave]) {
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    }
    raf = requestAnimationFrame(place);
  };
  place();
  page.append(wave, ring);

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

  // отдача элементов под пальцем: проседают и темнеют, отпускаются пружиной
  targets.forEach((target, i) => {
    const press = target.animate(
      [
        {
          offset: 0,
          transform: "none",
          filter: "brightness(1)",
          easing: EASE_PRESS,
        },
        {
          offset: PRESS / (PRESS + HOLD + RELEASE),
          transform: "scale(0.96)",
          filter: "brightness(0.78)",
        },
        {
          offset: (PRESS + HOLD) / (PRESS + HOLD + RELEASE),
          transform: "scale(0.96)",
          filter: "brightness(0.78)",
          easing: SPRING,
        },
        { offset: 1, transform: "none", filter: "brightness(1)" },
      ],
      { duration: PRESS + HOLD + RELEASE, delay: t1 },
    );
    const prevOrigin = target.style.transformOrigin;
    target.style.transformOrigin = origins[i];
    void press.finished.then(
      () => (target.style.transformOrigin = prevOrigin),
      () => undefined,
    );
  });

  const cleanup = () => {
    cancelAnimationFrame(raf);
    ring.remove();
    wave.remove();
  };
  void wait(total + 600).then(cleanup);
  return wait(NAVIGATE);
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
 * `selector` активного слайда проигрывается розовый круг; возвращает true, когда «нажатие»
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
