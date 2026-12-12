import { blinkAt, idleAt, projectEye, radians } from "@/components/AssistantCharacter/eyes";
import { durationOf, eyeAnimationFrame, IDLE_TO_LOGO, LOGO_TO_IDLE } from "@/components/TapCue/lottieEyes";

type Gaze = [yaw: number, pitch: number, roll: number, squeeze?: number];
export type GazeFrame = [seconds: number, gaze: Gaze];

export type AssistantChoreography = {
  gazeFrames: readonly GazeFrame[];
  blinks: readonly number[];
  rounded?: readonly number[];
  offscreen: number;
  reenter: number;
  setupAt: number;
};

export const neutral: Gaze = [0, 0, 0];
export const straight: Gaze = [0, -4, 0];
export const lookLeft: Gaze = [-24, 10, -8];
export const lookRight: Gaze = [19, -6, -13];

// Одинаковый финал обоих первых входов. Время от остановки шара над заголовком ММБ.
const setupDown: Gaze = [12, 28, -12, 0.78];
const setupLeft: Gaze = [-19, 13, -9];
const setupGaze: GazeFrame[] = [
  [0.25, straight], [0.77, setupDown], [1.25, setupDown], [1.62, straight],
  [2.08, setupLeft], [4.62, setupLeft], [4.89, neutral],
];
export const SETUP_DURATION = 6.32;

const mix = (from: number, to: number, progress: number) => from + (to - from) * progress;

function easeBetween(time: number, start: number, end: number) {
  const x = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

function gazeAt(gazeFrames: readonly GazeFrame[], time: number): Required<Gaze> {
  const next = gazeFrames.findIndex(([at]) => at > time);
  if (next === 0 || next === -1) return [0, 0, 0, 0];
  const [start, from] = gazeFrames[next - 1];
  const [end, to] = gazeFrames[next];
  const t = easeBetween(time, start, end);
  return [
    mix(from[0], to[0], t), mix(from[1], to[1], t), mix(from[2], to[2], t),
    mix(from[3] ?? 0, to[3] ?? 0, t),
  ];
}

function expressionAt(blinks: readonly number[], rounded: readonly number[], time: number) {
  const blinkDuration = 0.25;
  // blinkAt closes at 32% of its duration. Keep each authored timestamp at peak closure.
  const blinkPeak = blinks.find((at) => Math.abs(time - at) < blinkDuration);
  const blink = blinkPeak === undefined ? 0 : blinkAt(time - blinkPeak + 0.32 * blinkDuration, blinkDuration);
  const smilePeak = rounded.find((at) => Math.abs(time - at) < 0.28);
  const smile = smilePeak === undefined ? 0 : easeBetween(0.28 - Math.abs(time - smilePeak), 0, 0.14);
  return { blink: Math.max(blink, smile), smile };
}

export function createAssistantDraw(face: HTMLElement, reduced: boolean, choreography: AssistantChoreography) {
  const { rounded = [], offscreen, reenter, setupAt } = choreography;
  const gazeFrames = [...choreography.gazeFrames, ...setupGaze.map(([t, gaze]): GazeFrame => [setupAt + t, gaze])];
  const blinks = [...choreography.blinks, setupAt + 2.58];
  const finish = setupAt + 4.68;
  const morphFrom = finish + 0.2, morphUntil = finish + 0.28, reducedMorphUntil = finish + 0.21;
  const reenterEnd = reenter + durationOf(LOGO_TO_IDLE) / 1000;
  const eyes = face.querySelector<SVGGElement>("[data-projected-eyes]")!;
  const morph = face.querySelector<SVGSVGElement>("[data-logo-morph]")!;
  const eyePaths = eyes.querySelectorAll("path");
  const morphPaths = morph.querySelectorAll("path");
  let previousFrame = -1;
  let previousClip: typeof IDLE_TO_LOGO | undefined;

  return (time: number) => {
    const ending = time >= finish;
    const handoff = ending
      ? easeBetween(time, reduced ? finish : morphFrom, reduced ? reducedMorphUntil : morphUntil)
      : reduced || time < offscreen ? 0 : 1 - easeBetween(time, reenterEnd - 0.05, reenterEnd + 0.08);

    eyes.setAttribute("opacity", String(1 - handoff));
    morph.setAttribute("opacity", String(handoff));

    if (!reduced && handoff < 1) {
      const [yaw, pitch, roll, squeeze] = gazeAt(gazeFrames, time);
      const directed = Math.min(1, Math.hypot(yaw, pitch + 4) / 16);
      const idle = idleAt(time, directed);
      const motionWeight = ending
        ? 1 - easeBetween(time, finish, reducedMorphUntil)
        : time < offscreen ? 1 : 1 - handoff;
      const { blink, smile } = expressionAt(blinks, rounded, time);
      const pose = {
        yaw: radians(yaw * (ending ? 1 : motionWeight)) + idle.yaw * motionWeight,
        pitch: radians(pitch * (ending ? 1 : motionWeight)) + idle.pitch * motionWeight,
        blink, squeeze,
        rounding: Math.max(blink, smile, squeeze),
      };
      eyes.setAttribute("transform", `rotate(${roll} 100 100)`);
      eyePaths[0].setAttribute("d", projectEye(0, pose));
      eyePaths[1].setAttribute("d", projectEye(1, pose));
    }

    if (handoff > 0) {
      const clip = ending ? IDLE_TO_LOGO : LOGO_TO_IDLE;
      const frame = ending && reduced
        ? clip.op - 1
        : Math.max(0, Math.min(clip.op - 1, (time - (ending ? finish : reenter)) * clip.fr));
      if (frame !== previousFrame || clip !== previousClip) {
        eyeAnimationFrame(clip, frame).forEach(({ d, transform }, index) => {
          morphPaths[index].setAttribute("d", d);
          morphPaths[index].setAttribute("transform", transform);
        });
        previousFrame = frame;
        previousClip = clip;
      }
    }

    // Звезда — как состояние logo в ds-alchemy: последний кадр Idle-to-Logo без масштабирования,
    // ровно половина диаметра шара, по центру
  };
}
