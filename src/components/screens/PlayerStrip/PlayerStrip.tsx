"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SlideViewport } from "@/components/SlideViewport/SlideViewport";
import { isTapping, useNavLocked, useTapNext } from "@/components/TapCue/tapCue";
import { ArrowRightIcon } from "@/components/icons/ArrowRightIcon";
import { asset } from "@/lib/basePath";
import { usePageFit } from "@/lib/usePageFit";
import { keepsCursor, type Scenario } from "@/scenarios";
import styles from "./PlayerStrip.module.css";

/** Через сколько мс без нажатия на первом экране кнопка «вперёд» начинает пульсировать */
const HINT_DELAY = 5000;

type PlayerStripProps = {
  scenario: Scenario;
  index: number;
  /** Вперёд; на последнем слайде — переход на финал */
  onNext: () => void;
  /** Назад; на первом слайде — возврат к выбору сегмента */
  onPrev: () => void;
  onRestart: () => void;
};

/**
 * Основной плеер (Figma 6953:179626): интерфейс на всю ширину экрана, под ним — чёрная
 * полоса с кнопками: слева «заново» (к выбору сегмента), справа ← и →.
 * Страница занимает всю площадь над полосой при любых пропорциях окна: лишнее место
 * уходит в ширину или высоту страницы (см. usePageFit), пустых полей нет.
 */
export function PlayerStrip({ scenario, index, onNext, onPrev, onRestart }: PlayerStripProps) {
  const screen = useRef<HTMLDivElement>(null);
  usePageFit(screen);

  const slide = scenario.slides[index];
  const next = useTapNext(onNext, slide?.tap, keepsCursor(scenario.slides, index), slide?.say);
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
  const isLast = index === scenario.slides.length - 1;

  // первый экран (вход с Face ID): ведущий 5 с не жмёт «вперёд» — кнопка пульсирует, подсказывает
  // каждое попадание на первый экран — новый отсчёт (вернулись назад — снова ждём 5 с)
  const visit = useMemo(() => ({ first: isFirst, scenario }), [isFirst, scenario]);
  const [hintFor, setHintFor] = useState<object | null>(null);
  useEffect(() => {
    if (!visit.first) return;
    const id = setTimeout(() => setHintFor(visit), HINT_DELAY);
    return () => clearTimeout(id);
  }, [visit]);
  const hint = isFirst && hintFor === visit;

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
            aria-label="К выбору сегмента"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/svg/player/arrow-triangle-round-cw.svg")} alt="" draggable={false} />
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
            className={`${styles.button} ${styles.solid} ${styles.next}`}
            data-hint={hint || undefined}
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
