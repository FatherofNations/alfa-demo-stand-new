"use client";

import { demoUser } from "@/lib/demoUser";
import { useEffect, useState } from "react";
import { Picture } from "@/components/Picture/Picture";
import type { Persona } from "@/scenarios";
import styles from "./PersonaCard.module.css";

type Layer = Persona & { key: number; leaving: boolean };

/** Смена портрета и подписи синхронизирована с анимациями в CSS. */
const SWAP_MS = 560;
const transition = (layer: Layer) => layer.leaving ? styles.leave : layer.key > 0 ? styles.enter : "";

/**
 * Figma 6779:198900 и 6779:198904 — карточка «чьими глазами смотрим» справа от ноутбука (только десктоп).
 * При смене роли портрет и подпись уходят вместе. Плашка остаётся на месте.
 */
export function PersonaCard(persona: Persona) {
  const [layers, setLayers] = useState<Layer[]>([{ ...persona, key: 0, leaving: false }]);

  // смена персоны — прямо при рендере (без лишнего прохода через эффект)
  const current = layers[layers.length - 1];
  if (current.photo !== persona.photo || current.title !== persona.title || current.lines !== persona.lines) {
    setLayers([
      { ...current, leaving: true },
      { ...persona, key: current.key + 1, leaving: false },
    ]);
  }

  // ушедшие слои убираем, когда доиграли
  useEffect(() => {
    if (!layers.some((l) => l.leaving)) return;
    const timer = window.setTimeout(() => setLayers((prev) => prev.filter((l) => !l.leaving)), SWAP_MS);
    return () => window.clearTimeout(timer);
  }, [layers]);

  return (
    <aside className={styles.card} aria-live="polite">
      <div className={styles.photo}>
        {layers.map((layer) => (
          <Picture
            key={layer.key}
            name={`player/persona-${layer.photo}`}
            className={`${styles.portrait} ${transition(layer)}`}
            alt={layer.leaving ? "" : demoUser.firstName}
          />
        ))}
      </div>
      <div className={styles.role}>
        {layers.map((l) => (
          <div
            key={l.key}
            className={`${styles.text} ${transition(l)}`}
            aria-hidden={l.leaving || undefined}
          >
            <h2>{l.title}</h2>
            <p>{l.lines.join("\n")}</p>
          </div>
        ))}
      </div>
    </aside>
  );
}
