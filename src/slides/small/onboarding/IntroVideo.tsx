"use client";

import { useEffect, useRef } from "react";
import type { SlideProps } from "@/scenarios";
import { introVideoUrl } from "@/lib/introVideo";
import styles from "./IntroVideo.module.css";

/** Запас сверх длины ролика (86 с): если видео не стартовало или застряло — всё равно идём дальше, мс */
const SAFETY_MS = 95_000;

/**
 * Временно вместо экранов 3–5 ММБ: ролик входа (после Face ID → «Я — Альфа-Интеллект» → регистрация →
 * выбор вида главной → «Готовлю приятные бонусы...»). По концу плеер сам идёт к дашборду бухгалтера.
 * Файл предзагружается с открытия прототипа (группа intro в precache).
 */
export function IntroVideo({ active, onDone }: SlideProps) {
  const video = useRef<HTMLVideoElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    // выбор WebM/MP4 зависит от браузера — ставим на клиенте
    if (!v.getAttribute("src")) v.src = introVideoUrl();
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
    <div className={styles.stage}>
      <video
        ref={video}
        className={styles.video}
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        aria-label="Вход: знакомство с Альфа-Интеллектом, регистрация и выбор вида главной"
      />
    </div>
  );
}
