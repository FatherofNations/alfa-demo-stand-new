"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SlideViewport } from "@/components/SlideViewport/SlideViewport";
import { isTapping, useTapNext } from "@/components/TapCue/tapCue";
import { keepsCursor, type Scenario } from "@/scenarios";
import { usePageFit } from "@/lib/usePageFit";
import { Onboarding } from "./Onboarding";
import styles from "./PlayerV2.module.css";

type PlayerV2Props = {
  scenario: Scenario;
  index: number;
  onNext: () => void;
  onPrev: () => void;
};

/**
 * Плеер v2 (`/v2/`): интерфейс на весь экран, как настоящий интернет-банк, без кнопок.
 * Страница 1600 × (по экрану): масштаб — по ширине экрана, высота тянется (на iPad ≈ 1600×1117).
 * Листание — касанием правой (вперёд) или левой (назад) половины экрана и стрелками клавиатуры.
 * При входе в сценарий (с первого экрана) — онбординг со свечением по периметру.
 */
export function PlayerV2({ scenario, index, onNext, onPrev }: PlayerV2Props) {
  const root = useRef<HTMLDivElement>(null);
  const [onboarding, setOnboarding] = useState(index === 0);
  const [flash, setFlash] = useState<{ side: "left" | "right"; n: number } | null>(null);

  // Страница под экран: переменные читает PageFrame
  usePageFit(root);

  const next = useTapNext(onNext, scenario.slides[index]?.tap, scenario.slides[index]?.say, keepsCursor(scenario.slides, index));
  const prev = useCallback(() => {
    if (!isTapping()) onPrev();
  }, [onPrev]);

  const go = useCallback(
    (side: "left" | "right") => {
      if (onboarding) return;
      setFlash((f) => ({ side, n: (f?.n ?? 0) + 1 }));
      if (side === "right") next();
      else prev();
    },
    [onboarding, next, prev],
  );

  // во время онбординга клавиши и касания закрывают его (обрабатывает Onboarding)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " && e.target instanceof HTMLButtonElement) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        go("right");
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        go("left");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onboarding]);

  return (
    <div ref={root} className={styles.root}>
      <SlideViewport
        className={styles.screen}
        slides={scenario.slides}
        index={index}
        onNext={next}
        onPrev={prev}
        onDone={onNext}
      />

      {/* зоны листания: левая половина — назад, правая — вперёд */}
      <div className={styles.zones}>
        <button type="button" className={styles.zone} aria-label="Предыдущий экран" onClick={() => go("left")} />
        <button type="button" className={styles.zone} aria-label="Следующий экран" onClick={() => go("right")} />
      </div>

      {/* отклик на касание: край экрана со стороны касания коротко светится */}
      {flash ? (
        <div
          key={flash.n}
          className={styles.flash}
          data-side={flash.side}
          aria-hidden
          onAnimationEnd={() => setFlash(null)}
        />
      ) : null}

      {onboarding ? <Onboarding onDone={() => setOnboarding(false)} /> : null}
    </div>
  );
}
