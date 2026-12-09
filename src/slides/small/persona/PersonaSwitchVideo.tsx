"use client";

import { useEffect, useRef, useState } from "react";
import type { SlideProps } from "@/scenarios";
import { asset } from "@/lib/basePath";
import { Picture } from "@/components/Picture/Picture";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { HomeDashboard } from "@/slides/small/home/HomeDashboard";
import styles from "./PersonaSwitchVideo.module.css";

/** Раскрытие из аватарки и сворачивание в аватар, мс */
const EXPAND_MS = 950;
const COLLAPSE_MS = 900;
/** Пауза на дашборде после сворачивания — и плеер идёт дальше */
const AFTER_MS = 350;
/** Запас сверх длины ролика: если видео не стартовало или застряло — всё равно сворачиваемся */
const SAFETY_MS = 13000;
/** Пружина iOS без перелёта */
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

/** Откуда раскрываемся: аватарка «Предприниматель» в «Вид главной» на уходящем слайде */
const FROM = '[data-role="Предприниматель"] [class*="rolePortrait"]';
/** Куда сворачиваемся: аватар профиля в правом верхнем углу дашборда */
const TO = '[data-part="topbar"] picture:last-child';

type Box = { left: number; top: number; width: number; height: number; borderRadius: string };

/** Прямоугольник элемента в координатах страницы (PageFrame масштабирован transform'ом) */
function boxOf(el: Element, page: HTMLElement, radius: string): Box {
  const p = page.getBoundingClientRect();
  const k = p.width / page.offsetWidth || 1;
  const r = el.getBoundingClientRect();
  return { left: (r.left - p.left) / k, top: (r.top - p.top) / k, width: r.width / k, height: r.height / k, borderRadius: radius };
}

const px = (b: Box) => ({
  left: `${b.left}px`,
  top: `${b.top}px`,
  width: `${b.width}px`,
  height: `${b.height}px`,
  borderRadius: b.borderRadius,
});

/**
 * Смена персоны (бухгалтер → предприниматель) общим элементом, как в iOS:
 * аватарка «Предприниматель», на которую нажали в «Вид главной», раскрывается на весь
 * экран и превращается в ролик; по концу ролика кадр сворачивается в аватар профиля
 * в правом верхнем углу нового дашборда — и плеер идёт дальше.
 * Уходящий слайд держится под раскрытием (enter: "cut" в сценарии).
 */
export function PersonaSwitchVideo({ active, onDone }: SlideProps) {
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const avatar = useRef<HTMLDivElement>(null);
  /** Дашборд под роликом показываем, когда ролик закрыл весь экран */
  const [home, setHome] = useState(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const el = root.current;
    const b = box.current;
    const v = video.current;
    const face = avatar.current;
    if (!active || !el || !b || !v || !face) return;
    const page = el.closest<HTMLElement>("[data-page-frame]");
    if (!page) return;
    const quick = reducedMotion();
    const full: Box = { left: 0, top: 0, width: page.offsetWidth, height: page.offsetHeight, borderRadius: "0px" };
    const timers: number[] = [];
    const anims: Animation[] = [];
    let stopped = false;

    // 1. Раскрытие из аватарки на уходящем слайде
    const carousel = el.closest('[aria-roledescription="карусель"]');
    const from = carousel?.querySelector(`[aria-hidden="true"] ${FROM}`);
    v.currentTime = 0;
    v.play().catch(() => {});
    if (from && !quick) {
      const start = boxOf(from, page, "0px");
      start.borderRadius = `${start.width * 0.3}px`; // ≈ суперэллипс аватарки
      anims.push(b.animate([px(start), px(full)], { duration: EXPAND_MS, easing: EASE, fill: "both" }));
      anims.push(b.animate([{ borderRadius: start.borderRadius }, { borderRadius: "56px", offset: 0.65 }, { borderRadius: "0px" }], { duration: EXPAND_MS, easing: EASE, fill: "both" }));
      // портрет предпринимателя растворяется в первом кадре ролика
      anims.push(face.animate([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: EXPAND_MS * 0.7, easing: "ease-out", fill: "both" }));
    } else {
      Object.assign(b.style, px(full));
      face.style.opacity = "0";
    }
    timers.push(window.setTimeout(() => setHome(true), quick ? 0 : EXPAND_MS));

    // 2. Конец ролика → сворачиваемся в аватар профиля на дашборде
    const collapse = () => {
      if (stopped) return;
      stopped = true;
      const to = el.querySelector(TO);
      if (!to || quick) {
        timers.push(window.setTimeout(() => done.current(), quick ? 0 : AFTER_MS));
        b.style.opacity = "0";
        return;
      }
      const end = boxOf(to, page, "0px");
      end.borderRadius = `${end.width / 2}px`;
      anims.push(b.animate([px(full), px(end)], { duration: COLLAPSE_MS, easing: EASE, fill: "both" }));
      // скругление растёт сразу, а не к самому концу: карточка, а не эллипс
      anims.push(b.animate([{ borderRadius: "0px" }, { borderRadius: "56px", offset: 0.35 }, { borderRadius: end.borderRadius }], { duration: COLLAPSE_MS, easing: EASE, fill: "both" }));
      // в самом конце кадр растворяется в настоящем аватаре
      anims.push(b.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: COLLAPSE_MS, fill: "both" }));
      timers.push(window.setTimeout(() => done.current(), COLLAPSE_MS + AFTER_MS));
    };
    v.addEventListener("ended", collapse);
    timers.push(window.setTimeout(collapse, SAFETY_MS));

    return () => {
      stopped = true;
      v.removeEventListener("ended", collapse);
      v.pause();
      timers.forEach((t) => window.clearTimeout(t));
      anims.forEach((a) => a.cancel());
    };
  }, [active]);

  return (
    <div ref={root} className={styles.stage}>
      <div className={styles.home} data-on={home || undefined} aria-hidden={!home}>
        <HomeDashboard />
      </div>
      <div ref={box} className={styles.box}>
        <Picture name="persona/switch-first" className={styles.poster} priority />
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
        <div ref={avatar} className={styles.avatar}>
          <Picture name="accountant/avatar-entrepreneur" className={styles.poster} />
        </div>
      </div>
    </div>
  );
}
