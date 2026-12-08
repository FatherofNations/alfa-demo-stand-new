"use client";

import { useEffect, useId, useRef, useState } from "react";
import { EdgeDots } from "./EdgeDots";
import styles from "./Onboarding.module.css";

/** Сколько длится уход (самый долгий слой — свечение по краю), мс */
const LEAVE_MS = 750;

function Arrow({ dir }: { dir: "left" | "right" }) {
  return (
    <svg className={styles.arrow} width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path
        d={dir === "right" ? "M4 10h12m0 0-5-5m5 5-5 5" : "M16 10H4m0 0 5-5m-5 5 5 5"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Кольцо «коснитесь здесь» — как круг касания в сценарии (TapCue), с расходящейся волной */
function TapRing() {
  const id = `ob-ring-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <span className={styles.ring} aria-hidden>
      <span className={styles.wave} />
      <svg viewBox="0 0 79 79" fill="none">
        <circle cx="39.5" cy="39.5" r="33" strokeWidth="9" stroke={`url(#${id})`} />
        <defs>
          <linearGradient id={id} x1="20" y1="0" x2="58" y2="79" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FF2D5B" />
            <stop offset="0.548" stopColor="#FF26F1" />
            <stop offset="1" stopColor="#FF203A" />
          </linearGradient>
        </defs>
      </svg>
    </span>
  );
}

/**
 * Онбординг плеера v2: по периметру — мягкое свечение градиентом Альфы, а поверх него сетка
 * точек (полутон), по которой от краёв к центру бегут волны (EdgeDots), посередине проводится линия, а половины
 * подписаны — «Назад» и «Далее» с пульсирующим кругом касания. Любое касание или клавиша —
 * всё плавно гаснет, дальше листаем касаниями.
 */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // клавиши (ведущий с пультом/клавиатурой) тоже закрывают
  useEffect(() => {
    if (leaving) return;
    const onKey = () => setLeaving(true);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leaving]);

  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => done.current(), LEAVE_MS);
    return () => window.clearTimeout(id);
  }, [leaving]);

  return (
    <div
      className={styles.root}
      data-leaving={leaving || undefined}
      role="dialog"
      aria-modal="true"
      aria-label="Как листать сценарий"
      onPointerUp={() => setLeaving(true)}
    >
      <div className={styles.scrim} />
      <div className={styles.glow} />
      <EdgeDots className={styles.dots} />

      <div className={styles.divider} />

      <div className={styles.side} data-side="left">
        <TapRing />
        <span className={styles.chip}>
          <Arrow dir="left" />
          Назад
        </span>
        <span className={styles.hint}>левая половина экрана</span>
      </div>
      <div className={styles.side} data-side="right">
        <TapRing />
        <span className={styles.chip}>
          Далее
          <Arrow dir="right" />
        </span>
        <span className={styles.hint}>правая половина экрана</span>
      </div>

      <div className={styles.caption}>
        <h2>Листайте касанием</h2>
        <p>Справа — следующий шаг сценария, слева — предыдущий</p>
      </div>

      <span className={styles.start}>Коснитесь экрана, чтобы начать</span>
    </div>
  );
}
