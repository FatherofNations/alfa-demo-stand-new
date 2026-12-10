"use client";

import { demoUser } from "@/lib/demoUser";
import { useEffect, useState } from "react";
import { Picture } from "@/components/Picture/Picture";
import styles from "./PersonaCard.module.css";

export type PersonaCardProps = {
  title: string;
  lines: string[];
  photo: "mmb" | "ksb";
};

type Layer = { key: number; title: string; lines: string[]; leaving: boolean };

/** Сколько длится смена подписи — совпадает с анимациями в CSS */
const SWAP_MS = 560;

/**
 * Figma 6779:198900 и 6779:198904 — карточка «чьими глазами смотрим» справа от ноутбука (только десктоп).
 * При входе в плеер подъезжает вслед за ноутбуком; когда персона меняется (Предприниматель → Бухгалтер),
 * старая подпись уходит вверх с растворением, новая приходит снизу — плашка остаётся на месте.
 */
export function PersonaCard({ title, lines, photo }: PersonaCardProps) {
  const [layers, setLayers] = useState<Layer[]>([{ key: 0, title, lines, leaving: false }]);

  // смена персоны — прямо при рендере (без лишнего прохода через эффект)
  const current = layers[layers.length - 1];
  if (current.title !== title || current.lines.join("\n") !== lines.join("\n")) {
    setLayers([
      ...layers.filter((l) => !l.leaving).map((l) => ({ ...l, leaving: true })),
      { key: current.key + 1, title, lines, leaving: false },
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
        <Picture name={`player/persona-${photo}`} className={styles.portrait} alt={demoUser.firstName} />
      </div>
      <div className={styles.role}>
        {layers.map((l) => (
          <div
            key={l.key}
            className={`${styles.text} ${l.leaving ? styles.leave : l.key > 0 ? styles.enter : ""}`}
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
