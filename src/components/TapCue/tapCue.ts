"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { reducedMotion, scaleOf } from "@/components/motion/reducedMotion";
import { eyesElement } from "./lottieEyes";
import { CURSOR, FLIGHT_EASE } from "./cursorConfig";
import { arcFrames } from "./cursorMotion";
import { activeScope, expectClick, isRecording, recordedFrames, recordedPath, rectAround } from "./cursorRecord";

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
export function contentRect(targets: HTMLElement[]) {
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
export const visible = (el: HTMLElement) => {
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
export const CURSOR_NAME = "Альфа-Интеллект";
const CURSOR_GRADIENT = "linear-gradient(90deg, #F03637 0%, #E850A9 100%)";
/** Дротик со скруглёнными углами, как в макете: остриё (TIP) смотрит вправо, в SVG с полем 2 под обводку */
const DART_TIP = { x: 35.63, y: 20.24 };
const CURSOR_DART = `<svg width="38" height="39" viewBox="-2 -2 38 39" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M5.71 3.10 L27.92 15.14 Q33.63 18.24 27.76 21.03 L5.87 31.41 Q0.00 34.20 1.87 27.97 L4.56 19.02 Q5.13 17.10 4.56 15.18 L1.87 6.23 Q0.00 0.00 5.71 3.10Z" fill="url(#tap-dart-g)" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
<defs><linearGradient id="tap-dart-g" x1="0" y1="0" x2="0" y2="34" gradientUnits="userSpaceOnUse">
<stop stop-color="#F0567F"/><stop offset="1" stop-color="#E8406A"/></linearGradient></defs></svg>`;
/** Наклон дротика к горизонтали, как в макете */
const DART_ANGLE = 30.85;
/** Пилюля относительно острия (макет): правый край на 37 левее, низ на 9 выше */
export const PILL = { w: 224, h: 58, dx: 37, dy: 9 };
/** Поле от края страницы, rem */
export const EDGE = 12;

/** Тайминги курсора — в cursorConfig.ts (CURSOR); здесь только производные */
const C_FLIGHT_START = CURSOR.appearDelay;
const C_MOVE = CURSOR.flight;
const C_PRESS = CURSOR.press;
const C_HOLD = CURSOR.hold;
const C_RELEASE = CURSOR.release;
const C_LINGER = CURSOR.linger;
const C_FADE = CURSOR.fade;
export const C_TRAVEL_X = CURSOR.travelX;
export const C_TRAVEL_Y = CURSOR.travelY;
const EASE_GLIDE = FLIGHT_EASE;

/**
 * Как стоит курсор: down — пилюля сверху-слева, остриё вниз-вправо (основной вид);
 * иначе пилюля снизу-слева, остриё вверх-вправо. mirror — у самого левого края пилюля справа.
 */
export type CursorPose = { down: boolean; mirror: boolean };

/**
 * Поза для точки (rem страницы). Четыре положения (Figma 7081:188986): курсор на той же стороне,
 * что и элемент. Элемент в левой половине — стрелка слева от пилюли (mirror), в правой — справа;
 * в нижней половине — пилюля над остриём (down), в верхней — под ним. Если пилюля в выбранную
 * сторону не влезает — разворачиваем её обратно.
 */
export function poseAt(W: number, H: number, x: number, y: number): CursorPose {
  return fitPose(W, H, x, y, { down: y > H / 2, mirror: x < W / 2 });
}

/** Пилюля не влезает в выбранную сторону у края страницы — разворачиваем её обратно */
function fitPose(W: number, H: number, x: number, y: number, { down, mirror }: CursorPose): CursorPose {
  if (down && y - PILL.dy - PILL.h < EDGE) down = false;
  if (!down && y + PILL.dy + PILL.h > H - EDGE) down = true;
  if (mirror && x + PILL.dx + PILL.w > W - EDGE) mirror = false;
  if (!mirror && x - PILL.dx - PILL.w < EDGE) mirror = true;
  return { down, mirror };
}

/**
 * Поза для переезда из `from` в (x, y), всё в rem страницы: стрелка смотрит туда, куда курсор едет
 * (снизу вправо-вверх — остриё вправо-вверх, пилюля тянется следом слева-снизу). Почти
 * горизонтальный или вертикальный переезд не трогает соответствующую ось — она остаётся прежней,
 * чтобы курсор не вертелся зря. Без `from` — по положению цели (poseAt).
 */
export function poseToward(W: number, H: number, from: (Point & { pose: CursorPose }) | null, x: number, y: number) {
  if (!from) return poseAt(W, H, x, y);
  const dx = x - from.x;
  const dy = y - from.y;
  const dist = Math.hypot(dx, dy);
  const clear = (d: number) => Math.abs(d) > Math.max(CURSOR.pose.dead, dist * 0.2);
  return fitPose(W, H, x, y, {
    down: clear(dy) ? dy > 0 : from.pose.down,
    mirror: clear(dx) ? dx < 0 : from.pose.mirror,
  });
}

/**
 * Угол стрелки, град. Отражённая стрелка — тот же дротик, повёрнутый на 180° − угол (он почти
 * симметричен), поэтому любую смену позы можно показать поворотом вокруг острия, без отражения.
 */
const angleOf = ({ down, mirror }: CursorPose) => {
  const a = down ? DART_ANGLE : -DART_ANGLE;
  return mirror ? 180 - a : a;
};
const arrowTransform = (pose: CursorPose, angle = angleOf(pose)) => `rotate(${angle}deg)`;
/** Пилюля — по ту сторону острия, куда смотрит стрелка: слева или справа, над ним или под ним */
const labelTransform = ({ down, mirror }: CursorPose) =>
  `translate(${mirror ? `${PILL.dx}rem` : `calc(-100% - ${PILL.dx}rem)`}, ${down ? -(PILL.dy + PILL.h) : PILL.dy}rem)`;

const samePose = (a: CursorPose, b: CursorPose) => a.down === b.down && a.mirror === b.mirror;

/** Левый верхний угол пилюли относительно острия, rem; w — ширина пилюли */
const pillOffset = ({ down, mirror }: CursorPose, w: number) => ({
  x: mirror ? PILL.dx : -(PILL.dx + w),
  y: down ? -(PILL.dy + PILL.h) : PILL.dy,
});

/** Ширина пилюли, rem (узел должен быть в документе) */
export const pillWidth = (label: HTMLElement) => {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  return label.offsetWidth / rem || PILL.w;
};

/**
 * Сменить позу на ходу, не вертя курсор: пилюля с надписью остаётся, где была, и едет к цели
 * как есть, а стрелка гаснет на прежнем углу пилюли и проявляется на новом. Чтобы пилюля не
 * прыгнула, путь начинается не от прежнего острия, а со сдвигом — его и возвращаем (rem, прибавить
 * к начальной точке пути). До delay держится прежний вид.
 */
export function swapPose(
  parts: { arrow: HTMLElement; label: HTMLElement; body: HTMLElement },
  from: CursorPose,
  to: CursorPose,
  delay: number,
  duration: number,
  width: number,
) {
  if (samePose(from, to)) return { x: 0, y: 0 };
  const a = pillOffset(from, width);
  const b = pillOffset(to, width);
  // прежнее остриё относительно нового: там остаётся гаснущая стрелка
  const d = { x: b.x - a.x, y: b.y - a.y };

  for (const el of [parts.arrow, parts.label]) el.getAnimations().forEach((x) => x.cancel());
  parts.body.querySelectorAll("[data-ghost]").forEach((x) => x.remove());
  parts.label.style.transform = labelTransform(to);
  parts.arrow.style.transform = arrowTransform(to);

  const ghost = parts.arrow.cloneNode(true) as HTMLElement;
  ghost.dataset.ghost = "";
  ghost.style.transform = `translate(${d.x}rem, ${d.y}rem) ${arrowTransform(from)}`;
  parts.body.append(ghost);
  const { out, in: fadeIn } = CURSOR.pose;
  void ghost
    .animate([{ opacity: 1 }, { opacity: 0 }], {
      delay,
      duration: duration * out[1],
      easing: "ease-in",
      fill: "both",
    })
    .finished.then(
      () => ghost.remove(),
      () => ghost.remove(),
    );
  parts.arrow.animate([{ opacity: 0 }, { opacity: 1 }], {
    delay: delay + duration * fadeIn[0],
    duration: duration * (fadeIn[1] - fadeIn[0]),
    easing: "ease-out",
    fill: "both",
  });
  return { x: -d.x, y: -d.y };
}

/** Узел курсора: внешний — в точке касания (следит за элементом), внутренний — анимируется */
export function cursorElement({ down, mirror }: CursorPose) {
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
  Object.assign(arrow.style, {
    position: "absolute",
    left: `${-DART_TIP.x}rem`,
    top: `${-DART_TIP.y}rem`,
    width: "38rem",
    height: "39rem",
    transformOrigin: `${DART_TIP.x}rem ${DART_TIP.y}rem`,
    transform: arrowTransform({ down, mirror }),
  } satisfies Partial<CSSStyleDeclaration>);
  const svg = arrow.firstElementChild as SVGElement;
  svg.style.width = svg.style.height = "100%";
  svg.style.display = "block";

  // слева в пилюле — «глаза» Альфа-Интеллекта (Lottie), кадры рисует cursorVisual
  const eyes = eyesElement();
  const label = document.createElement("div");
  // имя (или реплика) и следующая надпись лежат друг на друге; ширину коробки анимирует setLabel()
  const text = document.createElement("span");
  const name = document.createElement("span");
  const phrase = document.createElement("span");
  name.textContent = CURSOR_NAME;
  Object.assign(text.style, { display: "grid", overflow: "hidden" } satisfies Partial<CSSStyleDeclaration>);
  for (const el of [name, phrase]) Object.assign(el.style, { gridArea: "1 / 1", justifySelf: "start" });
  phrase.style.opacity = "0";
  text.append(name, phrase);
  label.append(eyes.svg, text);
  Object.assign(label.style, {
    position: "absolute",
    top: "0",
    left: "0",
    transform: labelTransform({ down, mirror }),
    display: "flex",
    alignItems: "center",
    gap: "8rem",
    boxSizing: "border-box",
    height: `${PILL.h}rem`,
    padding: "0 27rem 0 24rem",
    borderRadius: "70rem",
    background: CURSOR_GRADIENT,
    boxShadow: "inset 0 4rem 10rem rgba(255, 255, 255, 0.65), inset 0 -5rem 4rem rgba(223, 254, 85, 0.25)",
    color: "#fff",
    font: "500 16rem/24rem var(--font-ui)",
    letterSpacing: "-0.24rem",
    whiteSpace: "nowrap",
  } satisfies Partial<CSSStyleDeclaration>);
  Object.assign(eyes.svg.style, { width: "28rem", height: "22rem", flex: "none", display: "block" });

  body.append(label, arrow);
  // travel рисует путь от прошлой точки (сдвиг к нулю), body — проявление и нажатие
  const travel = document.createElement("div");
  Object.assign(travel.style, { position: "absolute", left: "0", top: "0", willChange: "transform" });
  travel.append(ripple, body);
  root.append(travel);
  return { root, travel, body, ripple, arrow, label, text, name, phrase, blinkEyes: eyes.blink };
}

/**
 * Надпись в плашке курсора: имя «Альфа-Интеллект» или реплика — одно из двух, без возврата.
 * Курсор ещё не виден (instant) — просто меняем текст; на экране — плашка плавно перетекает
 * в новую ширину, текст сменяется на ходу. Узел курсора должен быть в документе.
 */
export function setLabel(
  parts: { text: HTMLElement; name: HTMLElement; phrase: HTMLElement },
  words: string,
  delay = 0,
  instant = false,
) {
  if (parts.name.textContent === words) return;
  if (instant) {
    parts.name.textContent = words;
    return;
  }
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  parts.phrase.textContent = words;
  const a = parts.name.offsetWidth / rem;
  const b = parts.phrase.offsetWidth / rem;
  const opt: KeyframeAnimationOptions = { delay, duration: CURSOR.say.morph, fill: "both" };
  const grow = parts.text.animate(
    [{ width: `${a}rem`, easing: "cubic-bezier(0.2, 0, 0, 1)" }, { width: `${b}rem` }],
    opt,
  );
  parts.name.animate([{ opacity: 1 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], opt);
  parts.phrase.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], opt);
  // доиграло — новая надпись становится основной, анимации больше не нужны
  void grow.finished.then(
    () => {
      parts.name.textContent = words;
      parts.phrase.textContent = "";
      for (const el of [parts.text, parts.name, parts.phrase]) el.getAnimations().forEach((x) => x.cancel());
    },
    () => undefined,
  );
}

type Point = { x: number; y: number };
/** Точка курсора (локальные px страницы 1600×900, одинаковые у всех слайдов) и его поза */
export type CursorSpot = Point & { pose: CursorPose };

/**
 * Где курсор в последний раз нажал: следующий клик начинается отсюда, а не «с нуля» сбоку —
 * курсор как будто тот же.
 */
let lastSpot: CursorSpot | null = null;
export const cursorMemory = () => lastSpot;
export const rememberCursor = (spot: CursorSpot) => {
  lastSpot = spot;
};

/**
 * Курсор, оставленный на экране до следующего клика (`keep`): не гаснет, а ждёт. В момент
 * перелистывания он поднимается из страницы в слой поверх всего (иначе гас бы вместе со старым
 * слайдом и моргал); следующий клик подхватывает его и едет от этой точки.
 */
let kept: {
  root: HTMLElement;
  spot: CursorSpot;
  timer: number;
  /** До какого момента курсор ещё полностью виден (после — гаснет); keep — бесконечно */
  until: number;
  /** Когда нажал (performance.now) — следующий клик не раньше CURSOR.between */
  pressed: number;
} | null = null;
/** Сколько оставленный курсор ждёт следующего клика, потом гаснет сам */
const KEPT_TIMEOUT = 12000;

export function dropKeptCursor() {
  if (!kept) return;
  clearTimeout(kept.timer);
  kept.root.remove();
  kept = null;
}

/**
 * Оставленный курсор долго ждёт следующего клика (слайд сам перелистнётся через `ms`) —
 * не висеть неподвижно: вскоре гаснет и проявляется в той же точке незадолго до клика.
 * Возвращает отмену (сразу показывает курсор обратно).
 */
export function restKeptCursor(ms: number) {
  const SHOW_BEFORE = 700;
  const HIDE_AFTER = 400;
  // короткое ожидание (меньше ~1.5 с в тени) — не мигаем
  if (!kept || ms < SHOW_BEFORE + HIDE_AFTER + 1500) return () => {};
  const { root } = kept;
  const opts = { fill: "forwards" as const, easing: "ease-in-out" };
  const hide = root.animate([{ opacity: 1 }, { opacity: 0 }], { ...opts, duration: 250, delay: HIDE_AFTER });
  let show: Animation | undefined;
  const timer = window.setTimeout(() => {
    show = root.animate([{ opacity: 0 }, { opacity: 1 }], { ...opts, duration: 300 });
    show.onfinish = () => {
      hide.cancel();
      show?.cancel();
    };
  }, ms - SHOW_BEFORE);
  return () => {
    clearTimeout(timer);
    hide.cancel();
    show?.cancel();
  };
}

/**
 * Оставленный курсор прячется до следующего клика: гаснет вскоре после входа на слайд,
 * `show()` — плавно проявляется в той же точке перед подлётом к цели.
 */
export function hideKeptCursor() {
  if (!kept) return null;
  const { root } = kept;
  const opts = { fill: "forwards" as const, easing: "ease-in-out" };
  const hide = root.animate([{ opacity: 1 }, { opacity: 0 }], { ...opts, duration: 250, delay: 400 });
  let show: Animation | undefined;
  return {
    show() {
      if (show) return;
      const from = getComputedStyle(root).opacity;
      show = root.animate([{ opacity: from }, { opacity: 1 }], { ...opts, duration: 300 });
      show.onfinish = () => {
        hide.cancel();
        show?.cancel();
      };
    },
    cancel() {
      hide.cancel();
      show?.cancel();
    },
  };
}

/** Оставленный курсор одним плавным движением съезжает на `dy` px страницы (вниз — плюс) */
export function nudgeKeptCursor(dy: number, duration = 700) {
  if (!kept) return;
  const { root } = kept;
  if (!root.isConnected) return;
  const k = parseFloat(root.style.transform.match(/scale\(([^)]+)\)/)?.[1] ?? "1") || 1;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  const y = parseFloat(root.style.top) + dy * rem * k;
  root.animate([{ top: root.style.top }, { top: `${y}px` }], { duration, easing: "cubic-bezier(0.32, 0.72, 0, 1)" });
  root.style.top = `${y}px`;
  const spot = { ...kept.spot, y: kept.spot.y + dy * rem };
  kept.spot = spot;
  rememberCursor(spot);
}

/** Курсор из страницы — в фиксированный слой поверх плеера, в той же точке экрана */
function liftCursor(root: HTMLElement, page: HTMLElement) {
  const k = scaleOf(page);
  const p = page.getBoundingClientRect();
  const x = p.left + parseFloat(root.style.left) * k;
  const y = p.top + parseFloat(root.style.top) * k;
  Object.assign(root.style, {
    position: "fixed",
    left: `${x}px`,
    top: `${y}px`,
    transform: `scale(${k})`,
    transformOrigin: "0 0",
  } satisfies Partial<CSSStyleDeclaration>);
  document.body.append(root);
}

/**
 * Оставленный курсор (keep) мешает открывшемуся окну — отъехать в сторону: вбок от `avoid`,
 * чтобы ни стрелка, ни пилюля не лежали на его тексте. Следующий клик поедет уже отсюда.
 * Курсор не мешает — ничего не делает.
 */
export function parkKeptCursor(avoid: HTMLElement, gap = 24) {
  if (!kept) return;
  const { root } = kept;
  const page = avoid.closest<HTMLElement>("[data-page-frame]");
  if (!page || !root.isConnected) return;
  const k = scaleOf(page);
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  // рамка курсора целиком (стрелка + пилюля) и окна — экранные px
  const parts = [...root.querySelectorAll("*")].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height);
  if (!parts.length) return;
  const c = {
    left: Math.min(...parts.map((r) => r.left)),
    right: Math.max(...parts.map((r) => r.right)),
    top: Math.min(...parts.map((r) => r.top)),
    bottom: Math.max(...parts.map((r) => r.bottom)),
  };
  const a = avoid.getBoundingClientRect();
  if (c.right < a.left || c.left > a.right || c.bottom < a.top || c.top > a.bottom) return;
  const pad = gap * rem * k;
  const p = page.getBoundingClientRect();
  // влево от окна, если там хватает места, иначе вправо; по высоте — не выше и не ниже окна
  const toLeft = a.left - pad - (c.right - c.left) >= p.left;
  const dx = toLeft ? a.left - pad - c.right : a.right + pad - c.left;
  const dy = Math.min(Math.max(c.top, a.top), a.bottom - (c.bottom - c.top)) - c.top;
  const x = parseFloat(root.style.left) + dx;
  const y = parseFloat(root.style.top) + dy;
  root.animate(
    [{ left: root.style.left, top: root.style.top }, { left: `${x}px`, top: `${y}px` }],
    { duration: CURSOR.flight, easing: "linear" },
  );
  root.style.left = `${x}px`;
  root.style.top = `${y}px`;
  const spot = { ...kept.spot, x: kept.spot.x + dx / k, y: kept.spot.y + dy / k };
  kept.spot = spot;
  rememberCursor(spot);
}

/** Проиграть касание по элементам; промис — когда пора листать */
export function playTap(
  targets: HTMLElement[],
  {
    keep = false,
    key,
    words,
  }: {
    keep?: boolean;
    /** ключ записанного пути (cursorRecord) */
    key?: string;
    /** реплика курсора перед нажатием */
    words?: string;
  } = {},
): Promise<void> {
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

  // Продолжаем тот же курсор: от оставленного на экране — без проявления, иначе от последней
  // точки. Поза — по направлению переезда, разворачивается на ходу.
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  const previous = kept?.spot ?? lastSpot;
  const pose = poseToward(
    page.offsetWidth / rem,
    page.offsetHeight / rem,
    previous && { x: previous.x / rem, y: previous.y / rem, pose: previous.pose },
    start.x / rem,
    start.y / rem,
  );
  // ещё не начавший гаснуть курсор продолжает путь сам, без второго проявления
  const continued = !!kept && performance.now() < kept.until;
  // постоял после прошлого клика — и только потом к следующему
  const pause = continued && kept ? Math.max(0, CURSOR.between - (performance.now() - kept.pressed)) : 0;
  if (continued) dropKeptCursor();
  else if (kept) {
    // уже гаснет — пусть догаснет сам, новый курсор проявится из той же точки
    kept = null;
  }
  const visual =
    TAP_STYLE === "cursor"
      ? cursorVisual(page, start.x, start.y, {
          from: previous ?? undefined,
          visible: continued,
          delay: pause,
          keep,
          pose,
          words,
          path: key ? { key, box: rectAround(page, start.a, start) } : undefined,
        })
      : ringVisual(page);
  // запись могла кликнуть не в центр — следующий переезд начнётся оттуда, где остриё встало
  const endOff = visual.end ?? { x: 0, y: 0 };
  rememberCursor({ x: start.x + endOff.x, y: start.y + endOff.y, pose });
  let raf = 0;
  const t0 = performance.now();
  const place = () => {
    const { x, y } = point();
    for (const el of visual.nodes) {
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    }
    visual.tick?.(performance.now() - t0);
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
  if (TAP_STYLE === "cursor") {
    // Перед перелистыванием курсор поднимается над слайдами — не гаснет вместе со старым:
    // либо дожидается следующего клика (keep), либо спокойно гаснет на месте.
    void wait(visual.navigate).then(() => {
      cancelAnimationFrame(raf);
      const root = visual.nodes[0];
      if (!root.isConnected) return;
      const spot = { x: parseFloat(root.style.left) + endOff.x, y: parseFloat(root.style.top) + endOff.y, pose };
      rememberCursor(spot);
      liftCursor(root, page);
      const until = performance.now() + (visual.total - visual.navigate);
      const eyes = () => {
        const now = performance.now();
        visual.tick?.(now - t0);
        if (now < until && root.isConnected) requestAnimationFrame(eyes);
      };
      requestAnimationFrame(eyes);
      // после клика курсор ждёт следующего: keep — до KEPT_TIMEOUT, иначе пока не погас сам
      const gone = keep ? KEPT_TIMEOUT : visual.total - visual.navigate + 100;
      const fadeAt = keep ? Infinity : performance.now() + visual.total - visual.navigate - C_FADE;
      const timer = window.setTimeout(() => {
        if (kept?.root === root) dropKeptCursor();
        else root.remove();
      }, gone);
      dropKeptCursor();
      kept = { root, spot, timer, until: fadeAt, pressed: performance.now() };
    });
  } else {
    void wait(visual.total + 600).then(cleanup);
  }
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
  /** покадровая анимация внутри курсора; ms — с момента появления */
  tick?: (ms: number) => void;
  /** Где остриё остановилось относительно точки цели, px страницы (запись кликала не в центр) */
  end?: { x: number; y: number };
};

/** Курсор «Альфа-Интеллекта»: подлетает к элементу (по дуге от прошлой точки или сбоку), кликает и пропадает */
export function cursorVisual(
  page: HTMLElement,
  x: number,
  y: number,
  {
    from,
    visible = false,
    delay = 0,
    keep = false,
    pose: given,
    hold = C_HOLD,
    path,
    words,
  }: {
    /** Откуда ехать (локальные px страницы) и в какой позе курсор был; нет — подлёт сбоку */
    from?: CursorSpot;
    /** Курсор уже на экране: без проявления */
    visible?: boolean;
    /** Курсор уже на экране: сколько ещё постоять перед переездом, мс */
    delay?: number;
    /** Не гаснуть после клика — следующий клик продолжит этот курсор */
    keep?: boolean;
    /** Поза у цели; по умолчанию — по направлению от from (poseToward) */
    pose?: CursorPose;
    /** Сколько держать нажатым, мс (перетаскивание — дольше обычного клика) */
    hold?: number;
    /** Реплика: долетев, курсор «говорит» её, жмёт и потом сворачивает плашку (CURSOR.say) */
    words?: string;
    /**
     * Записанный путь (cursorRecord): ключ клика и рамка цели в дизайн-px относительно (x, y).
     * Есть запись — курсор едет по ней, нет — по-старому.
     */
    path?: { key: string; box: { left: number; top: number; width: number; height: number } };
  } = {},
): TapVisual {
  // точка касания — в CSS px страницы, а размеры курсора — в rem (дизайн-px макета)
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
  x /= rem;
  y /= rem;
  const W = page.offsetWidth / rem;
  const H = page.offsetHeight / rem;
  const pose = given ?? poseToward(W, H, from ? { x: from.x / rem, y: from.y / rem, pose: from.pose } : null, x, y);
  const { root, travel, body, ripple, arrow, label, text, name, phrase, blinkEyes } = cursorElement(pose);
  /** Ширина пилюли — по настоящему тексту: на миг кладём курсор на страницу */
  const measure = () => {
    page.append(root);
    const w = pillWidth(label);
    root.remove();
    return w;
  };

  const flightStart = visible ? delay : C_FLIGHT_START;
  const pressAt = flightStart + C_MOVE + CURSOR.settle;
  const released = pressAt + C_PRESS + hold + C_RELEASE;
  // с репликой курсор не гаснет, пока плашка не свернулась обратно
  const linger = words ? Math.max(C_LINGER, CURSOR.say.tail - (C_PRESS + hold + C_RELEASE) + CURSOR.say.morph) : C_LINGER;
  const total = keep ? released : released + linger + C_FADE;
  if (words) {
    // с репликой в плашке сразу фраза — без имени и без возврата к нему
    setLabel({ text, name, phrase }, words, 0, true);
  }
  const shown = visible ? 1 : 0;
  const at = (ms: number) => ms / total;

  // Путь: от прошлой точки — по дуге, выгнутой к центру страницы; иначе подлёт сбоку,
  // со стороны пилюли (она едет следом)
  const flight: KeyframeAnimationOptions = { delay: flightStart, duration: C_MOVE, fill: "both" };
  const recorded = path ? recordedPath(path.key) : null;
  // сменилось направление — пилюля остаётся на месте, стрелка перетекает на другой её угол
  const shiftFrom = () =>
    from && !samePose(from.pose, pose)
      ? swapPose({ arrow, label, body }, from.pose, pose, flightStart, C_MOVE * CURSOR.pose.turn, measure())
      : { x: 0, y: 0 };
  const shift = recorded ? shiftFrom() : null;
  const replay =
    recorded && path && shift
      ? recordedFrames(recorded, from ? { x: from.x / rem - x + shift.x, y: from.y / rem - y + shift.y } : null, path.box, "rem")
      : null;
  let end = { x: 0, y: 0 };
  if (replay) {
    // по записи руки: тот же разгон и торможение, конец — в ту же точку цели, что при записи
    travel.animate(replay.frames, flight);
    end = replay.end;
  } else if (from) {
    // сменилось направление — пилюля остаётся на месте, стрелка перетекает на другой её угол
    const s = shift ?? shiftFrom();
    const fx = from.x / rem - x + s.x;
    const fy = from.y / rem - y + s.y;
    travel.animate(arcFrames(fx, fy, { x: W / 2 - x, y: H / 2 - y }, "rem"), flight);
  } else {
    const fx = pose.mirror ? C_TRAVEL_X : -C_TRAVEL_X;
    const fy = pose.down ? -C_TRAVEL_Y : C_TRAVEL_Y;
    travel.animate(
      [{ transform: `translate(${fx}rem, ${fy}rem)` }, { transform: "translate(0, 0)" }],
      { ...flight, easing: EASE_GLIDE },
    );
  }

  const scale = (s: number) => `scale(${s})`;
  body.animate(
    [
      { offset: 0, opacity: shown, transform: scale(1) },
      { offset: at(flightStart), opacity: shown },
      { offset: at(flightStart + C_MOVE * CURSOR.fadeInPart), opacity: 1 },
      { offset: at(pressAt), opacity: 1, transform: scale(1), easing: EASE_PRESS },
      { offset: at(pressAt + C_PRESS), opacity: 1, transform: scale(CURSOR.pressScale) },
      { offset: at(pressAt + C_PRESS + hold), opacity: 1, transform: scale(CURSOR.pressScale), easing: "linear" },
      { offset: at(released), opacity: 1, transform: scale(1) },
      ...(keep
        ? []
        : [
            { offset: at(released + linger), opacity: 1, transform: scale(1), easing: "ease-in" },
            // гаснет на месте: при памяти позиции следующий клик начнётся отсюда же
            { offset: 1, opacity: 0, transform: scale(1) },
          ]),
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

  // Глаза — Idle-Blink (моргают и дышат) по общим часам: у всех курсоров одна фаза, поэтому
  // курсор, продолжающий путь с прошлого слайда, не начинает моргание заново
  const tick = () => blinkEyes(performance.now());
  tick();

  return {
    nodes: [root],
    tick,
    end: { x: end.x * rem, y: end.y * rem },
    pressAt,
    press: C_PRESS,
    hold,
    release: C_RELEASE,
    navigate: pressAt + C_PRESS,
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
/** Активный слайд ещё проигрывает вход (см. SlideViewport) */
let animating = false;
const lockListeners = new Set<() => void>();
const emitLock = () => lockListeners.forEach((listener) => listener());
const subscribeLock = (listener: () => void) => {
  lockListeners.add(listener);
  return () => void lockListeners.delete(listener);
};

function setBusy(value: boolean) {
  busy = value;
  emitLock();
}

/** SlideViewport сообщает, идут ли ещё анимации входа активного слайда */
export function setSlideAnimating(value: boolean) {
  if (animating === value) return;
  animating = value;
  emitLock();
}

/** «Далее» недоступно: идёт имитация клика или слайд ещё не доиграл анимацию */
export const isNavLocked = () => busy || animating;

/** То же для кнопки: перерисовка, когда блокировка снимается */
export function useNavLocked() {
  return useSyncExternalStore(subscribeLock, isNavLocked, () => false);
}

/**
 * Обёртка «Далее» для ведущего (кнопка, клавиши, свайп): если у слайда задан `tap` и элемент
 * на экране, сначала касание, потом `onNext`. Пока касание идёт или слайд доигрывает
 * анимацию, «Далее» игнорируется; «Назад» — только во время касания (`isTapping`).
 */
export function useTapNext(
  onNext: () => void,
  selector?: string,
  /** Не прятать курсор после клика: следующий слайд сам продолжит кликать (auto + tap) */
  keep = false,
  /** Реплика курсора перед этим кликом */
  words?: string,
) {
  // Режим записи: курсора нет — листает клик ведущего по самой цели, путь мыши сохраняется
  useEffect(() => {
    if (!isRecording() || !selector) return;
    const targets = () => {
      const slide = document.querySelector('[aria-roledescription="слайд"][data-active]');
      return slide ? [...slide.querySelectorAll<HTMLElement>(selector)] : [];
    };
    return expectClick(
      () => `${activeScope()}#next`,
      targets,
      () => {
        if (!isNavLocked()) onNext();
      },
      false,
      // та же рамка, в которую целится показ (playTap) — точка клика в ней совпадёт
      () => {
        const list = targets();
        return list.length ? contentRect(list) : null;
      },
    );
  }, [selector, onNext]);

  return useCallback(() => {
    if (isNavLocked()) return;
    if (isRecording()) {
      onNext();
      return;
    }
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
    setBusy(true);
    void playTap(targets, { keep, key: `${activeScope()}#next`, words }).then(() => {
      setBusy(false);
      onNext();
    });
  }, [onNext, selector, keep, words]);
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
    const key = `${activeScope()}#then`;
    if (isRecording() && targets.length) {
      const cancel = expectClick(key, () => targets, finish, true, () => contentRect(targets));
      return () => {
        alive = false;
        cancel();
      };
    }
    if (!targets.length || !targets.every(visible) || reducedMotion()) {
      const id = window.setTimeout(finish);
      return () => {
        alive = false;
        clearTimeout(id);
      };
    }
    void playTap(targets, { key }).then(finish);
    return () => {
      alive = false;
    };
  }, [when, selector]);
  return done;
}
