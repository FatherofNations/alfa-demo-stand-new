"use client";

import { useEffect, useRef, useState, type AnimationEvent, type PointerEvent } from "react";
import { Picture } from "@/components/Picture/Picture";
import { PageFrame } from "@/components/PageFrame/PageFrame";
import { SkeletonCurtain } from "@/components/Skeleton/SkeletonCurtain";
import type { Slide } from "@/scenarios";
import styles from "./SlideViewport.module.css";

type SlideViewportProps = {
  slides: Slide[];
  index: number;
  /** Свайп влево */
  onNext: () => void;
  /** Слайд сообщил, что досмотрен (видео кончилось); по умолчанию — onNext */
  onDone?: () => void;
  /** Свайп вправо */
  onPrev: () => void;
  className?: string;
};

/** Доля ширины экрана, после которой свайп листает */
const SWIPE_DISTANCE = 0.18;
/** px/мс — быстрый короткий флик тоже листает */
const SWIPE_VELOCITY = 0.35;
/** За какое время (мс) в конце жеста считаем скорость флика */
const VELOCITY_WINDOW = 100;

/**
 * Слайд на экране. gen растёт при каждой смене — повторный заход на слайд монтирует его заново.
 * skeleton — страница показывается впервые за прогон: сначала скелет.
 */
type Shown = { index: number; gen: number; skeleton?: boolean };

/** Слайды со скелетом, уже показанные в этом прогоне (сбрасывается на первом слайде) */
const seenSkeleton = new Set<string>();

const noop = () => {};

/**
 * Экран ноутбука со слайдами. Смена — растворением: новый слайд проявляется поверх
 * уходящего, уходящий снимается по окончании анимации. Живая вёрстка (`component`)
 * монтируется при входе на слайд и получает active/onDone, заглушки — просто картинка.
 * Листание — свайпом (pointer events), кнопками и клавишами плеера.
 */
export function SlideViewport({ slides, index, onNext, onPrev, onDone = onNext, className }: SlideViewportProps) {
  const [view, setView] = useState<{ current: Shown; leaving: Shown | null }>({
    current: { index, gen: 0, skeleton: !!slides[index]?.skeleton },
    leaving: null,
  });
  // Смена слайда — производное состояние: фиксируем уходящий прямо в рендере
  if (view.current.index !== index) {
    const next = slides[index];
    const skeleton = !!next?.skeleton && !seenSkeleton.has(next.id);
    setView({ current: { index, gen: view.current.gen + 1, skeleton }, leaving: view.current });
  }

  // отмечаем показанные страницы; новый прогон с начала — скелеты снова
  const current = view.current;
  const currentSlide = slides[current.index];
  useEffect(() => {
    if (current.index === 0) seenSkeleton.clear();
    if (currentSlide?.skeleton) seenSkeleton.add(currentSlide.id);
  }, [current, currentSlide]);

  const drag = useRef<{
    id: number;
    x0: number;
    y0: number;
    width: number;
    locked?: "x" | "y";
    /** последние точки — для скорости в конце жеста */
    samples: { x: number; t: number }[];
  } | null>(null);

  const onEntered = (e: AnimationEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return; // анимации внутри слайда всплывают сюда же
    setView((v) => (v.leaving ? { ...v, leaving: null } : v));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      samples: [{ x: e.clientX, t: e.timeStamp }],
      width: e.currentTarget.getBoundingClientRect().width,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      d.locked = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (d.locked === "x") {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // указатель уже отпущен — захват не нужен
        }
      }
    }
    if (d.locked !== "x") return;
    d.samples.push({ x: e.clientX, t: e.timeStamp });
    while (d.samples.length > 2 && e.timeStamp - d.samples[0].t > VELOCITY_WINDOW) d.samples.shift();
  };

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.locked !== "x" || e.type === "pointercancel") return;
    const dx = e.clientX - d.x0;
    const first = d.samples[0];
    const velocity = (e.clientX - first.x) / Math.max(1, e.timeStamp - first.t);
    const passed = Math.abs(dx) > d.width * SWIPE_DISTANCE || Math.abs(velocity) > SWIPE_VELOCITY;
    // флик против направления тяги не листает
    if (!passed || Math.sign(velocity) === -Math.sign(dx)) return;
    if (dx < 0) onNext();
    else onPrev();
  };

  const layers = view.leaving ? [view.leaving, view.current] : [view.current];

  return (
    <div
      className={[styles.viewport, className].filter(Boolean).join(" ")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      aria-roledescription="карусель"
    >
      {layers.map((shown) => {
        const slide = slides[shown.index];
        if (!slide) return null;
        const active = shown === view.current;
        const Component = slide.component;
        return (
          <div
            key={`${slide.id}:${shown.gen}`}
            className={styles.slide}
            data-active={active || undefined}
            data-enter={slide.enter}
            onAnimationEnd={active ? onEntered : undefined}
            aria-hidden={!active}
            aria-roledescription="слайд"
            aria-label={`${shown.index + 1} из ${slides.length}`}
          >
            {Component ? (
              <PageFrame>
                <Component active={active} onDone={active ? onDone : noop} />
                {shown.skeleton && <SkeletonCurtain />}
              </PageFrame>
            ) : slide.image ? (
              <Picture name={slide.image} alt={slide.alt} className={styles.image} priority={active} />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
