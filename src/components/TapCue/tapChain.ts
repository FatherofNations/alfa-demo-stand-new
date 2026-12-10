"use client";

import { scaleOf } from "@/components/motion/reducedMotion";
import { IDLE_TO_LOGO, LOGO_TO_IDLE, durationOf } from "./lottieEyes";
import { CURSOR, FLIGHT_EASE, PRESS_EASE, SPRING_EASE } from "./cursorConfig";
import { arcFrames } from "./cursorMotion";
import {
  EYES_MERGE,
  EYES_OPEN_SPEED,
  contentRect,
  cursorElement,
  cursorMemory,
  dropKeptCursor,
  morphPose,
  poseAt,
  rememberCursor,
  visible,
  type CursorPose,
} from "./tapCue";

/**
 * Несколько кликов одним курсором «Альфа-Интеллекта», не исчезая между ними: подлетает к первой
 * цели и сразу жмёт, остаётся на месте, пока не появится следующая цель (например, раскрывается
 * окно), плавно переезжает к ней, жмёт — и только после последнего клика гаснет.
 * Переезд — WAAPI-анимация transform (на композиторе, без рывков); к цели летим, только когда она
 * перестала двигаться. Тайминги и кривые — в cursorConfig.ts.
 */
export type TapStep = {
  /** Куда нажать; функция — цель может появиться только к этому шагу */
  targets: () => HTMLElement[];
  /** В самой нажатой точке */
  onPress?: () => void;
};

const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Элементы под курсором проседают и темнеют, отпускаются пружиной */
function pressTargets(targets: HTMLElement[]) {
  const total = CURSOR.press + CURSOR.hold + CURSOR.release;
  for (const target of targets) {
    target.animate(
      [
        { offset: 0, transform: "none", filter: "brightness(1)", easing: PRESS_EASE },
        { offset: CURSOR.press / total, transform: "scale(0.96)", filter: "brightness(0.78)" },
        { offset: (CURSOR.press + CURSOR.hold) / total, transform: "scale(0.96)", filter: "brightness(0.78)", easing: SPRING_EASE },
        { offset: 1, transform: "none", filter: "brightness(1)" },
      ],
      { duration: total },
    );
  }
}

/** Промис — когда случилось последнее нажатие (пора листать) */
export function playTapChain(
  steps: TapStep[],
  signal?: AbortSignal,
  /** pauses[i] — сколько курсор стоит после i-го клика (по умолчанию CURSOR.chain.gap) */
  { pauses = [] }: { pauses?: number[] } = {},
): Promise<void> {
  const first = steps[0]?.targets() ?? [];
  const page = first[0]?.closest<HTMLElement>("[data-page-frame]");
  if (!page || !steps.length) {
    steps.forEach((step) => step.onPress?.());
    return Promise.resolve();
  }
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;

  /** Центр видимой части целей в локальных px страницы (до её scale) */
  const anchor = (targets: HTMLElement[]) => {
    const k = scaleOf(page);
    const a = contentRect(targets);
    const p = page.getBoundingClientRect();
    return { x: (a.left + a.width / 2 - p.left) / k, y: (a.top + a.height / 2 - p.top) / k };
  };

  // Поза — по каждой цели, как у одиночного клика (см. poseAt): вверх-вниз курсор переворачивается
  // на лету, а на другую сторону экрана — гаснет и подлетает заново
  const W = page.offsetWidth / rem;
  const H = page.offsetHeight / rem;
  const poseOf = (p: { x: number; y: number }) => poseAt(W, H, p.x / rem, p.y / rem);
  const start = anchor(first);
  let pose: CursorPose = poseOf(start);
  // первый подлёт — от места, где курсор был в прошлый раз (если он был на той же стороне)
  const memory = cursorMemory();
  if (memory && memory.pose.down !== pose.down && memory.pose.mirror === pose.mirror) pose = memory.pose;
  let parts = cursorElement(pose);
  const { root } = parts;
  root.dataset.cueBusy = "";
  dropKeptCursor();
  page.append(root);

  // Глаза: раскрываются из искры на подлёте, к каждому нажатию сливаются обратно в искру
  const openFor = durationOf(LOGO_TO_IDLE) / EYES_OPEN_SPEED;
  const mergeLead = (EYES_MERGE / IDLE_TO_LOGO.fr) * 1000;
  let openedAt = performance.now();
  let pressAt = Infinity;
  let alive = true;
  const eyes = () => {
    if (!alive) return;
    const now = performance.now();
    if (now < pressAt - mergeLead) {
      const ms = Math.min(now - openedAt, openFor) * EYES_OPEN_SPEED;
      parts.drawEyes(LOGO_TO_IDLE, (Math.max(0, ms) / 1000) * LOGO_TO_IDLE.fr);
    } else {
      const ms = Math.min(now - (pressAt - mergeLead), durationOf(IDLE_TO_LOGO));
      parts.drawEyes(IDLE_TO_LOGO, (ms / 1000) * IDLE_TO_LOGO.fr);
    }
    requestAnimationFrame(eyes);
  };

  const stop = () => {
    alive = false;
    root.remove();
  };

  const place = (p: { x: number; y: number }) => {
    root.style.left = `${p.x}px`;
    root.style.top = `${p.y}px`;
  };

  /** Ждём, пока цели видны и стоят на месте несколько кадров подряд */
  const settled = async (step: TapStep) => {
    let last: { x: number; y: number } | null = null;
    let still = 0;
    while (!signal?.aborted) {
      await frame();
      const targets = step.targets();
      if (!targets.length || !targets.every(visible)) {
        still = 0;
        continue;
      }
      const p = anchor(targets);
      still = last && Math.hypot(p.x - last.x, p.y - last.y) < 0.5 ? still + 1 : 0;
      last = p;
      if (still >= CURSOR.chain.stableFrames) return { targets, p };
    }
    return null;
  };

  const press = CURSOR.press + CURSOR.hold + CURSOR.release;

  const run = async (done: () => void) => {
    let at = start;
    requestAnimationFrame(eyes);
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      // и к первой цели летим, когда она встала (камера могла ещё доезжать)
      const found = await settled(step);
      if (!found || signal?.aborted) return;
      const { targets, p } = found;
      // якорь переносим в новую цель, путь рисуем сдвигом от прежней точки к нулю
      const target = poseOf(p);
      let origin: { x: number; y: number; pose: CursorPose } | null = i === 0 ? memory : { ...at, pose };
      let delay = i === 0 ? CURSOR.appearDelay : 0;
      let appear = i === 0;
      if (origin && origin.pose.mirror !== target.mirror) {
        // цель на другой стороне: гаснем на месте и подлетаем к ней сбоку
        if (i > 0) {
          await parts.body
            .animate([{ opacity: 1 }, { opacity: 0 }], { duration: CURSOR.pose.sideFade, easing: "ease-in", fill: "forwards" })
            .finished.catch(() => undefined);
          if (signal?.aborted) return;
          appear = true;
          delay = 0;
        }
        origin = null;
      }
      if (target.down !== pose.down || target.mirror !== pose.mirror) {
        if (!origin) {
          // новая сторона — новый курсор в нужной позе
          const next = cursorElement(target);
          root.replaceChildren(...next.root.childNodes);
          parts = { ...next, root };
          openedAt = performance.now();
        }
      }
      const flight = i === 0 ? CURSOR.flight : CURSOR.chain.flight;
      const timing: KeyframeAnimationOptions = { duration: flight, delay, fill: "both" };
      const path = origin
        ? parts.travel.animate(
            arcFrames(origin.x - p.x, origin.y - p.y, { x: (W / 2) * rem - p.x, y: (H / 2) * rem - p.y }, "px"),
            timing,
          )
        : parts.travel.animate(
            [
              { transform: `translate(${(target.mirror ? 1 : -1) * CURSOR.travelX}rem, ${(target.down ? -1 : 1) * CURSOR.travelY}rem)` },
              { transform: "translate(0, 0)" },
            ],
            { ...timing, easing: FLIGHT_EASE },
          );
      if (origin && origin.pose.down !== target.down) {
        morphPose(parts, origin.pose, target, delay + flight * CURSOR.pose.from, flight * (CURSOR.pose.to - CURSOR.pose.from));
      }
      pose = target;
      place(p);
      at = p;
      rememberCursor({ ...p, pose });
      if (appear) {
        parts.body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: flight * CURSOR.fadeInPart, delay, fill: "both" });
      }
      pressAt = performance.now() + delay + flight + CURSOR.settle;
      await path.finished.catch(() => undefined);
      if (signal?.aborted) return;
      if (CURSOR.settle) await sleep(CURSOR.settle);

      // нажатие: курсор проседает, цель отвечает, всплеск под остриём
      pressTargets(targets);
      parts.body.animate(
        [
          { transform: "scale(1)", easing: PRESS_EASE },
          { transform: `scale(${CURSOR.pressScale})`, offset: CURSOR.press / press },
          { transform: `scale(${CURSOR.pressScale})`, offset: (CURSOR.press + CURSOR.hold) / press, easing: SPRING_EASE },
          { transform: "scale(1)" },
        ],
        { duration: press },
      );
      parts.ripple.animate(
        [
          { opacity: 0.45, transform: "scale(0.3)" },
          { opacity: 0, transform: "scale(1.5)" },
        ],
        { duration: 520, delay: CURSOR.press * 0.5, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
      await sleep(CURSOR.press);
      step.onPress?.();
      if (i === steps.length - 1) done();
      await sleep(CURSOR.hold + CURSOR.release);
      if (i < steps.length - 1) {
        // глаза снова раскрываются; курсор стоит на месте, пока не появится следующая цель
        openedAt = performance.now();
        pressAt = Infinity;
        await sleep(pauses[i] ?? CURSOR.chain.gap);
      }
    }
    await sleep(CURSOR.linger);
    await parts.body
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: CURSOR.fade, easing: "ease-in", fill: "forwards" })
      .finished.catch(() => undefined);
    stop();
  };

  return new Promise<void>((resolve) => {
    signal?.addEventListener("abort", () => {
      stop();
      resolve();
    });
    void run(resolve);
  });
}
