import { cursorVisual } from "@/components/TapCue/tapCue";
import { durationOf, eyesElement, IDLE_TO_LOGO, LOGO_TO_IDLE } from "@/components/TapCue/lottieEyes";

export const SMS = {
  form: 13.52,
  focus: 14.28,
  countdown: 11,
  digits: [15.82, 16.4, 16.59, 16.73, 16.92, 17.14],
  sent: 18.21,
  valid: 18.8,
};
export const PASSWORD = {
  form: 22.56,
  temporary: [25.42, 25.49, 25.56, 25.66, 25.71, 25.8, 25.87, 25.93],
  new: [27.2, 27.29, 27.36, 27.42, 27.63, 27.83, 28.09, 28.4, 28.62, 28.94, 29.16, 29.32],
  repeat: [30.59, 30.63, 30.66, 30.71, 30.75, 30.79, 30.82, 30.88, 30.91, 30.94, 31.01, 31.04],
  submit: 32.79,
};
export const WORD = {
  form: 40.94,
  letters: [43.84, 44.12, 44.24, 44.52, 44.78, 44.93, 45.96],
  submit: 47.05,
};
export const PERSONA = { select: 75.47 };

const DURATION = 86.23;
const REVEAL = "cubic-bezier(0.22, 1, 0.36, 1)";
const IN_OUT = "cubic-bezier(0.45, 0, 0.55, 1)";

const stateMarks = [
  SMS.focus, ...SMS.digits, SMS.valid, ...Array.from({ length: 10 }, (_, n) => 11 + n),
  24.79, 26.95, 29.93, ...PASSWORD.temporary, ...PASSWORD.new, ...PASSWORD.repeat, PASSWORD.submit,
  42.64, ...WORD.letters, WORD.submit,
].sort((a, b) => a - b);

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
const eyesPose = (x: number, y: number, angle: number, sy = 1, sx = 1): Keyframe => ({
  transform: `translate(${x}rem, ${y}rem) rotate(${angle}deg) scale(${sx}, ${sy})`,
  easing: IN_OUT,
});

export function createIntroTimeline(
  stage: HTMLElement,
  reduced: boolean,
  render: (time: number) => void,
  done: () => void,
) {
  const animations: Animation[] = [];
  const find = (name: string) => stage.querySelector<HTMLElement>(`[data-track="${name}"]`)!;

  function animate(element: Element, frames: Frame[], options: KeyframeAnimationOptions = {}) {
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
    const speed = reduced ? 0.08 : Number(element.dataset.speed ?? 0.44);
    const exitSpeed = reduced ? 0.08 : 0.43;
    const rest = { opacity: 1, visibility: "visible" };
    const away = { opacity: 0, visibility: "hidden" };
    const fade: Frame[] = from === undefined
      ? [[0, rest]]
      : [[from, { ...away, easing: REVEAL }], [from + speed, rest]];
    if (until !== undefined) {
      fade.push([until, { ...rest, easing: IN_OUT }], [until + exitSpeed, away]);
    }
    animate(element, fade);

    if (reduced) continue;
    const letter = element.parentElement?.dataset.track === "letter-title";
    const slide = (y: number, blur = 0): Keyframe => ({
      transform: `translateY(${y}rem)`,
      ...(letter ? { filter: `blur(${blur}rem)` } : {}),
      easing: IN_OUT,
    });
    const motion: Frame[] = from === undefined ? [[0, slide(0)]] : [[from, slide(16, 5)], [from + speed, slide(0)]];
    if (until !== undefined) motion.push([until, slide(0)], [until + exitSpeed, slide(-12)]);
    animate(element, motion);
  }

  track("mesh", [[8.36, set(1)], [9.42, set(0)]]);
  track("chat-backdrop", [[8.52, set(0)], [9.81, set(1)], [79.01, set(1)], [79.76, set(0)]]);
  track("setup-backdrop", [[79.01, set(0)], [79.68, set(1)]]);
  track("flash", [[66.38, set(0)], [66.51, set(1)], [67.22, set(1)], [67.62, set(0)]]);
  track("help", [[79.16, set(1)], [79.72, set(0)]]);
  if (!reduced) {
    track("word-step", [
      [50.59, { translate: "-50% 0cqh", easing: IN_OUT }], [51.23, { translate: "-50% -1.05cqh" }],
    ]);
  }
  if (!reduced) {
    track("wash", [[0, { ...move(525, 80), easing: IN_OUT }], [9.42, move(425, 125)]]);
    track("lavender", [[0, { ...move(190, 325, 0.96), easing: IN_OUT }], [9.42, move(120, 265, 0.96)]]);
    track("red", [[0, { ...move(405, 380, 0.87), easing: IN_OUT }], [9.42, move(320, 355, 0.87)]]);
    const identity = stage.querySelectorAll('[data-track="letter-title"]')[1];
    // Фраза уменьшается и отъезжает влево, её уход по вертикали — отдельное свойство.
    animate(identity, [
      [6.71, { translate: "-50% -50%", scale: "1.19", easing: IN_OUT }],
      [8.04, { translate: "calc(-50% - 7.3cqw) -50%", scale: "1" }],
    ]);
  }

  const poses: Pose[] = reduced ? [
    center(1.39, 50, 294, 0), center(1.41, 50, 294), center(6.8, 50, 294), center(6.82, 50, 294, 0),
    parked(10.55, -62, 0), parked(10.6), parked(79), parked(79.15, -62, 0),
    center(79.16, 43.2, 225, 0), center(79.2, 43.2),
  ] : [
    center(1.315, 52, 145, 0), center(1.675, 49.9, 305),
    center(2.335, 47.1, 280), center(4.36, 47.1, 280),
    // Спуск и рост идут одним переходом, затем шар полсекунды держит нижнюю позу.
    [6, 0, 30.3, 0, 493, 986, 1], [6.5, 0, 30.3, 0, 493, 986, 1],
    [7.3, 0, 50, 0, 438, 820, 0],
    [8.46, 0, 50, -810, 180, 430, 0],
    parked(10, 150), parked(11, -72), parked(11.77), parked(79),
    [79.5, -5, 1.7, 0, 0, 225, 1], center(79.91, 43.2),
    center(84.55, 43.2), center(85, 45.3), center(85.51, 49.7),
  ];
  track("orb", reduced
    ? poses.map(([at, x, y, dx, dy, diameter, opacity]) => [at, orbPose(x, y, dx, dy, diameter, opacity)])
    : smoothPath(poses, orbPose));
  track("orb-logo", [[3.52, { ...set(1), scale: "1" }], [3.89, { opacity: 0, scale: "0.85" }]]);
  track("orb-glass", [[84.69, set(0)], [85, set(0.36)], [85.45, set(0)]]);
  track("underline", [[85.22, set(0)], [85.55, set(1)]]);

  const gaze = find("eyes");
  if (!reduced) {
    const lookLeft = eyesPose(-49, 17, -8, 0.97, 0.82);
    const lookRight = eyesPose(33, -10, -13, 1, 0.98);
    const straight = eyesPose(0, -7, 0);
    const gazeFrames: Frame[] = [
      [3.68, { ...eyesPose(0, 0, 0, 0.68, 0.68), opacity: 0 }],
      [3.98, { ...eyesPose(0, 0, 0), opacity: 1 }],
      [6.95, eyesPose(0, 0, 0)], [10.83, straight],
      [15.34, straight], [15.88, lookLeft], [18.23, lookLeft], [18.75, straight],
      [24.19, straight], [24.76, lookLeft], [33.3, lookLeft], [33.79, straight],
      [42.15, straight], [42.81, lookLeft], [47.42, lookLeft], [47.86, straight],
      [67.88, straight], [69.55, lookRight], [77.95, lookRight], [78.38, straight],
      [80.16, straight], [80.68, eyesPose(21, 46, -12, 0.61, 0.79)],
      [81.16, eyesPose(21, 46, -12, 0.61, 0.79)], [81.53, straight],
      [81.99, eyesPose(-33, 22, -9, 0.96, 0.92)], [84.53, eyesPose(-33, 22, -9, 0.96, 0.92)],
      [84.8, { ...straight, filter: "blur(2rem)" }],
      [85.03, { ...straight, opacity: 0.22, filter: "blur(6rem)" }],
      [85.53, { ...eyesPose(0, -11, 0, 0.72, 0.72), opacity: 1, filter: "none" }],
    ];
    // Opacity и фильтр явно держатся между реакциями.
    animate(gaze, gazeFrames.map(([at, frame]) => [at, { opacity: 1, filter: "none", ...frame }]));
    track("orb-surface", smoothPath([
      [4.5, 0], [9, 25], [11, 0], [67.98, 0], [69.55, -72], [74.9, 34],
      [78.96, -38], [79.98, -155], [80.9, -177], [81.98, -306], [84.95, -325],
    ], (angle) => ({ transform: `rotate(${angle}deg)` })));
  } else {
    track("eyes", [[3.67, set(0)], [3.77, set(1)]]);
  }

  // Полосатая часть — текущий сегмент, зелёная — пройденные. Ширина шкалы — 374 rem.
  const progress: [number, number][] = [
    [10.55, 0], [20.44, 0], [21, 0.2], [39.34, 0.2], [40, 0.5], [67.29, 0.5], [67.85, 0.675],
  ];
  track("progress-fill", progress.map(([at, fraction]) => [at, {
    transform: `scaleX(${fraction})`, easing: IN_OUT,
  }]));
  track("progress-stripes", progress.map(([at, fraction]) => [at, {
    transform: `translateX(${374 * fraction}rem)`, easing: IN_OUT,
  }]));

  if (!reduced) {
    for (const caret of stage.querySelectorAll("[data-caret]")) {
      animate(caret, [[0, set(1)], [0.42, set(1)], [0.56, set(0)], [0.84, set(0)], [0.98, set(1)]], {
        iterations: Infinity,
      });
    }
    for (const spinner of stage.querySelectorAll("[data-spinner]")) {
      animate(spinner, [[0, { rotate: "0deg" }], [0.9, { rotate: "360deg" }]], { iterations: Infinity });
    }
    for (const burst of stage.querySelectorAll<HTMLElement>("[data-burst]")) {
      const start = Number(burst.dataset.burst);
      Array.from(burst.children).forEach((particle, index) => {
        const angle = index * 2.4;
        const radius = 20 + (index * 19) % 46;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        animate(particle, smoothPath([
          [start, 0, 0, 0.2, 0],
          [start + 0.18, x * 0.47, y * 0.6 - 9, 1, 0.7],
          [start + 0.79, x, y + 22, 0.65, 0],
        ], (dx, dy, scale, opacity) => ({ ...move(dx, dy, scale), opacity })));
      });
    }
  }

  const cursorAnchor = find("cursor-anchor");
  let drawCursor: ((time: number) => void) | undefined;
  if (!reduced) {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
    const cursor = cursorVisual(stage, stage.offsetWidth / 2 - 223 * rem, stage.offsetHeight - 80 * rem);
    cursorAnchor.append(...cursor.nodes);
    const pace = 0.69;
    const start = PERSONA.select - cursor.navigate / 1000 * pace;
    for (const animation of cursorAnchor.getAnimations({ subtree: true })) {
      const effect = animation.effect;
      if (!(effect instanceof KeyframeEffect)) continue;
      const timing = effect.getTiming();
      const frames = effect.getKeyframes();
      const body = timing.duration === cursor.total;
      if (body) {
        // Локально смягчаем подлёт и отдачу, сохраняя позы и моменты клика общего курсора.
        frames[0].easing = "cubic-bezier(0.18, 0, 0.19, 1)";
        const pressAt = cursor.pressAt / cursor.total;
        const releaseAt = (cursor.pressAt + cursor.press + cursor.hold) / cursor.total;
        for (const frame of frames) {
          if (frame.computedOffset === pressAt || frame.computedOffset === releaseAt) frame.easing = IN_OUT;
        }
        frames[frames.length - 2].easing = IN_OUT;
        effect.setKeyframes(frames);
      } else {
        effect.setKeyframes([
          { ...frames[0], offset: 0, opacity: 0, easing: IN_OUT },
          { offset: 0.1, opacity: 0.45, easing: IN_OUT },
          { ...frames[frames.length - 1], offset: 1 },
        ]);
      }
      effect.updateTiming({
        duration: Number(timing.duration) * pace,
        delay: start * 1000 + (timing.delay ?? 0) * pace,
        easing: body ? timing.easing : "linear",
        fill: body ? "both" : timing.fill,
      });
      animations.push(animation);
    }
    drawCursor = (time) => {
      const local = (time - start) * 1000 / pace;
      if (local >= 0 && local < cursor.total) cursor.tick?.(local);
    };
    animate(find("choose"), [
      [start + cursor.pressAt / 1000 * pace, { scale: "1", easing: IN_OUT }],
      [PERSONA.select, { scale: "0.94", easing: IN_OUT }],
      [PERSONA.select + 0.18, { scale: "1" }],
    ]);
  }

  const eyes = eyesElement();
  const eyeShapes = gaze.querySelector("[data-eye-shapes]")!;
  eyeShapes.append(eyes.svg);
  if (!reduced) {
    const blinks = [11.52, 15.46, 20.95, 24.36, 32.41, 38.01, 42.4, 48.21, 53.42, 59.55, 64.93, 74.4, 78.72, 82.49];
    const rounded = [15.02, 24.04, 42.05];
    animate(eyeShapes, blinks.flatMap((at): Frame[] => [
      [at - 0.12, { transform: "scaleY(1)", easing: IN_OUT }],
      [at, { transform: "scaleY(0.1)", easing: IN_OUT }],
      [at + 0.12, { transform: "scaleY(1)" }],
    ]));
    const roundFrames = (min: number, max: number) => rounded.flatMap((at): Frame[] => [
      [at - 0.28, set(min)], [at - 0.14, set(max)], [at + 0.14, set(max)], [at + 0.28, set(min)],
    ]);
    animate(eyes.svg, roundFrames(1, 0));
    animate(gaze.querySelector("[data-round-eyes]")!, roundFrames(0, 1));
  }

  let lastFrame: number | undefined;
  let lastAnimation: typeof LOGO_TO_IDLE | undefined;
  function drawEyes(time: number) {
    const animation = time < 84.59 ? LOGO_TO_IDLE : IDLE_TO_LOGO;
    const local = time < 84.59 ? time - 9.93 : time - 84.59;
    const end = durationOf(animation) / 1000;
    const frame = Math.min(end, Math.max(0, reduced ? (time < 10.6 ? 0 : end) : local)) * animation.fr;
    if (frame !== lastFrame || animation !== lastAnimation) {
      eyes.draw(animation, frame);
      lastFrame = frame;
      lastAnimation = animation;
    }
  }

  let raf = 0;
  let mark = 0;
  // document.timeline и rAF используют одну шкалу. Браузер проигрывает дорожки,
  // а JS обновляет только дискретные состояния и контуры Lottie.
  const start = Number(document.timeline.currentTime ?? performance.now());
  animations.forEach((animation) => { animation.startTime = start; });

  function tick(time: number) {
    const seconds = Math.max(0, Math.min(DURATION, (time - start) / 1000));
    const before = mark;
    while (mark < stateMarks.length && stateMarks[mark] <= seconds) mark++;
    if (mark !== before) render(stateMarks[mark - 1]);
    drawEyes(seconds);
    drawCursor?.(seconds);
    if (seconds < DURATION) raf = requestAnimationFrame(tick);
    else done();
  }

  tick(start);
  return () => {
    cancelAnimationFrame(raf);
    animations.forEach((animation) => animation.cancel());
    eyes.svg.remove();
    cursorAnchor.replaceChildren();
  };
}
