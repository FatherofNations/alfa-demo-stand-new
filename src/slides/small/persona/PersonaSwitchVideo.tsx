"use client";

import { useEffect, useRef } from "react";
import type { SlideProps } from "@/scenarios";
import { asset } from "@/lib/basePath";
import styles from "./PersonaSwitchVideo.module.css";

/** Запас сверх длины ролика: если видео не стартовало или застряло — всё равно идём дальше, мс */
const SAFETY_MS = 13000;

/**
 * Переход между персонами: после выбора «Предприниматель» в «Вид главной» бухгалтера
 * на весь экран играет ролик (бухгалтер → предприниматель), по его концу плеер сам
 * переходит к дашборду предпринимателя.
 */
export function PersonaSwitchVideo({ active, onDone }: SlideProps) {
  const video = useRef<HTMLVideoElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (!active) {
      v.pause();
      return;
    }
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      done.current();
    };
    v.currentTime = 0;
    v.play().catch(() => {});
    v.addEventListener("ended", finish);
    const id = window.setTimeout(finish, SAFETY_MS);
    return () => {
      v.removeEventListener("ended", finish);
      window.clearTimeout(id);
    };
  }, [active]);

  return (
    <div className={styles.stage} data-active={active || undefined}>
      <video
        ref={video}
        className={styles.video}
        src={asset("/video/persona-switch.mp4")}
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        aria-label="Смена персоны: бухгалтер — предприниматель"
      />
    </div>
  );
}
