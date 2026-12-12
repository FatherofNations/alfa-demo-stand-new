import type { CursorTuning } from "@/components/CursorLab/cursorSim";

/** Фиксированный профиль стенда. Локальные настройки Playground на него не влияют. */
export const PROTOTYPE_TUNING: CursorTuning = {
  speed: 1.3,
  weight: 0.6,
  inertia: 0.4,
  bend: 1,
  turn: 0.8,
  dip: 22,
  wave: 150,
  size: 1.25,
};

/** Тайминги отклика элементов и реплик в мс. Подлёт и наклон рассчитывает CursorSim. */
export const CURSOR = {
  press: 60,
  hold: 40,
  release: 100,
  between: 700,
  linger: 300,
  say: { tail: 1100, morph: 240 },
  chain: { gap: 600, stableFrames: 4 },
} as const;

export const PRESS_EASE = "cubic-bezier(0.4, 0, 0.6, 1)";
export const SPRING_EASE = "cubic-bezier(0.34, 1.56, 0.64, 1)";
