import { createAssistantDraw, lookLeft, lookRight, neutral, straight, SETUP_DURATION, type AssistantChoreography } from "@/components/IntroPlayback/assistant";
import { createSceneTimeline, IN_OUT, move, set, setupPoses, smoothPath, type Pose } from "@/components/IntroPlayback/timeline";

export const WELCOME = { title: 3.4, until: 6.15 };
export const ROLE = { start: 6.9, title: 7.05, cards: 7.65, prompt: 7.72, choose: 10.1, reply: 10.78, until: 12.35 };
export const PROTECT = {
  title: 12.66, prompt: 13.26, form: 13.6, fill: 14.15, submit: 15.18,
  reply: 16.06, confirmed: 16.65, until: 19.25,
};
export const BENEFITS = { start: 19.55, title: 19.75, cards: 20.25, button: 20.72, choose: 24.05, until: 24.65 };
export const SETUP = { at: 25.38, title: 25.92, until: 29.83 };

/** Ползунок «Перейти в Альфа-Босс»: стрелка едет к правому краю (360 − 2×10 − 68), мс */
const SLIDE = 272;
const DRAG = 0.8;
/** Курсор держит стрелку на всё перетаскивание и ещё чуть-чуть после */
const DRAG_HOLD = 0.9;
/** Пауза в сценарии на перетаскивание: следующая анимация — через 0.1 с после отпускания */
const DRAG_PAUSE = BENEFITS.choose + DRAG_HOLD + 0.1 - (BENEFITS.until - 0.03);

const INSERTS: [at: number, extra: number][] = [
  [14.03, 0.28], [14.41, 0.16], [15.05, 0.64], [17.25, 0.5], [BENEFITS.choose + 0.01, DRAG_PAUSE],
];

const choreography: AssistantChoreography = {
  gazeFrames: [
    [2.15, neutral], [3.95, neutral], [7.23, straight],
    [7.4, straight], [8.15, lookRight], [10.1, lookRight], [10.53, straight],
    [13.5, straight], [13.96, lookLeft], [15.18, lookLeft], [15.69, straight],
  ],
  blinks: [8.64, 11.59, 16.35, 18.59],
  rounded: [13.72],
  // Верхушка звезды выше глаз. Менять их можно лишь после полного ухода сферы.
  offscreen: 6.62,
  reenter: 6.65,
  setupAt: SETUP.at,
};

// Координаты от центра сцены. У нижнего края шар всегда виден на ту же высоту, что и в ММБ.
const parked = (at: number, dy = -62, opacity = 1): Pose => [at, -507, 50, dy, 225, opacity];
const center = (at: number, y: number): Pose => [at, 0, y - 50, 0, 225, 1];
// Нижняя точка привязана к кромке сцены: на любом экране видны верхние 211px шара.
const diameterAtRest = 824;
const welcome = (at: number, drop = 0, opacity = 1): Pose =>
  [at, 0, 50, diameterAtRest / 2 - 211 + drop, diameterAtRest, opacity];
const orb = (x: number, y: number, dy: number, diameter: number, opacity: number): Keyframe => ({
  transform: `translate(${x}rem, calc(${y}cqh + ${dy}rem)) scale(${diameter / diameterAtRest})`,
  opacity,
});

export function createKsbIntroTimeline(stage: HTMLElement, reduced: boolean, done: () => void) {
  const { find, track, animate, cueCursor, play } = createSceneTimeline(stage, reduced, INSERTS, "rgb(255 255 255 / 0.45)");

  track("opening-backdrop", [[0, set(1)], [3.05, set(1)], [4.1, set(0)]]);
  track("welcome-backdrop", [[2.98, set(0)], [3.97, set(1)], [6.05, set(1)], [6.82, set(0)]]);
  track("dialogue-backdrop", [[6.05, set(0)], [6.82, set(1)], [19.25, set(1)], [19.95, set(0)]]);
  track("benefits-backdrop", [[19.2, set(0)], [19.95, set(1)], [24.62, set(1)], [25.32, set(0)]]);
  track("setup-backdrop", [[24.62, set(0)], [25.32, set(1)]]);

  // Блик обходит правый край чуть раньше, чем шар остановится внизу.
  // Возврат света в исходную точку происходит за кадром.
  const light = (angle: number): Keyframe => ({ transform: `rotate(${angle}deg)`, easing: IN_OUT });
  track("orb-light", [
    [reduced ? 3.25 : 2.64, light(180)], [reduced ? 3.27 : 4.18, light(0)],
    [6.62, light(0)], [6.68, light(180)],
  ]);
  track("orb-reflection", [
    [reduced ? 3.25 : 2.88, set(1)], [reduced ? 3.27 : 3.72, set(0)], [6.62, set(0)], [6.68, set(1)],
  ]);
  track("benefits-orb", reduced
    ? [[19.5, set(0)], [19.58, set(1)], [24.62, set(1)], [24.7, set(0)]]
    : [[19.35, { ...move(0, -138), ...set(0) }], [20.12, { ...move(0, 0), ...set(1) }],
      [24.55, { ...move(0, 0), ...set(1) }], [25.2, { ...move(0, -138), ...set(0) }]]);

  const stillPoses: Pose[] = [
    [0.35, 0, 0, 0, 233, 0], [0.55, 0, 0, 0, 233, 1],
    [3.05, 0, 0, 0, 233, 1], [3.25, 0, 0, 0, 233, 0],
    welcome(3.27, 0, 0), welcome(3.4), welcome(6.03), welcome(6.22, 0, 0),
    parked(6.68, -62, 0), parked(6.88), parked(19.2), parked(19.4, -62, 0),
    [24.95, 0, -6.8, 0, 225, 0], center(25.2, 43.2),
  ];
  const movingPoses: Pose[] = [
    [0.25, 0, 0, 18, 149, 0], [0.78, 0, 0, -4, 250, 1], [1.32, 0, 0, 0, 233, 1],
    [2.83, 0, 0, 0, 233, 1], welcome(4.28), welcome(6.03), welcome(6.62, 224, 0),
    parked(6.68, 150, 0), parked(7.23, -72), parked(7.95),
    parked(18.96), parked(19.67, 150, 0),
    [24.65, 0, -50, -110, 360, 0], ...setupPoses(SETUP.at, center),
  ];
  track("orb", reduced
    ? stillPoses.map(([at, x, y, dy, diameter, opacity]) => [at, orb(x, y, dy, diameter, opacity)])
    : smoothPath(movingPoses, orb));
  track("orb-logo", [[1.99, set(1)], [2.36, set(0)]]);
  track("assistant-face", reduced
    ? [[2.14, set(0)], [2.24, set(1)]]
    : [[2.15, { ...set(0), scale: "0.68" }], [2.45, { ...set(1), scale: "1" }]]);

  const progress = (fraction: number): Keyframe => ({ transform: `scaleX(${fraction})`, easing: IN_OUT });
  track("progress-fill", [
    [ROLE.start, progress(0.008)], [ROLE.choose, progress(0.008)], [ROLE.choose + 0.52, progress(0.51)],
    [PROTECT.confirmed, progress(0.51)], [PROTECT.confirmed + 0.47, progress(1)],
  ]);
  // колонка диалога и прогресс стоят на месте на всех шагах — ничего не сдвигаем

  const roleAnchor = find("role-cursor");
  cueCursor(roleAnchor, find("boss-card"), ROLE.choose);

  // Курсор берётся за стрелку и тянет её вправо — подпись тает по мере хода
  const knob = find("enter-knob");
  const dragAnchor = find("benefits-cursor");
  const grab = cueCursor(dragAnchor, knob, BENEFITS.choose, DRAG_HOLD * 1000);
  const slide = (x: number): Keyframe => ({ translate: `${x}rem 0`, easing: IN_OUT });
  if (!reduced) {
    for (const element of [knob, dragAnchor]) animate(element, [[grab, slide(0)], [grab + DRAG, slide(SLIDE)]], {}, true);
    animate(find("enter-label"), [
      [grab, { opacity: 1, translate: "0rem 0", easing: "ease-in" }],
      [grab + DRAG * 0.6, { opacity: 0, translate: "24rem 0" }],
    ], {}, true);
  }

  return play(SETUP.at + SETUP_DURATION, createAssistantDraw(find("assistant-face"), reduced, choreography), done);
}
