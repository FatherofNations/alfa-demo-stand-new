"use client";

import { scaleOf } from "@/components/motion/reducedMotion";
import { CURSOR, FLIGHT_EASE, PRESS_EASE, SPRING_EASE } from "./cursorConfig";
import { arcFrames } from "./cursorMotion";
import {
  contentRect,
  cursorElement,
  cursorMemory,
  dropKeptCursor,
  pillWidth,
  say,
  swapPose,
  poseToward,
  rememberCursor,
  visible,
  type CursorPose,
} from "./tapCue";
import { isRecording, recordedFrames, recordedPath, rectAround, scopeOf, waitClick } from "./cursorRecord";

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
  /** Реплика курсора: долетел — «говорит», жмёт, потом сворачивает плашку */
  say?: string;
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
  const scope = scopeOf(page);

  /** Центр видимой части целей в локальных px страницы (до её scale) */
  const anchor = (targets: HTMLElement[]) => {
    const k = scaleOf(page);
    const a = contentRect(targets);
    const p = page.getBoundingClientRect();
    return { x: (a.left + a.width / 2 - p.left) / k, y: (a.top + a.height / 2 - p.top) / k };
  };

  // Поза — по направлению каждого переезда (poseToward): стрелка смотрит на следующую цель
  // и разворачивается на ходу, курсор не гаснет
  const W = page.offsetWidth / rem;
  const H = page.offsetHeight / rem;
  const poseOf = (p: { x: number; y: number }, from: { x: number; y: number; pose: CursorPose } | null) =>
    poseToward(W, H, from && { x: from.x / rem, y: from.y / rem, pose: from.pose }, p.x / rem, p.y / rem);
  if (isRecording()) return recordChain(steps, scope, signal);

  const start = anchor(first);
  // первый подлёт — от места, где курсор был в прошлый раз
  const memory = cursorMemory();
  let pose: CursorPose = memory?.pose ?? poseOf(start, null);
  let parts = cursorElement(pose);
  const { root } = parts;
  root.dataset.cueBusy = "";
  dropKeptCursor();
  page.append(root);

  // Глаза — Idle-Blink по общим часам (как у одиночного клика)
  let alive = true;
  const eyes = () => {
    if (!alive) return;
    parts.blinkEyes(performance.now());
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
      const origin: { x: number; y: number; pose: CursorPose } | null = i === 0 ? memory : { ...at, pose };
      const target = poseOf(p, origin);
      const delay = i === 0 ? CURSOR.appearDelay : 0;
      const appear = i === 0;
      if (!origin && (target.down !== pose.down || target.mirror !== pose.mirror)) {
        // подлёт сбоку — сразу курсор в нужной позе
        const next = cursorElement(target);
        root.replaceChildren(...next.root.childNodes);
        parts = { ...next, root };
      }
      const flight = i === 0 ? CURSOR.flight : CURSOR.chain.flight;
      const timing: KeyframeAnimationOptions = { duration: flight, delay, fill: "both" };
      // сменилось направление — пилюля остаётся на месте, стрелка перетекает на другой её угол
      const shift = origin
        ? swapPose(parts, origin.pose, target, delay, flight * CURSOR.pose.turn, pillWidth(parts.label))
        : { x: 0, y: 0 };
      const recorded = recordedPath(`${scope}#c${i}`);
      const replay = recorded
        ? recordedFrames(
            recorded,
            origin ? { x: (origin.x - p.x) / rem + shift.x, y: (origin.y - p.y) / rem + shift.y } : null,
            rectAround(page, contentRect(targets), p),
            "px",
            rem,
          )
        : null;
      const path = replay
        ? parts.travel.animate(replay.frames, timing)
        : origin
        ? parts.travel.animate(
            arcFrames(
              origin.x - p.x + shift.x * rem,
              origin.y - p.y + shift.y * rem,
              { x: (W / 2) * rem - p.x, y: (H / 2) * rem - p.y },
              "px",
            ),
            timing,
          )
        : parts.travel.animate(
            [
              { transform: `translate(${(target.mirror ? 1 : -1) * CURSOR.travelX}rem, ${(target.down ? -1 : 1) * CURSOR.travelY}rem)` },
              { transform: "translate(0, 0)" },
            ],
            { ...timing, easing: FLIGHT_EASE },
          );
      pose = target;
      place(p);
      // по записи остриё встаёт в ту же точку цели, что при записи, — не обязательно в центр
      at = replay ? { x: p.x + replay.end.x * rem, y: p.y + replay.end.y * rem } : p;
      rememberCursor({ ...at, pose });
      if (appear) {
        parts.body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: flight * CURSOR.fadeInPart, delay, fill: "both" });
      }
      await path.finished.catch(() => undefined);
      if (signal?.aborted) return;
      if (CURSOR.settle) await sleep(CURSOR.settle);
      if (step.say) {
        const { lead, tail, morph } = CURSOR.say;
        say(parts, step.say, 0, lead - morph + press + tail);
        await sleep(lead);
        if (signal?.aborted) return;
      }

      // нажатие: курсор проседает, цель отвечает, всплеск под остриём
      pressTargets(targets);
      parts.body.animate(
        [
          { transform: "scale(1)", easing: PRESS_EASE },
          { transform: `scale(${CURSOR.pressScale})`, offset: CURSOR.press / press },
          { transform: `scale(${CURSOR.pressScale})`, offset: (CURSOR.press + CURSOR.hold) / press, easing: "linear" },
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
        // курсор стоит на месте, пока не появится следующая цель
        await sleep(pauses[i] ?? CURSOR.chain.gap);
      }
    }
    // последняя реплика ещё не свернулась — курсор не гаснет раньше неё
    const lastSay = steps[steps.length - 1]?.say;
    await sleep(lastSay ? Math.max(CURSOR.linger, CURSOR.say.tail + CURSOR.say.morph - press) : CURSOR.linger);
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

/** Режим записи: курсора нет — каждый шаг ждёт клика ведущего по цели, путь мыши сохраняется */
async function recordChain(steps: TapStep[], scope: string, signal?: AbortSignal) {
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const targets = () => step.targets().filter(visible);
    // рамка — та же, в которую целится показ (contentRect), иначе точка клика в ней съедет
    const ok = await waitClick(`${scope}#c${i}`, targets, signal, () => {
      const list = targets();
      return list.length ? contentRect(list) : null;
    });
    if (!ok || signal?.aborted) return;
    step.onPress?.();
  }
}
