"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { ScenarioId } from "@/scenarios";

/** Сценарии, пройденные до финала, — бейдж «Просмотрено» на экране выбора. */

const KEY = "demo-stand:viewed";
const EMPTY: ReadonlySet<ScenarioId> = new Set();
const listeners = new Set<() => void>();
let snapshot: ReadonlySet<ScenarioId> | undefined;

function read(): ReadonlySet<ScenarioId> {
  try {
    const raw = window.localStorage.getItem(KEY);
    return new Set(raw ? (JSON.parse(raw) as ScenarioId[]) : []);
  } catch {
    return EMPTY;
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      snapshot = read();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  snapshot ??= read();
  return snapshot;
}

export function useViewed() {
  const viewed = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);

  const markViewed = useCallback((id: ScenarioId) => {
    const next = new Set(getSnapshot()).add(id);
    snapshot = next;
    try {
      window.localStorage.setItem(KEY, JSON.stringify([...next]));
    } catch {
      // приватный режим / хранилище недоступно — держим только в памяти
    }
    listeners.forEach((l) => l());
  }, []);

  return { viewed, markViewed };
}
