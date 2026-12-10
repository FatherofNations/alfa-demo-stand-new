"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Stage } from "@/components/Stage/Stage";
import { DodgeGlow } from "@/components/Glow/Glow";
import { BakedBackground, BakedPlanet } from "@/components/Baked/Baked";
import { Picture, type AssetName } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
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
  tablet: { person: AssetName; glow: DodgePairSpec };
  desktop: { person: AssetName; glow: DodgePairSpec };
};

/** Figma 6592:560611 и 6779:198579 */
const roleCards: readonly CardSpec[] = [
  {
    id: "small",
    title: "ММБ",
    tablet: {
      person: "welcome/person-small",
      glow: { cx: 156.5535, cy: 471.9835, r: 212.214, sigma: 184, color: "#0CC49C" },
    },
    desktop: {
      person: "welcome/person-small-desktop",
      glow: { cx: 125.9555, cy: 379.7355, r: 170.736, sigma: 148.037, color: "#0CC49C" },
    },
  },
  {
    id: "large",
    title: "КСБ",
    tablet: {
      person: "welcome/person-large-tablet",
      glow: { cx: 154.063, cy: 448.373, r: 203.513, sigma: 184, color: "#0CB5C4" },
    },
    desktop: {
      person: "welcome/person-large-desktop",
      glow: { cx: 118.9555, cy: 328.7355, r: 170.736, sigma: 148.037, color: "#0CB5C4" },
    },
  },
];

function HomeLabel() {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset("/svg/welcome/house-line.svg")} alt="" width={24} height={24} draggable={false} />
      Главная
    </>
  );
}

/** Содержимое карточки: свечение, человек, подпись, бейдж */
function CardFace({ card, viewed }: { card: CardSpec; viewed: boolean }) {
  return (
    <>
      <div className={styles.tablet}>
        <DodgeGlow {...card.tablet.glow} />
        <Picture name={card.tablet.person} className={styles.person} priority />
      </div>
      <div className={styles.desktop}>
        <DodgeGlow {...card.desktop.glow} />
        <Picture name={card.desktop.person} className={styles.person} priority />
      </div>
      <span className={styles.label}>{card.title}</span>
      {viewed ? (
        // сценарий уже досмотрен — стеклянная кнопка с галочкой в правом верхнем углу (Figma 7081:128971)
        <span className={styles.badge} role="img" aria-label="Просмотрено">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
            <path
              d="M20.71 7.21 10 17.92 3.79 11.71l1.42-1.42L10 15.09l9.29-9.29 1.42 1.41Z"
              fill="#fff"
              fillOpacity="0.94"
            />
          </svg>
        </span>
      ) : null}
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
    const expand = el.animate(
      [
        { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, borderRadius: radius },
        { left: "0px", top: "0px", width: "100%", height: "100%", borderRadius: "0px" },
      ],
      { duration: EXPAND_MS, easing: EASE, fill: "forwards" },
    );
    const fade = face.current!.animate(
      [
        { opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
        { opacity: 0, transform: "translate(-50%, -50%) scale(1.12)" },
      ],
      { duration: 380, easing: "ease-out", fill: "forwards" },
    );
    const id = window.setTimeout(() => done.current(), EXPAND_MS);
    return () => {
      window.clearTimeout(id);
      expand.cancel();
      fade.cancel();
    };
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
    <Stage background={<BakedBackground name="welcome/background" desktop="welcome/background-desktop" />}>
      <h1 className={`${styles.title} ${styles.tablet}`}>Выберите сегмент бизнеса</h1>
      <h1 className={`${styles.title} ${styles.desktop}`}>
        Выберите свою роль
        <br />в мире финансов
      </h1>

      <div className={styles.cards}>
        {roleCards.map((card) => (
          <button
            key={card.id}
            type="button"
            className={`${styles.card} ${styles.welcomeCard} ${styles[card.id]}`}
            style={expanding?.card.id === card.id ? ({ visibility: "hidden" } as CSSProperties) : undefined}
            onClick={(e) => select(card, e.currentTarget)}
          >
            <CardFace card={card} viewed={viewed.has(card.id)} />
          </button>
        ))}
      </div>

      {/* круг планеты перекрывает низ карточек, как в макете */}
      <BakedPlanet name="welcome/planet" top={620} desktop="welcome/planet-desktop" desktopTop={705} />
      <span className={styles.home}><HomeLabel /></span>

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
