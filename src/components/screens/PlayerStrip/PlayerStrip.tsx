"use client";

import { useCallback, useEffect, useRef } from "react";
import hint from "@/components/PlayerControls/NextHint.module.css";
import { SlideViewport } from "@/components/SlideViewport/SlideViewport";
import { isTapping, useNavLocked, useTapNext } from "@/components/TapCue/tapCue";
import { ArrowRightIcon } from "@/components/icons/ArrowRightIcon";
import { asset } from "@/lib/basePath";
import { usePageFit } from "@/lib/usePageFit";
import { keepsCursor, type Scenario } from "@/scenarios";
import styles from "./PlayerStrip.module.css";

type PlayerStripProps = {
  scenario: Scenario;
  index: number;
  /** Вперёд; на последнем слайде — переход на финал */
  onNext: () => void;
  /** Назад; на первом слайде — возврат к выбору сегмента */
  onPrev: () => void;
  onRestart: () => void;
  /** Оставить стрелку на последнем слайде, если за ним есть продолжение. */
  hasContinuation?: boolean;
};

/**
 * Основной плеер (Figma 6953:179626): интерфейс на всю ширину экрана, под ним — чёрная
 * полоса с кнопками: слева «На главную» (к выбору сегмента), справа ← и →.
 * Страница занимает всю площадь над полосой при любых пропорциях окна: лишнее место
 * уходит в ширину или высоту страницы (см. usePageFit), пустых полей нет.
 */
export function PlayerStrip({ scenario, index, onNext, onPrev, onRestart, hasContinuation }: PlayerStripProps) {
  const screen = useRef<HTMLDivElement>(null);
  usePageFit(screen);

  const slide = scenario.slides[index];
  const next = useTapNext(onNext, slide?.tap, slide?.say, keepsCursor(scenario.slides, index));
  const locked = useNavLocked();
  const prev = useCallback(() => {
    if (!isTapping()) onPrev();
  }, [onPrev]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // пробел на кнопке нажимает саму кнопку
      if (e.key === " " && e.target instanceof HTMLButtonElement) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        prev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const isFirst = index === 0;
  const isLast = !hasContinuation && index === scenario.slides.length - 1;

  return (
    <div className={styles.root}>
      <div ref={screen} className={styles.screen}>
        <SlideViewport
          className={styles.viewport}
          slides={scenario.slides}
          index={index}
          onNext={next}
          onPrev={prev}
          onDone={onNext}
        />
      </div>

      <div className={styles.bar}>
        <div className={styles.group}>
          <button
            type="button"
            className={`${styles.button} ${styles.glass}`}
            onClick={onRestart}
            aria-label="На главную"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/svg/welcome/house-line.svg")} alt="" draggable={false} />
          </button>
        </div>
        <div className={styles.group}>
          <button
            type="button"
            className={`${styles.button} ${styles.glass}`}
            onClick={prev}
            aria-label={isFirst ? "К выбору сегмента" : "Предыдущий экран"}
          >
            <ArrowRightIcon color="#fff" className={`${styles.arrow} ${styles.flip}`} />
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.solid} ${styles.next} ${hint.forward}`}
            data-finish={isLast || undefined}
            onClick={next}
            disabled={locked}
            aria-label={isLast ? "Завершить" : "Следующий экран"}
          >
            {/* на последнем экране кнопка плавно раскрывается из стрелки в «Завершить» */}
            <ArrowRightIcon color="#000" className={`${styles.arrow} ${styles.nextArrow}`} />
            <span className={styles.finish} aria-hidden="true">Завершить</span>
          </button>
        </div>
      </div>
    </div>
  );
}
