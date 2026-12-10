import { PRESS_EASE, SPRING_EASE } from "@/components/TapCue/cursorConfig";
import { cursorVisual } from "@/components/TapCue/tapCue";
import { createAssistantDraw } from "./introAssistant";

// Сценарные моменты форм (на реальную шкалу их переводит warp, см. ниже)
export const SMS = { form: 13.52, fill: 13.82, submit: 14.12, reply: 14.6, hide: 14.92 };
export const PASSWORD = {
  form: 17.32, temporary: 17.62, newPassword: 17.92, repeat: 18.22,
  submit: 18.52, reply: 19, hide: 19.32,
};
export const WORD = { form: 21.42, fill: 21.72, submit: 22.02, reply: 22.5, hide: 22.82 };
export const PERSONA = { select: 27.42 };

/**
 * Паузы, вставленные в сценарий: [сценарный момент, сколько секунд добавить]. Все времена в
 * файле и в разметке — «сценарные»; warp() переводит их на реальную шкалу, сдвигая всё после
 * паузы. Появления, исчезновения и вставки длятся одинаково при любых паузах — паузы только
 * раздвигают события. Тюнинг ритма — здесь.
 */
const INSERTS: [at: number, extra: number][] = [
  // SMS: форма встала → вставка кода → зритель видит код → отправка
  [13.75, 0.3], [14.0, 0.7],
  [15.4, 0.5], // шаг SMS закончен
  // пароль: поля заполняются сверху вниз с паузами, потом отправка
  [17.5, 0.3], [17.8, 0.35], [18.1, 0.35], [18.4, 0.7],
  [19.8, 0.5], // шаг пароля закончен
  // кодовое слово
  [21.6, 0.3], [21.9, 0.7],
  [23.3, 0.5], // шаг кодового слова закончен
  [28.6, 0.5], // роль выбрана
];
export const warp = (t: number) => INSERTS.reduce((sum, [at, extra]) => (at <= t ? sum + extra : sum), t);
/** Обратный перевод для покадровой отрисовки (лицо ассистента замирает на время пауз) */
const unwarp = (t: number) => {
  let shift = 0;
  for (const [at, extra] of INSERTS) {
    const start = at + shift;
    if (t < start) break;
    if (t < start + extra) return at;
    shift += extra;
  }
  return t - shift;
};

const SCRIPT_DURATION = 36.8;
const DURATION = warp(SCRIPT_DURATION);
const REVEAL = "cubic-bezier(0.22, 1, 0.36, 1)";
const IN_OUT = "cubic-bezier(0.45, 0, 0.55, 1)";

type Frame = [seconds: number, style: Keyframe];
type Pose = [seconds: number, ...values: number[]];

const set = (opacity: number): Keyframe => ({ opacity, easing: IN_OUT });
const move = (x: number, y: number, scale = 1): Keyframe => ({
  transform: `translate(${x}rem, ${y}rem) scale(${scale})`,
});

// Кубическая интерполяция с общей скоростью на стыках. Нулевые касательные
// на разворотах и выдержках удерживают координаты в пределах опорных значений.
function smoothPath(poses: Pose[], style: (...values: number[]) => Keyframe): Frame[] {
  const slopes = poses.slice(1).map(([time, ...values], index) => {
    const [before, ...previous] = poses[index];
    return values.map((value, axis) => (value - previous[axis]) / (time - before));
  });
  const tangents = poses.map(([, ...values], index) => values.map((_, axis) => {
    const before = slopes[index - 1]?.[axis] ?? 0;
    const after = slopes[index]?.[axis] ?? 0;
    return before * after > 0 ? 2 / (1 / before + 1 / after) : 0;
  }));

  const frames: Frame[] = [];
  slopes.forEach((slope, index) => {
    const [start, ...from] = poses[index];
    const [end, ...to] = poses[index + 1];
    const duration = end - start;
    const samples = slope.every((value) => value === 0) ? 1 : Math.max(12, Math.ceil(duration * 60));
    for (let sample = 0; sample < samples; sample++) {
      const t = sample / samples;
      const weight = t * t * (3 - 2 * t);
      const values = from.map((value, axis) =>
        value + (to[axis] - value) * weight
        + duration * t * (1 - t) * (
          (1 - t) * tangents[index][axis] - t * tangents[index + 1][axis]
        ),
      );
      frames.push([start + duration * t, style(...values)]);
    }
  });
  const [end, ...values] = poses[poses.length - 1];
  frames.push([end, style(...values)]);
  return frames;
}

// Центр шара задан относительно размеров сцены, смещения и диаметр — в rem.
const orbPose = (x: number, y: number, dx: number, dy: number, diameter: number, opacity: number): Keyframe => ({
  transform: `translate(calc(${x}cqw + ${dx}rem), calc(${y}cqh + ${dy}rem)) scale(${diameter / 224})`,
  opacity,
});
const parked = (at: number, dy = -62, opacity = 1): Pose => [at, 0, 50, -474, dy, 225, opacity];
const center = (at: number, y: number, diameter = 225, opacity = 1): Pose => [at, 0, y - 50, 0, 0, diameter, opacity];
export function createIntroTimeline(
  stage: HTMLElement,
  reduced: boolean,
  done: () => void,
) {
  const animations: Animation[] = [];
  const find = (name: string) => stage.querySelector<HTMLElement>(`[data-track="${name}"]`)!;

  /** frames — в сценарном времени; real: времена уже на реальной шкале (курсор) */
  function animate(element: Element, script: Frame[], options: KeyframeAnimationOptions = {}, real = false) {
    const frames: Frame[] = real ? script : script.map(([at, style]) => [warp(at), style]);
    const start = frames[0][0];
    const end = frames[frames.length - 1][0];
    animations.push(element.animate(
      frames.map(([at, style]) => ({ ...style, offset: (at - start) / (end - start) })),
      { delay: start * 1000, duration: (end - start) * 1000, fill: "both", ...options },
    ));
  }

  function track(name: string, frames: Frame[]) {
    animate(find(name), frames);
  }

  for (const element of stage.querySelectorAll<HTMLElement>("[data-in], [data-out]")) {
    const from = element.dataset.in === undefined ? undefined : Number(element.dataset.in);
    const until = element.dataset.out === undefined ? undefined : Number(element.dataset.out);
    const F = from === undefined ? undefined : warp(from);
    const U = until === undefined ? undefined : warp(until);
    // вставленное значение проявляется мягко: из лёгкого размытия и чуть снизу
    if (element.hasAttribute("data-paste") && F !== undefined) {
      const shown = { opacity: 1, visibility: "visible" };
      animate(element, reduced
        ? [[F, { opacity: 0, visibility: "hidden" }], [F + 0.08, shown]]
        : [
            [F, { opacity: 0, visibility: "hidden", filter: "blur(4rem)", transform: "translateY(6rem) scale(0.94)", easing: REVEAL }],
            [F + 0.42, { ...shown, filter: "blur(0rem)", transform: "none" }],
          ], {}, true);
      continue;
    }
    const fadeOnly = element.hasAttribute("data-fade");
    const speed = reduced ? 0.08 : fadeOnly ? 0.12 : Number(element.dataset.speed ?? 0.44);
    const exitSpeed = reduced || fadeOnly ? speed : Number(element.dataset.exit ?? 0.43);
    const rest = { opacity: 1, visibility: fadeOnly ? "inherit" : "visible" };
    const away = { opacity: 0, visibility: "hidden" };
    const fade: Frame[] = F === undefined
      ? [[0, rest]]
      : [[F, { ...away, easing: REVEAL }], [F + speed, rest]];
    if (U !== undefined) {
      fade.push([U, { ...rest, easing: IN_OUT }], [U + exitSpeed, away]);
    }
    animate(element, fade, {}, true);

    if (reduced || fadeOnly) continue;
    const letter = element.parentElement?.dataset.track === "letter-title";
    const rise = Number(element.dataset.rise ?? 16);
    const slide = (y: number, blur = 0): Keyframe => ({
      transform: `translateY(${y}rem)`,
      ...(letter ? { filter: `blur(${blur}rem)` } : {}),
      easing: IN_OUT,
    });
    const motion: Frame[] = F === undefined ? [[0, slide(0)]] : [[F, slide(rise, 5)], [F + speed, slide(0)]];
    if (U !== undefined) motion.push([U, slide(0)], [U + exitSpeed, slide(letter ? -8 : -12, letter ? 4 : 0)]);
    animate(element, motion, {}, true);
  }

  // Поле, в которое вставляется значение, подсвечено рамкой — видно, куда «печатаем»
  if (!reduced) {
    for (const field of stage.querySelectorAll<HTMLElement>("[data-focus]")) {
      const at = warp(Number(field.dataset.focus));
      const off = { boxShadow: "inset 0 0 0 1.5rem rgb(3 3 6 / 0)" };
      const on = { boxShadow: "inset 0 0 0 1.5rem rgb(3 3 6 / 0.75)" };
      animate(field, [
        [at - 0.2, { ...off, easing: IN_OUT }], [at, on], [at + 0.55, { ...on, easing: IN_OUT }], [at + 0.8, off],
      ], {}, true);
    }
    // Кнопка отправки нажимается — значения уходят в чат
    for (const button of stage.querySelectorAll<HTMLElement>("[data-press]")) {
      const at = warp(Number(button.dataset.press));
      animate(button, [
        [at - 0.14, { scale: "1", easing: PRESS_EASE }],
        [at, { scale: "0.88" }],
        [at + 0.06, { scale: "0.88", easing: SPRING_EASE }],
        [at + 0.4, { scale: "1" }],
      ], {}, true);
    }
  }

  // общий заголовок шагов переезжает к шагу, пока текст перепечатывается (верх шагов — как в CSS)
  const titleAt = (top: number): Keyframe => ({ transform: `translateY(${top}cqh)`, easing: IN_OUT });
  track("step-title", reduced
    ? [[0, titleAt(38.7)], [16.2, titleAt(38.7)], [16.21, titleAt(28.1)], [20.5, titleAt(28.1)],
      [20.51, titleAt(38.7)], [23.7, titleAt(38.7)], [23.71, titleAt(29.35)], [29, titleAt(29.35)]]
    : [
      [0, titleAt(38.7)], [15.95, titleAt(38.7)], [16.5, titleAt(28.1)],
      [20.25, titleAt(28.1)], [20.88, titleAt(38.7)],
      [WORD.reply, titleAt(38.7)], [WORD.reply + 0.64, titleAt(37.65)],
      [23.55, titleAt(37.65)], [23.95, titleAt(29.35)], [29, titleAt(29.35)],
    ]);

  track("mesh", [[8.36, set(1)], [9.42, set(0)]]);
  track("chat-backdrop", [[8.52, set(0)], [9.81, set(1)], [29.58, set(1)], [30.33, set(0)]]);
  track("setup-backdrop", [[29.58, set(0)], [30.25, set(1)]]);
  track("help", [[29.73, set(1)], [30.29, set(0)]]);
  if (!reduced) {
    track("word-step", [
      [WORD.reply, { translate: "-50% 0cqh", easing: IN_OUT }], [WORD.reply + 0.64, { translate: "-50% -1.05cqh" }],
    ]);
  }
  if (!reduced) {
    track("wash", [[0, { ...move(525, 80), easing: IN_OUT }], [9.42, move(425, 125)]]);
    track("lavender", [[0, { ...move(190, 325, 0.96), easing: IN_OUT }], [9.42, move(120, 265, 0.96)]]);
    track("red", [[0, { ...move(405, 380, 0.87), easing: IN_OUT }], [9.42, move(320, 355, 0.87)]]);
  }

  if (reduced) {
    const poses = [
      center(1.39, 50, 294, 0), center(1.41, 50, 294), center(6.8, 50, 294), center(6.82, 50, 294, 0),
      parked(10.55, -62, 0), parked(10.6), parked(29.57), parked(29.72, -62, 0),
      center(29.73, 43.2, 225, 0), center(29.77, 43.2),
    ];
    track("orb", poses.map(([at, x, y, dx, dy, diameter, opacity]) => [at, orbPose(x, y, dx, dy, diameter, opacity)]));
  } else {
    const beforeSetup = smoothPath([
      center(1.315, 52, 145, 0), center(1.675, 49.9, 305),
      center(2.335, 47.1, 280), center(4.36, 47.1, 280),
      // Спуск и рост идут одним переходом, затем шар полсекунды держит нижнюю позу.
      [6, 0, 30.3, 0, 493, 986, 1], [6.5, 0, 30.3, 0, 493, 986, 1],
      [7.3, 0, 50, 0, 438, 820, 0],
      [8.46, 0, 50, -810, 180, 430, 0],
      parked(10, 150), parked(11, -72), parked(11.77), parked(29.57),
    ], orbPose);
    const [liftStart, pose] = beforeSetup.pop()!;
    // Подъём к заголовку — одна прямая с общим easing для позиции и размера.
    track("orb", [
      ...beforeSetup,
      [liftStart, { ...pose, easing: IN_OUT }],
      ...smoothPath([
        center(30.48, 43.2), center(35.12, 43.2), center(35.57, 45.3), center(36.08, 49.7),
      ], orbPose),
    ]);
  }
  track("orb-logo", [[3.52, { ...set(1), scale: "1" }], [3.89, { opacity: 0, scale: "0.85" }]]);
  track("orb-glass", [[35.26, set(0)], [35.57, set(0.36)], [36.02, set(0)]]);

  track("assistant-face", reduced
    ? [[3.67, set(0)], [3.77, set(1)]]
    : [[3.68, { ...set(0), scale: "0.68" }], [3.98, { ...set(1), scale: "1" }]]);
  const drawAssistant = createAssistantDraw(find("assistant-face"), reduced);

  // Полосатая часть — текущий сегмент, зелёная — пройденные. Ширина шкалы — 374 rem.
  const progress: [number, number][] = [
    [10.55, 0], [15.78, 0], [16.34, 0.2], [20.08, 0.2], [20.74, 0.5], [23.65, 0.5], [24.21, 0.675],
  ];
  track("progress-fill", progress.map(([at, fraction]) => [at, {
    transform: `scaleX(${fraction})`, easing: IN_OUT,
  }]));
  track("progress-stripes", progress.map(([at, fraction]) => [at, {
    transform: `translateX(${374 * fraction}rem)`, easing: IN_OUT,
  }]));

  if (!reduced) {
    for (const burst of stage.querySelectorAll<HTMLElement>("[data-burst]")) {
      const start = warp(Number(burst.dataset.burst));
      Array.from(burst.children).forEach((particle, index) => {
        const angle = index * 2.4;
        const radius = 20 + (index * 19) % 46;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        animate(particle, smoothPath([
          [start, 0, 0, 0.2, 0],
          [start + 0.18, x * 0.47, y * 0.6 - 9, 1, 0.7],
          [start + 0.79, x, y + 22, 0.65, 0],
        ], (dx, dy, scale, opacity) => ({ ...move(dx, dy, scale), opacity })), {}, true);
      });
    }
  }

  const cursorAnchor = find("cursor-anchor");
  let drawCursor: ((time: number) => void) | undefined;
  if (!reduced) {
    const cards = find("persona-cards");
    const target = find("accountant-card");
    const cursor = cursorVisual(
      stage,
      cards.offsetLeft - cards.offsetWidth / 2 + cursorAnchor.offsetLeft,
      cards.offsetTop + cursorAnchor.offsetTop,
    );
    cursorAnchor.append(...cursor.nodes);
    const cursorStart = warp(PERSONA.select) - cursor.navigate / 1000;
    for (const node of cursor.nodes) {
      for (const animation of node.getAnimations({ subtree: true })) {
        const effect = animation.effect!;
        const timing = effect.getTiming();
        effect.updateTiming({
          delay: cursorStart * 1000 + (timing.delay ?? 0),
          fill: timing.duration === cursor.total ? "both" : timing.fill,
        });
        animations.push(animation);
      }
    }
    drawCursor = (time) => {
      const local = (time - cursorStart) * 1000;
      if (local >= 0 && local < cursor.total) cursor.tick?.(local);
    };
    const press = cursorStart + cursor.pressAt / 1000;
    const pressed = press + cursor.press / 1000;
    const release = pressed + cursor.hold / 1000;
    animate(target, [
      [press, { scale: "1", filter: "brightness(1)", easing: PRESS_EASE }],
      [pressed, { scale: "0.96", filter: "brightness(0.78)" }],
      [release, { scale: "0.96", filter: "brightness(0.78)", easing: SPRING_EASE }],
      [release + cursor.release / 1000, { scale: "1", filter: "brightness(1)" }],
    ], {}, true);
  }

  let raf = 0;
  // Дорожки браузера и отрисовка лица используют одну шкалу.
  const start = Number(document.timeline.currentTime ?? performance.now());
  animations.forEach((animation) => { animation.startTime = start; });

  function tick(time: number) {
    const seconds = Math.max(0, Math.min(DURATION, (time - start) / 1000));
    drawAssistant(unwarp(seconds));
    drawCursor?.(seconds);
    if (seconds < DURATION) raf = requestAnimationFrame(tick);
    else done();
  }

  tick(start);
  return () => {
    cancelAnimationFrame(raf);
    animations.forEach((animation) => animation.cancel());
    cursorAnchor.replaceChildren();
  };
}
