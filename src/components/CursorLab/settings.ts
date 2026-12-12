import { useSyncExternalStore } from "react";
import { DEFAULT_TUNING, type CursorTuning } from "./cursorSim";

/** Настройки площадки: переживают перезагрузку, одна копия на вкладку */
const KEY = "cursor-lab";
const listeners = new Set<() => void>();
let current: CursorTuning | null = null;

function read(): CursorTuning {
  if (current) return current;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<CursorTuning>;
    current = { ...DEFAULT_TUNING };
    for (const key of Object.keys(DEFAULT_TUNING) as (keyof CursorTuning)[]) {
      const value = saved[key];
      if (typeof value === "number" && Number.isFinite(value)) current[key] = value;
    }
  } catch {
    current = DEFAULT_TUNING;
  }
  return current;
}

export function saveTuning(next: CursorTuning) {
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

export const useTuning = () => useSyncExternalStore(subscribe, read, () => DEFAULT_TUNING);
