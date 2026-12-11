import { createAssistantDraw, type AssistantChoreography } from "@/components/IntroPlayback/assistant";
import { createSceneTimeline, IN_OUT, move, set, smoothPath, type Pose } from "@/components/IntroPlayback/timeline";

export const WELCOME = { title: 3.4, until: 6.15 };
export const ROLE = { start: 6.9, title: 7.05, cards: 7.65, prompt: 7.72, choose: 10.1, reply: 10.78, until: 12.35 };
export const PROTECT = {
  title: 12.66, prompt: 13.26, form: 13.6, fill: 14.15, submit: 15.18,
  reply: 16.06, confirmed: 16.65, until: 19.25,
};
export const BENEFITS = { start: 19.55, title: 19.75, cards: 20.25, button: 20.72, choose: 24.05, until: 24.65 };
export const SETUP = { title: 25.45, until: 27.1, morph: 27.42, finish: 29.72 };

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
    [6.65, [16, -24, -10]], [9.44, [16, -24, -10]], [10.1, [24, -18, -12]],
    [11.45, [16, -24, -10]], [14.02, [16, -24, -10]], [14.5, [24, -14, -8]],
    [15.35, [24, -14, -8]], [16.05, [16, -24, -10]], [19.25, [16, -24, -10]],
    [24.9, [-16, -14, 0]], [26.9, [-16, -14, 0]], [27.67, [0, 0, 0]],
  ],
  blinks: [8.64, 11.59, 13.48, 17.73, 26.48],
  offscreen: 5.85,
  reenter: 6.65,
  finish: SETUP.morph,
  morphFrom: 27.62,
  morphUntil: 27.73,
  reducedMorphUntil: 27.65,
};

const orb = (x: number, y: number, scale: number, opacity: number): Keyframe => ({ ...move(x, y, scale), opacity });

export function createKsbIntroTimeline(stage: HTMLElement, reduced: boolean, done: () => void) {
  const { find, track, animate, cueCursor, play } = createSceneTimeline(stage, reduced, INSERTS, "rgb(255 255 255 / 0.45)");

  track("opening-backdrop", [[0, set(1)], [3.05, set(1)], [4.1, set(0)]]);
  track("welcome-backdrop", [[2.98, set(0)], [3.97, set(1)], [6.05, set(1)], [6.82, set(0)]]);
  track("dialogue-backdrop", [[6.05, set(0)], [6.82, set(1)], [19.25, set(1)], [19.95, set(0)]]);
  track("benefits-backdrop", [[19.2, set(0)], [19.95, set(1)], [24.62, set(1)], [25.32, set(0)]]);
  track("setup-backdrop", [[24.62, set(0)], [25.32, set(1)]]);
  // «Планета» — тот же шар: он съезжает из центра вниз и растёт ровно до её сферы
  // (диаметр 824, центр на 651 ниже центра кадра), и только тогда под ним проявляется её картинка
  track("planet", reduced
    ? [[3.2, set(0)], [3.28, set(1)], [6, set(1)], [6.08, set(0)]]
    : [[3.95, { ...move(0, 0), ...set(0) }], [4.28, { ...move(0, 0), ...set(1) }],
      [6.03, { ...move(0, 0), ...set(1) }], [6.62, { ...move(0, 145), ...set(0) }]]);
  track("benefits-orb", reduced
    ? [[19.5, set(0)], [19.58, set(1)], [24.62, set(1)], [24.7, set(0)]]
    : [[19.35, { ...move(0, -138), ...set(0) }], [20.12, { ...move(0, 0), ...set(1) }],
      [24.55, { ...move(0, 0), ...set(1) }], [25.2, { ...move(0, -138), ...set(0) }]]);

  const stillPoses: Pose[] = [
    [0.35, 0, 0, 233 / 240, 0], [0.55, 0, 0, 233 / 240, 1],
    [3.05, 0, 0, 233 / 240, 1], [3.25, 0, 0, 233 / 240, 0],
    [6.65, -507, 395, 1, 0], [6.85, -507, 395, 1, 1],
    [19.2, -507, 395, 1, 1], [19.4, -507, 395, 1, 0],
    [24.95, 0, -55, 0.98, 0], [25.2, 0, -55, 0.98, 1],
    [27.54, 0, -55, 0.98, 1], [27.55, 0, 0, 0.98, 1],
  ];
  const movingPoses: Pose[] = [
    [0.25, 0, 18, 0.62, 0], [0.78, 0, -4, 1.04, 1], [1.32, 0, 0, 233 / 240, 1],
    [2.83, 0, 0, 233 / 240, 1], [4.28, 0, 651, 824 / 240, 1], [4.5, 0, 651, 824 / 240, 0],
    [6.42, -532, 527, 1.15, 0], [7.23, -507, 389, 1, 1], [7.72, -507, 395, 1, 1],
    [18.96, -507, 395, 1, 1], [19.67, -510, 555, 0.98, 0],
    [24.65, 0, -560, 1.6, 0], [25.38, 0, -55, 0.98, 1],
    [27.11, 0, -55, 0.98, 1], [28.13, 0, 0, 0.98, 1], [29.3, 0, 0, 0.98, 1],
    [SETUP.finish, 0, 0, 1.08, 0.82],
  ];
  track("orb", reduced
    ? stillPoses.map(([at, x, y, scale, opacity]) => [at, orb(x, y, scale, opacity)])
    : smoothPath(movingPoses, orb));
  track("orb-logo", [[3.17, set(1)], [3.65, set(0)]]);
  track("assistant-face", [[6.68, set(0)], [6.96, set(1)]]);
  // Лицо смещается относительно поверхности шара при переходе к настройке.
  track("face-position", [
    [0, { translate: "4rem -9rem", scale: "0.75" }],
    [19.25, { translate: "4rem -9rem", scale: "0.75" }],
    [24.75, { translate: "-7rem 3rem", scale: "0.79" }],
    [SETUP.morph, { translate: "-7rem 3rem", scale: "0.79", easing: IN_OUT }],
    // финальная звёздочка — по центру шара и того же размера, что у МСБ (≈0.49 диаметра шара)
    [28.16, { translate: "0rem 0rem", scale: "0.98" }],
  ]);

  const progress = (fraction: number): Keyframe => ({ transform: `scaleX(${fraction})`, easing: IN_OUT });
  track("progress-fill", [
    [ROLE.start, progress(0.008)], [ROLE.choose, progress(0.008)], [ROLE.choose + 0.52, progress(0.51)],
    [PROTECT.confirmed, progress(0.51)], [PROTECT.confirmed + 0.47, progress(1)],
  ]);
  // колонка диалога и прогресс стоят на месте на всех шагах — ничего не сдвигаем

  const roleAnchor = find("role-cursor");
  cueCursor(roleAnchor, find("boss-card"), roleAnchor.offsetLeft, roleAnchor.offsetTop, ROLE.choose);

  // Курсор берётся за стрелку и тянет её вправо — подпись тает по мере хода
  const knob = find("enter-knob");
  const dragAnchor = find("benefits-cursor");
  const grab = cueCursor(dragAnchor, knob, dragAnchor.offsetLeft, dragAnchor.offsetTop, BENEFITS.choose, DRAG_HOLD * 1000);
  const slide = (x: number): Keyframe => ({ translate: `${x}rem 0`, easing: IN_OUT });
  if (!reduced) {
    for (const element of [knob, dragAnchor]) animate(element, [[grab, slide(0)], [grab + DRAG, slide(SLIDE)]], {}, true);
    animate(find("enter-label"), [
      [grab, { opacity: 1, translate: "0rem 0", easing: "ease-in" }],
      [grab + DRAG * 0.6, { opacity: 0, translate: "24rem 0" }],
    ], {}, true);
  }

  return play(SETUP.finish, createAssistantDraw(find("assistant-face"), reduced, choreography), done);
}
