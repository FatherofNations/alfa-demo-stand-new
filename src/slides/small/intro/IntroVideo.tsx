"use client";

import { useEffect, useRef, useState } from "react";
import { Picture } from "@/components/Picture/Picture";
import { Entrance } from "@/components/motion/Entrance";
import { LoginTouchId } from "@/slides/small/login/LoginScreens";
import { Dashboard, continueFromIntro } from "@/slides/small/dashboard/Dashboard";
import { fadeOutIntro, getIntroVideo, playIntro, restoreIntroVolume } from "@/lib/introVideo";
import type { SlideProps } from "@/scenarios";
import styles from "./IntroVideo.module.css";

/** Длительность подъёма арки — совпадает с animation в CSS */
const RISE_MS = 1000;
/** Уход: маска сжимается в арку и одновременно арка уезжает вниз (как в CSS) */
const EXIT_MS = 1200;
/** Блоки главной подъезжают, пока арка уходит */
const DASHBOARD_ENTER_MS = 400;
/**
 * Затухание звука: фраза заканчивается на ~9.52 с из 9.92, дальше только музыка —
 * гасим её последние 0.36 с, речь не задевая.
 */
const FADE_S = 0.36;

/**
 * Экран 3 (Figma 6601:578270): видео-вступление.
 * 1) Под аркой — экран 2 (застывший в конечном виде), поэтому слайд начинается не с чёрного:
 *    ролик сразу играет, обрезанный по арке (маска из Figma 6693:375024), и выезжает снизу.
 * 2) Арка поднялась — маска раскрывается, видео заполняет страницу.
 * 3) За EXIT_MS до конца — маска сжимается в арку и одновременно уезжает вниз,
 *    под ней — главная, её блоки подъезжают. Затем onDone: экран 4 растворяется поверх
 *    такой же главной без повторного появления.
 */
export function IntroVideo({ active, onDone }: SlideProps) {
  const holder = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [exiting, setExiting] = useState(false);
  /** Переход уже запущен — ролик не останавливаем, пока слайд растворяется */
  const handedOff = useRef(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // Подключаем общий <video> (он уже разблокирован для звука — см. lib/introVideo)
  useEffect(() => {
    const v = getIntroVideo();
    const box = holder.current;
    if (!box) return;
    v.className = styles.video;
    v.dataset.owner = "intro";
    v.pause();
    v.currentTime = 0;
    box.appendChild(v);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let finish = 0;
    const handOff = () => {
      if (handedOff.current) return;
      handedOff.current = true;
      if (reduce) {
        done.current();
        return;
      }
      setExiting(true);
      finish = window.setTimeout(() => {
        continueFromIntro();
        done.current();
      }, EXIT_MS);
    };
    // timeupdate приходит редко (~4 раза в секунду) — следим за концом каждые 50 мс
    let faded = false;
    const watch = window.setInterval(() => {
      if (!faded && !v.paused && v.duration && v.duration - v.currentTime <= FADE_S) {
        faded = true;
        fadeOutIntro(v, Math.max(0.1, v.duration - v.currentTime - 0.02));
      }
      if (!v.paused && v.duration && v.duration - v.currentTime <= (reduce ? 0 : EXIT_MS / 1000)) handOff();
    }, 50);
    v.addEventListener("ended", handOff);
    return () => {
      window.clearInterval(watch);
      window.clearTimeout(finish);
      v.removeEventListener("ended", handOff);
      v.pause();
      restoreIntroVolume(v);
      delete v.dataset.owner;
      v.remove();
      v.currentTime = 0;
    };
  }, []);

  // Ролик стартует сразу, ещё в арке; когда арка поднялась (и видео пошло) — раскрываем маску
  useEffect(() => {
    if (!active) {
      if (!handedOff.current) getIntroVideo().pause();
      return;
    }
    let cancelled = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started = playIntro(getIntroVideo()).catch(() => undefined);
    const risen = new Promise((r) => window.setTimeout(r, reduce ? 0 : RISE_MS));
    void Promise.all([started, risen]).then(() => !cancelled && setOpen(true));
    return () => {
      cancelled = true;
    };
  }, [active]);

  return (
    <div className={styles.root}>
      {exiting ? (
        <Entrance delay={DASHBOARD_ENTER_MS}>
          <Dashboard />
        </Entrance>
      ) : (
        <div className={styles.still} aria-hidden>
          <LoginTouchId />
        </div>
      )}
      <div className={styles.arch} data-open={open || undefined} data-exit={exiting || undefined}>
        <Picture name="intro/poster" className={styles.poster} priority />
        <div ref={holder} className={styles.holder} />
      </div>
    </div>
  );
}
