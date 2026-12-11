import { createAssistantDraw, type AssistantChoreography } from "@/components/IntroPlayback/assistant";

type Gaze = AssistantChoreography["gazeFrames"][number][1];

const neutral: Gaze = [0, 0, 0];
const straight: Gaze = [0, -4, 0];
const lookLeft: Gaze = [-24, 10, -8];
const lookRight: Gaze = [19, -6, -13];
const setupDown: Gaze = [12, 28, -12, 0.78];
const setupLeft: Gaze = [-19, 13, -9];

const gazeFrames: AssistantChoreography["gazeFrames"] = [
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
const choreography: AssistantChoreography = {
  gazeFrames, blinks, rounded, offscreen: 7.3, reenter: 9.93,
  finish: 35.16, morphFrom: 35.36, morphUntil: 35.44, reducedMorphUntil: 35.37,
};

export function createSmallAssistantDraw(face: HTMLElement, reduced: boolean) {
  return createAssistantDraw(face, reduced, choreography);
}
