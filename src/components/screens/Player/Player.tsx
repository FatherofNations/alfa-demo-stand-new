"use client";

import { useCallback, useEffect } from "react";
import { Stage } from "@/components/Stage/Stage";
import { Picture } from "@/components/Picture/Picture";
import { BakedBackground } from "@/components/Baked/Baked";
import { PersonaCard, type PersonaCardProps } from "@/components/PersonaCard/PersonaCard";
import { RestartButton } from "@/components/PlayerControls/RestartButton";
import { PlayerControls } from "@/components/PlayerControls/PlayerControls";
import { SlideViewport } from "@/components/SlideViewport/SlideViewport";
import { isTapping, useNavLocked, useTapNext } from "@/components/TapCue/tapCue";
import { keepsCursor, type Scenario } from "@/scenarios";
import styles from "./Player.module.css";

type PlayerProps = {
  scenario: Scenario;
  index: number;
  /** Вперёд; на последнем слайде — переход на финал */
  onNext: () => void;
  /** Назад; на первом слайде — возврат к выбору сегмента */
  onPrev: () => void;
  persona?: PersonaCardProps;
  onRestart?: () => void;
};

/**
 * Фон плеера: «Градиент на фоне» ×2 (normal + color-dodge) и Ellipse 2633.
 * Смешан заранее в одну картинку — см. scripts/figma/bake-player-bg.mjs.
 */
function Background() {
  return <BakedBackground name="player/background" />;
}

/** Figma 6583:22399 и 6779:198886 «Плеер» */
export function Player({ scenario, index, onNext, onPrev, persona, onRestart }: PlayerProps) {
  // «Далее» от ведущего: если у слайда задан `tap` — сначала имитация касания
  const next = useTapNext(onNext, scenario.slides[index]?.tap, scenario.slides[index]?.say, keepsCursor(scenario.slides, index));
  const locked = useNavLocked();
  const prev = useCallback(() => {
    if (!isTapping()) onPrev();
  }, [onPrev]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Пробел активирует кнопку перезапуска, когда она в фокусе.
      if (e.key === " " && e.target instanceof HTMLButtonElement && e.target.hasAttribute("data-player-restart")) return;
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

  return (
    <Stage background={<Background />}>
      {/* ноутбук со стрелками при входе в плеер плавно подъезжает снизу */}
      <div className={styles.device}>
        <Picture name="player/laptop" className={styles.laptop} priority />
        <SlideViewport
          className={styles.screen}
          slides={scenario.slides}
          index={index}
          onNext={next}
          onPrev={prev}
          onDone={onNext}
        />
        <div className={styles.controls}>
          <PlayerControls
            onNext={next}
            onPrev={prev}
            nextDisabled={locked}
            nextLabel={isLast ? "Завершить" : "Следующий экран"}
            prevLabel={isFirst ? "К выбору сегмента" : "Предыдущий экран"}
          />
        </div>
      </div>
      {persona ? <PersonaCard {...persona} /> : null}
      {onRestart ? <RestartButton onClick={onRestart} /> : null}
    </Stage>
  );
}
