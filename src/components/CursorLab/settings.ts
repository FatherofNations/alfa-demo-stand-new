import { useSyncExternalStore } from "react";
import { DEFAULT_TUNING, type CursorTuning } from "./cursorSim";

/** Настройки площадки: переживают перезагрузку, одна копия на вкладку */
const KEY = "cursor-lab";
type LabSettings = CursorTuning & { clickEffect: "dots" | "rings" };
const defaults: LabSettings = { ...DEFAULT_TUNING, clickEffect: "dots" };
const listeners = new Set<() => void>();
let current: LabSettings | null = null;

function read(): LabSettings {
  if (current) return current;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<LabSettings>;
    current = { ...defaults };
    if (saved.clickEffect === "rings") current.clickEffect = "rings";
    for (const key of Object.keys(DEFAULT_TUNING) as (keyof CursorTuning)[]) {
      const value = saved[key];
      if (typeof value === "number" && Number.isFinite(value)) current[key] = value;
    }
  } catch {
    current = defaults;
  }
  return current;
}

export function saveTuning(next: LabSettings) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // приватный режим — живём без памяти
  }
  listeners.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

export const useTuning = () => useSyncExternalStore(subscribe, read, () => defaults);
