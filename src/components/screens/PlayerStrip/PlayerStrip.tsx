"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { SlideViewport } from "@/components/SlideViewport/SlideViewport";
import { isTapping, useNavLocked, useTapNext } from "@/components/TapCue/tapCue";
import { ArrowRightIcon } from "@/components/icons/ArrowRightIcon";
import { StatusBadge } from "@/components/StatusBadge/StatusBadge";
import { CollapseIcon, ExpandIcon } from "@/components/Fullscreen/Fullscreen";
import {
  enterFullscreen, exitFullscreen, fullscreenSupported, isStandalone, useIsFullscreen,
} from "@/lib/fullscreen";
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
};

const noopSubscribe = () => () => {};

/**
 * Основной плеер (Figma 6953:179626): интерфейс на всю ширину экрана, под ним — чёрная
 * полоса с кнопками: слева «заново» (и полноэкранный режим), справа ← и →.
 * Страница занимает всю площадь над полосой при любых пропорциях окна: лишнее место
 * уходит в ширину или высоту страницы (см. usePageFit), пустых полей нет.
 */
export function PlayerStrip({ scenario, index, onNext, onPrev, onRestart }: PlayerStripProps) {
  const screen = useRef<HTMLDivElement>(null);
  usePageFit(screen);

  const next = useTapNext(onNext, scenario.slides[index]?.tap, keepsCursor(scenario.slides, index));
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

  const canFullscreen = useSyncExternalStore(noopSubscribe, () => fullscreenSupported() && !isStandalone(), () => false);
  const fullscreen = useIsFullscreen();

  const isFirst = index === 0;
  const isLast = index === scenario.slides.length - 1;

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
        {/* статус функционала текущего подсценария — по центру полосы */}
        <StatusBadge status={scenario.slides[index]?.status ?? "done"} className={styles.status} />
        <div className={styles.group}>
          <button
            type="button"
            className={`${styles.button} ${styles.glass}`}
            onClick={onRestart}
            aria-label="Начать сценарий заново"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/svg/player/arrow-triangle-round-cw.svg")} alt="" draggable={false} />
          </button>
          {canFullscreen ? (
            <button
              type="button"
              className={`${styles.button} ${styles.glass} ${styles.small}`}
              onClick={() => void (fullscreen ? exitFullscreen() : enterFullscreen())}
              aria-label={fullscreen ? "Выйти из полноэкранного режима" : "На весь экран"}
            >
              {fullscreen ? <CollapseIcon className={styles.fsIcon} /> : <ExpandIcon className={styles.fsIcon} />}
            </button>
          ) : null}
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
            className={`${styles.button} ${styles.solid}`}
            onClick={next}
            disabled={locked}
            aria-label={isLast ? "Завершить" : "Следующий экран"}
          >
            <ArrowRightIcon color="#000" className={styles.arrow} />
          </button>
        </div>
      </div>
    </div>
  );
}
