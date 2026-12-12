import { createAssistantDraw, lookLeft, lookRight, neutral, straight, type AssistantChoreography } from "@/components/IntroPlayback/assistant";

export const SETUP_AT = 30.48;

const gazeFrames: AssistantChoreography["gazeFrames"] = [
  [3.68, neutral], [6.95, neutral], [10.83, straight],
  [13.42, straight], [13.88, lookLeft], [14.49, lookLeft], [15, straight],
  [17.16, straight], [17.69, lookLeft], [18.9, lookLeft], [19.4, straight],
  [21.24, straight], [21.75, lookLeft], [22.4, lookLeft], [22.94, straight],
  [23.75, straight], [24.5, lookRight], [28.52, lookRight], [28.95, straight],
];

const blinks = [11.52, 15.95, 19.85, 23.14, 26.35, 29.29];
const rounded = [13.64, 17.4, 21.5];
const choreography: AssistantChoreography = {
  gazeFrames, blinks, rounded, offscreen: 7.3, reenter: 9.93,
  setupAt: SETUP_AT,
};

export function createSmallAssistantDraw(face: HTMLElement, reduced: boolean) {
  return createAssistantDraw(face, reduced, choreography);
}
