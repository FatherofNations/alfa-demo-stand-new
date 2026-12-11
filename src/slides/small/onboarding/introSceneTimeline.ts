import { createSceneTimeline, IN_OUT, move, set, smoothPath, type Pose } from "@/components/IntroPlayback/timeline";
import { createSmallAssistantDraw } from "./introAssistant";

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
  const { find, warp, animate, track, cueCursor, play } = createSceneTimeline(stage, reduced, INSERTS);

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
  const drawAssistant = createSmallAssistantDraw(find("assistant-face"), reduced);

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
  const cards = find("persona-cards");
  cueCursor(
    cursorAnchor,
    find("accountant-card"),
    cards.offsetLeft - cards.offsetWidth / 2 + cursorAnchor.offsetLeft,
    cards.offsetTop + cursorAnchor.offsetTop,
    PERSONA.select,
  );

  return play(36.8, drawAssistant, done);
}
