"use client";

import { CURSOR } from "./cursorConfig";
import { contentRect, playTap, visible } from "./tapCue";
import { isRecording, scopeOf, waitClick } from "./cursorRecord";

export type TapStep = {
  /** Куда нажать; функция — цель может появиться только к этому шагу */
  targets: () => HTMLElement[];
  /** В самой нажатой точке */
  onPress?: () => void;
  /** Реплика курсора: долетел — «говорит», жмёт, потом сворачивает плашку */
  say?: string;
};

const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Камера может ещё ехать, а всплывающее окно — раскрываться. */
async function settled(step: TapStep, signal?: AbortSignal) {
  let last: { x: number; y: number } | undefined;
  let still = 0;
  while (!signal?.aborted) {
    await frame();
    const targets = step.targets();
    if (!targets.length || !targets.every(visible)) {
      still = 0;
      continue;
    }
    const box = contentRect(targets);
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    still = last && Math.hypot(x - last.x, y - last.y) < 0.5 ? still + 1 : 0;
    last = { x, y };
    if (still >= CURSOR.chain.stableFrames) return targets;
  }
}

/** Одна плашка между шагами. Промис разрешается в момент последнего касания. */
export async function playTapChain(
  steps: TapStep[],
  signal?: AbortSignal,
  { pauses = [] }: { pauses?: number[] } = {},
) {
  const page = steps[0]?.targets()[0]?.closest<HTMLElement>("[data-page-frame]");
  if (!page || !steps.length) {
    steps.forEach((step) => step.onPress?.());
    return;
  }
  const scope = scopeOf(page);
  if (isRecording()) return recordChain(steps, scope, signal);

  // Сама стрелка находится вне слайда. Не разблокировать навигацию в паузах.
  page.dataset.cueBusy = "";
  try {
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const targets = await settled(step, signal);
      if (!targets || signal?.aborted) return;
      const more = i < steps.length - 1;
      const pressed = await playTap(targets, { key: `${scope}#c${i}`, words: step.say, signal, keepLabel: more });
      if (!pressed || signal?.aborted) return;
      step.onPress?.();
      if (more) await sleep(CURSOR.hold + CURSOR.release + (pauses[i] ?? CURSOR.chain.gap));
    }
  } finally {
    delete page.dataset.cueBusy;
  }
}

/** Режим записи: каждый шаг ждёт клика ведущего по цели, путь мыши сохраняется */
async function recordChain(steps: TapStep[], scope: string, signal?: AbortSignal) {
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const targets = () => step.targets().filter(visible);
    // рамка — та же, в которую целится показ (contentRect), иначе точка клика в ней съедет
    const ok = await waitClick(`${scope}#c${i}`, targets, signal, () => {
      const list = targets();
      return list.length ? contentRect(list) : null;
    });
    if (!ok || signal?.aborted) return;
    step.onPress?.();
  }
}
