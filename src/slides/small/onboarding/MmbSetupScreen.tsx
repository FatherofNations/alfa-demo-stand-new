"use client";

import { useEffect, useRef } from "react";
import type { SlideProps } from "@/scenarios";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { useLater } from "@/components/motion/Camera";
import { MmbSetup } from "./Onboarding";

/** Сколько держим «Настраиваю главный экран...» до перехода к дашборду, мс */
const HOLD_MS = 2000;

/**
 * Экран 5 «Настраиваю главный экран...»: фон, шар и подпись проявляются мягко,
 * через 2 с плеер сам переходит дальше — нажимать стрелку не нужно.
 */
export function MmbSetupScreen({ active, onDone }: SlideProps) {
  const play = useLater(active, 30);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!active) return;
    const id = window.setTimeout(() => done.current(), reducedMotion() ? HOLD_MS : HOLD_MS + 200);
    return () => window.clearTimeout(id);
  }, [active]);
  return <MmbSetup play={play} />;
}
