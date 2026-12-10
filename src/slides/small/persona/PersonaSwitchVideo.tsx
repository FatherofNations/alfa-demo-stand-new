"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SlideProps } from "@/scenarios";
import { personaVideo } from "@/lib/personaVideo";
import { Picture } from "@/components/Picture/Picture";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { HomeDashboard } from "@/slides/small/home/HomeDashboard";
import styles from "./PersonaSwitchVideo.module.css";

/** Раскрытие из аватарки и сворачивание в аватар, мс */
const EXPAND_MS = 950;
/** Сворачивание: сжатие в кружок по центру + полёт в аватар */
const COLLAPSE_MS = 950;
/** Доля сворачивания: к этому моменту ролик сжат в кружок */
const SHRINK_END = 0.42;
/** Доля сворачивания, с которой центр уже едет к аватару (сжатие ещё идёт) */
const FLY_START = 0.14;
/** Кружок по центру экрана, дизайн-px */
const ORB = 200;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Сжатие в кружок: мягко трогается и быстро доходит (ease-in-out) */
const shrinkAt = (t: number) => {
  const x = clamp01(t / SHRINK_END);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
};
/** Полёт в духе iOS: быстро срывается и долго дотормаживает у цели, без перелёта */
const landAt = (t: number) => {
  const x = clamp01(t);
  return (1 - Math.exp(-5 * x)) / (1 - Math.exp(-5));
};
/** Пауза на дашборде после сворачивания — и плеер идёт дальше */
const AFTER_MS = 350;
/** Запас сверх длины ролика: если видео не стартовало или застряло — всё равно сворачиваемся */
const SAFETY_MS = 13000;
/** Пружина iOS без перелёта */
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
/**
 * Кадр в аватаре — лицо крупно, как в макете (кроп 0.351/0.052, сторона 0.281 кадра 16:9).
 * В квадрате с object-fit: cover и object-position 50% 30% виден кусок x 420…1500, y 0…1080
 * (кадр 1920×1080) — лицо в нём в точке (48.5%, 30.2%), нужный кроп вдвое меньше.
 */
const FACE = { origin: "48.5% 30.2%" }; // + translate(1.5%, 19.8%) scale(2) в конце сжатия

/** Откуда раскрываемся: аватарка «Предприниматель» в «Вид главной» на уходящем слайде */
const FROM = '[data-role="Предприниматель"] [class*="rolePortrait"]';
/** Куда сворачиваемся: аватар профиля в правом верхнем углу дашборда */
const TO = '[data-part="topbar"] picture:last-child img';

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
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const avatar = useRef<HTMLDivElement>(null);
  /** Дашборд под роликом показываем, когда ролик закрыл весь экран */
  const [home, setHome] = useState(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // до первой отрисовки: иначе на кадр мелькнул бы раскрытый на весь экран ролик
  useLayoutEffect(() => {
    const el = root.current;
    const b = box.current;
    const v = personaVideo();
    const face = avatar.current;
    const slot = host.current;
    if (!active || !el || !b || !v || !face || !slot) return;
    // тот же <video>, что грузился на экране бухгалтера: первый кадр уже декодирован
    v.className = styles.video;
    slot.append(v);
    const page = el.closest<HTMLElement>("[data-page-frame]");
    if (!page) return;
    const quick = reducedMotion();
    // с запасом в 2px за края: при дробном масштабе страницы иначе остаётся светлая полоска
    const BLEED = 2;
    const full: Box = {
      left: -BLEED,
      top: -BLEED,
      width: page.offsetWidth + BLEED * 2,
      height: page.offsetHeight + BLEED * 2,
      borderRadius: "0px",
    };
    const timers: number[] = [];
    // пока шарик не прилетел, в шапке — только логотип компании, без аватара и его выреза:
    // вырез появится вместе с шариком (его светлый ободок), а не «под» ним
    const slotAvatar = el.querySelector<HTMLElement>('[data-part="topbar"] picture:last-child');
    if (slotAvatar && !quick) slotAvatar.style.visibility = "hidden";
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
      // в прямоугольничке выбранной персоны сразу кадр ролика: портрет уходит за долю секунды,
      // а ролик уже играет, пока экран раскрывается
      anims.push(face.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: "ease-out", fill: "both" }));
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
      // Ролик сжимается в кружок к центру экрана и, не дожидаясь конца сжатия, уже летит
      // в аватар профиля: размер и положение центра идут по своим кривым, кадры считаем сами.
      const N = 48;
      const cx0 = full.left + full.width / 2;
      const cy0 = full.top + full.height / 2;
      const cx1 = end.left + end.width / 2;
      const cy1 = end.top + end.height / 2;
      const keys: Keyframe[] = [];
      const zoomKeys: Keyframe[] = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        // размер: до кружка — за SHRINK, дальше — к аватару с дотормаживанием
        const sh = shrinkAt(t);
        const fl = landAt((t - SHRINK_END) / (1 - SHRINK_END));
        const w = lerp(lerp(full.width, ORB, sh), end.width, fl);
        const h = lerp(lerp(full.height, ORB, sh), end.height, fl);
        const r = lerp(lerp(0, ORB / 2, sh), end.width / 2, fl);
        // центр: трогается чуть позже начала сжатия и плавно садится в аватар
        const mv = landAt((t - FLY_START) / (1 - FLY_START));
        const cx = lerp(cx0, cx1, mv);
        const cy = lerp(cy0, cy1, mv);
        keys.push({ ...px({ left: cx - w / 2, top: cy - h / 2, width: w, height: h, borderRadius: `${r}px` }), offset: t });
        zoomKeys.push({ transform: `translate(${1.5 * sh}%, ${19.8 * sh}%) scale(${1 + sh})`, offset: t });
      }
      anims.push(b.animate(keys, { duration: COLLAPSE_MS, fill: "both" }));
      // пока сжимается, кадр наезжает на лицо — в кружке тот же кроп, что и у картинки профиля
      const f = frame.current;
      if (f) {
        f.style.transformOrigin = FACE.origin;
        anims.push(f.animate(zoomKeys, { duration: COLLAPSE_MS, fill: "both" }));
      }
      // у самой цели появляется светлый ободок, как у аватара профиля; последний кадр остаётся —
      // аватар профиля нарезан из него же, поэтому подмены картинки нет
      anims.push(b.animate([{ borderWidth: "0px" }, { borderWidth: "0px", offset: 0.65 }, { borderWidth: "2px" }], { duration: COLLAPSE_MS, easing: "ease-out", fill: "both" }));
      // шарик сел — под ним настоящий аватар (тот же кадр и тот же ободок), дальше слайд с дашбордом
      timers.push(window.setTimeout(() => slotAvatar && (slotAvatar.style.visibility = ""), COLLAPSE_MS));
      timers.push(window.setTimeout(() => done.current(), COLLAPSE_MS + AFTER_MS));
    };
    v.addEventListener("ended", collapse);
    timers.push(window.setTimeout(collapse, SAFETY_MS));

    return () => {
      stopped = true;
      v.removeEventListener("ended", collapse);
      v.pause();
      v.remove();
      timers.forEach((t) => window.clearTimeout(t));
      anims.forEach((a) => a.cancel());
      if (slotAvatar) slotAvatar.style.visibility = "";
    };
  }, [active]);

  return (
    <div ref={root} className={styles.stage}>
      <div className={styles.home} data-on={home || undefined} aria-hidden={!home}>
        <HomeDashboard />
      </div>
      <div ref={box} className={styles.box}>
        <div ref={frame} className={styles.frame}>
          <Picture name="persona/switch-first" className={styles.poster} priority />
          <div ref={host} className={styles.host} />
        </div>
        <div ref={avatar} className={styles.avatar}>
          <Picture name="accountant/avatar-entrepreneur" className={styles.poster} />
        </div>
      </div>
    </div>
  );
}
