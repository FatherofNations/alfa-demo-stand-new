"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SlideViewport } from "@/components/SlideViewport/SlideViewport";
import { isTapping, useTapNext } from "@/components/TapCue/tapCue";
import type { Scenario } from "@/scenarios";
import { Onboarding } from "./Onboarding";
import styles from "./PlayerV2.module.css";

type PlayerV2Props = {
  scenario: Scenario;
  index: number;
  onNext: () => void;
  onPrev: () => void;
};

/** Размер страницы в «пикселях макета»: ширина не меньше 1600, высота не меньше 900 */
const DESIGN_W = 1600;
const DESIGN_H = 900;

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
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const fit = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const pageW = Math.max(DESIGN_W, (DESIGN_H * w) / h);
      const scale = w / (pageW * rem);
      const pageH = h / (scale * rem);
      el.style.setProperty("--page-w", `${pageW}rem`);
      el.style.setProperty("--page-h", `${pageH}rem`);
      el.style.setProperty("--page-scale", `${scale}`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  const next = useTapNext(onNext, scenario.slides[index]?.tap);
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
