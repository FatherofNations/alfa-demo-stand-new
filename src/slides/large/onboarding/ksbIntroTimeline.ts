import { createAssistantDraw, type AssistantChoreography } from "@/components/IntroPlayback/assistant";
import { createSceneTimeline, IN_OUT, move, set, smoothPath, type Pose } from "@/components/IntroPlayback/timeline";

export const WELCOME = { title: 3.4, until: 6.15 };
export const ROLE = { start: 6.9, title: 7.05, cards: 7.65, prompt: 7.72, choose: 10.1, reply: 10.78, until: 12.35 };
export const PROTECT = {
  title: 12.66, prompt: 13.26, form: 13.6, fill: 14.15, submit: 15.18,
  reply: 16.06, confirmed: 16.65, until: 19.25,
};
export const BENEFITS = { start: 19.55, title: 19.75, cards: 20.25, button: 20.72, choose: 24.05, until: 24.65 };
export const SETUP = { title: 25.45, until: 27.1, morph: 27.42, signature: 28.0, finish: 29.72 };

const INSERTS: [at: number, extra: number][] = [
  [14.03, 0.28], [14.41, 0.16], [15.05, 0.64], [17.25, 0.5],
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
  const { find, track, cueCursor, play } = createSceneTimeline(stage, reduced, INSERTS, "rgb(255 255 255 / 0.45)");

  track("opening-backdrop", [[0, set(1)], [3.05, set(1)], [4.1, set(0)]]);
  track("welcome-backdrop", [[2.98, set(0)], [3.97, set(1)], [6.05, set(1)], [6.82, set(0)]]);
  track("dialogue-backdrop", [[6.05, set(0)], [6.82, set(1)], [19.25, set(1)], [19.95, set(0)]]);
  track("benefits-backdrop", [[19.2, set(0)], [19.95, set(1)], [24.62, set(1)], [25.32, set(0)]]);
  track("setup-backdrop", [[24.62, set(0)], [25.32, set(1)]]);
  track("planet", reduced
    ? [[3.2, set(0)], [3.28, set(1)], [6, set(1)], [6.08, set(0)]]
    : [[3.15, { ...move(0, 260), ...set(0) }], [4.28, { ...move(0, 0), ...set(1) }],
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
    [2.83, 0, 0, 233 / 240, 1], [3.72, 0, 438, 2.9, 0],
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
    [28.16, { translate: "1rem -10rem", scale: "0.56" }],
  ]);

  const progress = (fraction: number): Keyframe => ({ transform: `scaleX(${fraction})`, easing: IN_OUT });
  track("progress-fill", [
    [ROLE.start, progress(0.008)], [ROLE.choose, progress(0.008)], [ROLE.choose + 0.52, progress(0.51)],
    [PROTECT.confirmed, progress(0.51)], [PROTECT.confirmed + 0.47, progress(1)],
  ]);
  // колонка диалога и прогресс стоят на месте на всех шагах — ничего не сдвигаем

  for (const [anchorName, targetName, at] of [
    ["role-cursor", "boss-card", ROLE.choose],
    ["benefits-cursor", "enter-boss", BENEFITS.choose],
  ] as const) {
    const anchor = find(anchorName);
    cueCursor(anchor, find(targetName), anchor.offsetLeft, anchor.offsetTop, at);
  }

  return play(SETUP.finish, createAssistantDraw(find("assistant-face"), reduced, choreography), done);
}
