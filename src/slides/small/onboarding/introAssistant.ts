import { blinkAt, idleAt, projectEye, radians } from "@/components/AssistantCharacter/eyes";
import { durationOf, eyeAnimationFrame, IDLE_TO_LOGO, LOGO_TO_IDLE } from "@/components/TapCue/lottieEyes";

type Gaze = [yaw: number, pitch: number, roll: number, squeeze?: number];
type GazeFrame = [seconds: number, gaze: Gaze];

const neutral: Gaze = [0, 0, 0];
const straight: Gaze = [0, -4, 0];
const lookLeft: Gaze = [-24, 10, -8];
const lookRight: Gaze = [19, -6, -13];
const setupDown: Gaze = [12, 28, -12, 0.78];
const setupLeft: Gaze = [-19, 13, -9];

const gazeFrames: GazeFrame[] = [
  [3.68, neutral], [6.95, neutral], [10.83, straight],
  [13.42, straight], [13.88, lookLeft], [14.49, lookLeft], [15, straight],
  [17.16, straight], [17.69, lookLeft], [18.9, lookLeft], [19.4, straight],
  [21.24, straight], [21.75, lookLeft], [22.4, lookLeft], [22.94, straight],
  [23.75, straight], [24.5, lookRight], [28.52, lookRight], [28.95, straight],
  [30.73, straight], [31.25, setupDown], [31.73, setupDown], [32.1, straight],
  [32.56, setupLeft], [35.1, setupLeft], [35.37, neutral],
];

const blinks = [11.52, 15.95, 19.85, 23.14, 26.35, 29.29, 33.06];
const rounded = [13.64, 17.4, 21.5];
const blinkDuration = 0.25;
const offscreen = 7.3;
const reenter = 9.93;
const reenterEnd = reenter + durationOf(LOGO_TO_IDLE) / 1000;
const finish = 35.16;
const mix = (from: number, to: number, progress: number) => from + (to - from) * progress;

function easeBetween(time: number, start: number, end: number) {
  const x = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

function gazeAt(time: number): Required<Gaze> {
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

function expressionAt(time: number) {
  // blinkAt closes at 32% of its duration. Keep each authored timestamp at peak closure.
  const blinkPeak = blinks.find((at) => Math.abs(time - at) < blinkDuration);
  const blink = blinkPeak === undefined ? 0 : blinkAt(time - blinkPeak + 0.32 * blinkDuration, blinkDuration);
  const smilePeak = rounded.find((at) => Math.abs(time - at) < 0.28);
  const smile = smilePeak === undefined ? 0 : easeBetween(0.28 - Math.abs(time - smilePeak), 0, 0.14);
  return { blink: Math.max(blink, smile), smile };
}

export function createAssistantDraw(face: HTMLElement, reduced: boolean) {
  const eyes = face.querySelector<SVGGElement>("[data-projected-eyes]")!;
  const morph = face.querySelector<SVGSVGElement>("[data-logo-morph]")!;
  const eyePaths = eyes.querySelectorAll("path");
  const morphPaths = morph.querySelectorAll("path");
  let previousFrame = -1;
  let previousClip: typeof IDLE_TO_LOGO | undefined;

  return (time: number) => {
    const ending = time >= finish;
    const handoff = ending
      ? easeBetween(time, reduced ? finish : 35.36, reduced ? 35.37 : 35.44)
      : reduced || time < offscreen ? 0 : 1 - easeBetween(time, reenterEnd - 0.05, reenterEnd + 0.08);

    eyes.setAttribute("opacity", String(1 - handoff));
    morph.setAttribute("opacity", String(handoff));

    if (!reduced && handoff < 1) {
      const [yaw, pitch, roll, squeeze] = gazeAt(time);
      const directed = Math.min(1, Math.hypot(yaw, pitch + 4) / 16);
      const idle = idleAt(time, directed);
      const motionWeight = ending
        ? 1 - easeBetween(time, finish, 35.37)
        : time < offscreen ? 1 : 1 - handoff;
      const { blink, smile } = expressionAt(time);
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

    // Звезда оседает ровно в центре шара (без «палочки» логотипа под ней)
    const settle = reduced ? Number(ending) : easeBetween(time, 35.6, 36.1);
    morph.style.transform = `scale(${mix(1, 0.72, settle)})`;
  };
}
