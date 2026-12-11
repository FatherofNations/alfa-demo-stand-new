"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Picture, type AssetName } from "@/components/Picture/Picture";
import { reducedMotion } from "@/components/motion/reducedMotion";
import styles from "./PersonaSwitch.module.css";

/** Раскрытие из аватарки и сворачивание в аватар, мс */
const EXPAND_MS = 950;
/** Сворачивание: сжатие в кружок по центру + полёт в аватар */
const COLLAPSE_MS = 950;
/** Доля сворачивания: к этому моменту кадр сжат в кружок */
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

export type PersonaSwitchProps = {
  active: boolean;
  onDone: () => void;
  /** Откуда раскрываемся: портрет выбранной персоны на уходящем слайде */
  from: string;
  /** Куда сворачиваемся: аватар профиля на новом дашборде (селектор внутри children) */
  to: string;
  /** Портрет в аватарке на старте — уходит за долю секунды, открывая кадр */
  fromImage: AssetName;
  /** Кадр на весь экран (16:9): постер ролика или сам кадр, если ролика нет */
  poster: AssetName;
  /** Ролик персоны (один <video> на приложение, грузится заранее) */
  video?: () => HTMLVideoElement | undefined;
  /** Без ролика: сколько держать кадр на весь экран, мс (камера медленно наезжает) */
  hold?: number;
  /**
   * Лицо в кадре: точка, к которой кадр наезжает при сжатии, и сдвиг (%), чтобы в кружке
   * оказался тот же кроп, что и у аватара профиля
   */
  face: { origin: string; shift: [number, number] };
  /** Аватар профиля не нарезан из кадра — проявляем его у самой цели поверх кружка */
  toImage?: AssetName;
  /** Светлый ободок у аватара профиля (2px) */
  ring?: boolean;
  /** Новый дашборд под раскрытием */
  children: ReactNode;
};

/**
 * Смена персоны общим элементом, как в iOS: портрет выбранной персоны раскрывается на весь
 * экран и превращается в ролик (или кадр); затем кадр сжимается в кружок и садится в аватар
 * профиля в шапке нового дашборда — и плеер идёт дальше.
 * Уходящий слайд держится под раскрытием (enter: "cut" в сценарии).
 */
export function PersonaSwitch({ active, onDone, from, to, fromImage, poster, video, hold = 2600, face, toImage, ring = true, children }: PersonaSwitchProps) {
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const avatar = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLDivElement>(null);
  /** Дашборд под кадром показываем, когда кадр закрыл весь экран */
  const [home, setHome] = useState(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // до первой отрисовки: иначе на кадр мелькнул бы раскрытый на весь экран кадр
  useLayoutEffect(() => {
    const el = root.current;
    const b = box.current;
    const facePortrait = avatar.current;
    const slot = host.current;
    if (!active || !el || !b || !facePortrait || !slot) return;
    const v = video?.();
    if (v) {
      // тот же <video>, что грузился на уходящем слайде: первый кадр уже декодирован
      v.className = styles.video;
      slot.append(v);
    }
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
    // пока кружок не прилетел, на месте аватара профиля пусто: он появится вместе с кружком
    const slotAvatar = el.querySelector<HTMLElement>(to)?.closest<HTMLElement>("picture");
    if (slotAvatar && !quick) slotAvatar.style.visibility = "hidden";
    const anims: Animation[] = [];
    let stopped = false;

    // 1. Раскрытие из портрета на уходящем слайде
    const carousel = el.closest('[aria-roledescription="карусель"]');
    const start = carousel?.querySelector(`[aria-hidden="true"] ${from}`);
    if (v) {
      v.currentTime = 0;
      v.play().catch(() => {});
    }
    if (start && !quick) {
      const s = boxOf(start, page, "0px");
      s.borderRadius = `${s.width * 0.3}px`; // ≈ суперэллипс аватарки
      anims.push(b.animate([px(s), px(full)], { duration: EXPAND_MS, easing: EASE, fill: "both" }));
      anims.push(b.animate([{ borderRadius: s.borderRadius }, { borderRadius: "56px", offset: 0.65 }, { borderRadius: "0px" }], { duration: EXPAND_MS, easing: EASE, fill: "both" }));
      // в прямоугольничке выбранной персоны сразу кадр: портрет уходит за долю секунды
      anims.push(facePortrait.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: "ease-out", fill: "both" }));
    } else {
      Object.assign(b.style, px(full));
      facePortrait.style.opacity = "0";
    }
    timers.push(window.setTimeout(() => setHome(true), quick ? 0 : EXPAND_MS));
    // без ролика кадр живёт: камера медленно наезжает, пока он на весь экран
    const f = frame.current;
    if (!v && f && !quick) {
      f.style.transformOrigin = face.origin;
      anims.push(f.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }], { duration: EXPAND_MS + hold, easing: "ease-out", fill: "both" }));
    }

    // 2. Конец ролика (или выдержки) → сворачиваемся в аватар профиля на дашборде
    const collapse = () => {
      if (stopped) return;
      stopped = true;
      const end = el.querySelector(to);
      if (!end || quick) {
        timers.push(window.setTimeout(() => done.current(), quick ? 0 : AFTER_MS));
        b.style.opacity = "0";
        return;
      }
      const e = boxOf(end, page, "0px");
      e.borderRadius = `${e.width / 2}px`;
      // Кадр сжимается в кружок к центру экрана и, не дожидаясь конца сжатия, уже летит
      // в аватар профиля: размер и положение центра идут по своим кривым, кадры считаем сами.
      const N = 48;
      const cx0 = full.left + full.width / 2;
      const cy0 = full.top + full.height / 2;
      const cx1 = e.left + e.width / 2;
      const cy1 = e.top + e.height / 2;
      const base = v ? 1 : 1.06;
      const keys: Keyframe[] = [];
      const zoomKeys: Keyframe[] = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const sh = shrinkAt(t);
        const fl = landAt((t - SHRINK_END) / (1 - SHRINK_END));
        const w = lerp(lerp(full.width, ORB, sh), e.width, fl);
        const h = lerp(lerp(full.height, ORB, sh), e.height, fl);
        const r = lerp(lerp(0, ORB / 2, sh), e.width / 2, fl);
        const mv = landAt((t - FLY_START) / (1 - FLY_START));
        const cx = lerp(cx0, cx1, mv);
        const cy = lerp(cy0, cy1, mv);
        keys.push({ ...px({ left: cx - w / 2, top: cy - h / 2, width: w, height: h, borderRadius: `${r}px` }), offset: t });
        zoomKeys.push({ transform: `translate(${face.shift[0] * sh}%, ${face.shift[1] * sh}%) scale(${lerp(base, 2, sh)})`, offset: t });
      }
      anims.push(b.animate(keys, { duration: COLLAPSE_MS, fill: "both" }));
      // пока сжимается, кадр наезжает на лицо — в кружке тот же кроп, что и у аватара профиля
      if (f) {
        f.style.transformOrigin = face.origin;
        anims.push(f.animate(zoomKeys, { duration: COLLAPSE_MS, fill: "both" }));
      }
      if (ring) {
        anims.push(b.animate([{ borderWidth: "0px" }, { borderWidth: "0px", offset: 0.65 }, { borderWidth: "2px" }], { duration: COLLAPSE_MS, easing: "ease-out", fill: "both" }));
      }
      // аватар профиля не из кадра — у самой цели кружок перетекает в него
      const tg = target.current;
      if (toImage && tg) {
        anims.push(tg.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: COLLAPSE_MS, easing: "ease-out", fill: "both" }));
      }
      // кружок сел — под ним настоящий аватар, дальше слайд с дашбордом
      timers.push(window.setTimeout(() => slotAvatar && (slotAvatar.style.visibility = ""), COLLAPSE_MS));
      timers.push(window.setTimeout(() => done.current(), COLLAPSE_MS + AFTER_MS));
    };
    if (v) {
      v.addEventListener("ended", collapse);
      timers.push(window.setTimeout(collapse, SAFETY_MS));
    } else {
      timers.push(window.setTimeout(collapse, quick ? 0 : EXPAND_MS + hold));
    }

    return () => {
      stopped = true;
      if (v) {
        v.removeEventListener("ended", collapse);
        v.pause();
        v.remove();
      }
      timers.forEach((t) => window.clearTimeout(t));
      anims.forEach((a) => a.cancel());
      if (slotAvatar) slotAvatar.style.visibility = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- параметры перехода не меняются за показ
  }, [active]);

  return (
    <div ref={root} className={styles.stage}>
      <div className={styles.home} data-on={home || undefined} aria-hidden={!home}>
        {children}
      </div>
      <div ref={box} className={styles.box}>
        <div ref={frame} className={styles.frame}>
          <Picture name={poster} className={styles.poster} priority />
          <div ref={host} className={styles.host} />
        </div>
        {toImage && (
          <div ref={target} className={`${styles.avatar} ${styles.target}`}>
            <Picture name={toImage} className={styles.poster} />
          </div>
        )}
        <div ref={avatar} className={styles.avatar}>
          <Picture name={fromImage} className={styles.poster} />
        </div>
      </div>
    </div>
  );
}
