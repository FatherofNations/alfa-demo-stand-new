"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Picture } from "@/components/Picture/Picture";
import { Entrance } from "@/components/motion/Entrance";
import { LoginFaceIdDone } from "@/slides/small/login/LoginScreens";
import { Dashboard, OfferCard, continueFromIntro } from "@/slides/small/dashboard/Dashboard";
import { fadeOutIntro, getIntroVideo, playIntro, restoreIntroVolume } from "@/lib/introVideo";
import type { SlideProps } from "@/scenarios";
import styles from "./IntroVideo.module.css";

/** Длительность подъёма арки — совпадает с animation в CSS */
const RISE_MS = 1000;
/** Уход: видео сжимается в первый баннер главной; переход кончается вместе с роликом */
const EXIT_MS = 1200;
/** Сжатие видео в баннер (чуть короче ухода — последний кадр успевает постоять на месте) */
const MORPH_MS = 1100;
const MORPH_EASE = "cubic-bezier(0.65, 0, 0.3, 1)";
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
 * 3) За EXIT_MS до конца видео, не останавливаясь, сжимается в первый баннер главной
 *    («Снижаем ставку», в нём — последний кадр ролика): рамка-маска стягивается к карточке
 *    со скруглением, сам ролик уменьшается и встаёт на место картинки баннера; под ним
 *    проявляются красный фон, затемнение и текст карточки. Главная вокруг тем временем
 *    подъезжает блоками. Затем onDone: экран 4 растворяется поверх такой же главной.
 */
export function IntroVideo({ active, onDone }: SlideProps) {
  const root = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const morph = useRef<HTMLDivElement>(null);
  const dash = useRef<HTMLDivElement>(null);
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
      v.getAnimations().forEach((a) => a.cancel());
      v.removeAttribute("style");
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

  // Видео → баннер: меряем карточку на главной (раскладка без transform — Entrance её ещё двигает)
  useLayoutEffect(() => {
    if (!exiting) return;
    const box = root.current;
    const layer = morph.current;
    const card = dash.current?.querySelector<HTMLElement>('[data-offer="acquiring"]');
    const art = card?.querySelector<HTMLElement>("[data-offer-art]");
    const v = getIntroVideo();
    if (!box || !layer || !card || !art || v.parentElement !== holder.current) return;
    const at = (el: HTMLElement) => {
      let x = 0;
      let y = 0;
      for (let n: HTMLElement | null = el; n && n !== box; n = n.offsetParent as HTMLElement | null) {
        x += n.offsetLeft;
        y += n.offsetTop;
      }
      return { x, y };
    };
    const W = box.offsetWidth;
    const H = box.offsetHeight;
    const c = { ...at(card), w: card.offsetWidth, h: card.offsetHeight };
    const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0;
    const a = { x: c.x + art.offsetLeft, y: c.y + art.offsetTop, w: art.offsetWidth };

    // Ролик — честный 16:9-прямоугольник, накрывающий страницу (выглядит как object-fit: cover),
    // чтобы сжатие было одним масштабом без пересчёта обрезки
    const vw = Math.max(W, (H * 16) / 9);
    const vh = (vw * 9) / 16;
    const vx = (W - vw) / 2;
    const vy = (H - vh) / 2;
    Object.assign(v.style, {
      inset: "auto",
      left: `${vx}px`,
      top: `${vy}px`,
      width: `${vw}px`,
      height: `${vh}px`,
      transformOrigin: "0 0",
    });
    const k = a.w / vw;
    const opts: KeyframeAnimationOptions = { duration: MORPH_MS, easing: MORPH_EASE, fill: "both" };
    const anims = [
      v.animate([{ transform: "none" }, { transform: `translate(${a.x - vx}px, ${a.y - vy}px) scale(${k})` }], opts),
      layer.animate(
        [
          { clipPath: "inset(0px 0px 0px 0px round 0px)" },
          { clipPath: `inset(${c.y}px ${W - c.x - c.w}px ${H - c.y - c.h}px ${c.x}px round ${radius}px)` },
        ],
        opts,
      ),
    ];
    // Фон и «лицо» карточки встают на её место и проявляются ко второй половине сжатия
    layer.querySelectorAll<HTMLElement>("[data-morph-card]").forEach((el) => {
      Object.assign(el.style, { left: `${c.x}px`, top: `${c.y}px`, width: `${c.w}px`, height: `${c.h}px` });
      const late = el.dataset.morphCard === "face";
      anims.push(
        el.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: MORPH_MS * (late ? 0.4 : 0.5),
          delay: MORPH_MS * (late ? 0.6 : 0.45),
          easing: "ease-out",
          fill: "both",
        }),
      );
    });
    return () => anims.forEach((x) => x.cancel());
  }, [exiting]);

  return (
    <div ref={root} className={styles.root} data-exit={exiting || undefined}>
      {exiting ? (
        <div ref={dash} className={styles.dash}>
          <Entrance delay={DASHBOARD_ENTER_MS}>
            <Dashboard />
          </Entrance>
        </div>
      ) : (
        <div className={styles.still} aria-hidden>
          <LoginFaceIdDone />
        </div>
      )}
      <div className={styles.arch} data-open={open || undefined} data-exit={exiting || undefined}>
        <Picture name="intro/poster" className={styles.poster} priority />
        <div ref={morph} className={styles.morph}>
          {exiting && <span className={styles.morphCard} data-morph-card="bg" />}
          <div ref={holder} className={styles.holder} />
          {exiting && (
            <div className={styles.morphCard} data-morph-card="face">
              <OfferCard kind="acquiring" bare />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
