"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Stage } from "@/components/Stage/Stage";
import { DodgeGlow } from "@/components/Glow/Glow";
import { BakedBackground, BakedPlanet } from "@/components/Baked/Baked";
import { Picture, type AssetName } from "@/components/Picture/Picture";
import type { DodgePairSpec } from "@/lib/glow";
import type { ScenarioId } from "@/scenarios";
import { reducedMotion } from "@/components/motion/reducedMotion";
import styles from "./Welcome.module.css";

/** Раскрытие карточки на весь экран, мс; на EXPAND_MS — переход в плеер */
const EXPAND_MS = 620;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

type WelcomeProps = {
  viewed: ReadonlySet<ScenarioId>;
  onSelect: (id: ScenarioId) => void;
};

type CardSpec = {
  id: ScenarioId;
  title: string;
  person: AssetName;
  /** Glow-группа в координатах карточки (Ellipse 9862 normal + 9863 color-dodge) */
  glow: DodgePairSpec;
};

/** Figma 6592:560611 «Выберите сегмент бизнеса» */
const cards: CardSpec[] = [
  {
    id: "small",
    title: "Малый бизнес",
    person: "welcome/person-small",
    glow: { cx: -55.66 + 212.2137, cy: 259.774 + 212.2137, r: 212.214, sigma: 184, color: "#0CC49C" },
  },
  {
    id: "large",
    title: "Крупный бизнес",
    person: "welcome/person-large",
    glow: { cx: -49.4454 + 203.5132, cy: 244.8588 + 203.5132, r: 203.513, sigma: 184, color: "#486BE9" },
  },
];

/** Содержимое карточки: свечение, человек, подпись, бейдж */
function CardFace({ card, viewed }: { card: CardSpec; viewed: boolean }) {
  return (
    <>
      <DodgeGlow {...card.glow} />
      <Picture name={card.person} className={styles.person} alt="" priority />
      <span className={styles.label}>{card.title}</span>
      {viewed ? <span className={styles.badge}>Просмотрено</span> : null}
    </>
  );
}

type Expanding = { card: CardSpec; rect: DOMRect; radius: string };

/**
 * Выбранная карточка раскрывается на весь экран: её копия поверх страницы растёт от рамки
 * карточки до краёв окна, скругление уходит в 0, содержимое растворяется — экран заливается
 * фоном карточки (#000), и уже из чёрного проявляется плеер (шторка в App).
 */
function ExpandOverlay({ state, viewed, onDone }: { state: Expanding; viewed: boolean; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useLayoutEffect(() => {
    done.current = onDone;
  });
  useLayoutEffect(() => {
    const { rect, radius } = state;
    const el = box.current!;
    el.animate(
      [
        { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, borderRadius: radius },
        { left: "0px", top: "0px", width: "100%", height: "100%", borderRadius: "0px" },
      ],
      { duration: EXPAND_MS, easing: EASE, fill: "forwards" },
    );
    face.current!.animate(
      [
        { opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
        { opacity: 0, transform: "translate(-50%, -50%) scale(1.12)" },
      ],
      { duration: 380, easing: "ease-out", fill: "forwards" },
    );
    const id = window.setTimeout(() => done.current(), EXPAND_MS);
    return () => window.clearTimeout(id);
  }, [state]);

  return createPortal(
    <div ref={box} className={styles.expand} aria-hidden>
      <div ref={face} className={`${styles.expandFace} ${styles[state.card.id]}`}>
        <CardFace card={state.card} viewed={viewed} />
      </div>
    </div>,
    document.body,
  );
}

export function Welcome({ viewed, onSelect }: WelcomeProps) {
  const [expanding, setExpanding] = useState<Expanding | null>(null);

  const select = (card: CardSpec, el: HTMLElement) => {
    if (expanding) return;
    if (reducedMotion()) {
      onSelect(card.id);
      return;
    }
    setExpanding({ card, rect: el.getBoundingClientRect(), radius: getComputedStyle(el).borderRadius });
  };

  return (
    <Stage background={<BakedBackground name="welcome/background" />}>
      <h1 className={styles.title}>Выберите сегмент бизнеса</h1>

      <div className={styles.cards}>
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            className={`${styles.card} ${styles[card.id]}`}
            style={expanding?.card.id === card.id ? ({ visibility: "hidden" } as CSSProperties) : undefined}
            onClick={(e) => select(card, e.currentTarget)}
          >
            <CardFace card={card} viewed={viewed.has(card.id)} />
          </button>
        ))}
      </div>

      {/* круг планеты перекрывает низ карточек, как в макете */}
      <BakedPlanet name="welcome/planet" top={620} />

      {expanding ? (
        <ExpandOverlay
          state={expanding}
          viewed={viewed.has(expanding.card.id)}
          onDone={() => onSelect(expanding.card.id)}
        />
      ) : null}
    </Stage>
  );
}
