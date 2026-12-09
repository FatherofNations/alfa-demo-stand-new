"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { reducedMotion } from "./reducedMotion";
import s from "./Camera.module.css";

/**
 * Простые «движения камеры» по готовой странице — прокрутка и приближение.
 * Страница сама умеет сдвигать контент (`scrollY` → transform у data-part="content"),
 * обёртки лишь включают плавность и момент старта.
 */

/** true через `ms` после того, как слайд стал активным (сразу — при reduced motion) */
export function useLater(active: boolean, ms: number) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!active) return;
    const id = setTimeout(() => setOn(true), reducedMotion() ? 0 : ms);
    return () => clearTimeout(id);
  }, [active, ms]);
  return on;
}

/** Плавная прокрутка: обёртка анимирует transform у [data-part="content"] внутри */
export function Scroll({ children }: { children: ReactNode }) {
  return <div className={s.scroll}>{children}</div>;
}

/**
 * Приближение к точке страницы: `focus` — точка (x, y) в координатах кадра 1600×900 (числа)
 * или в CSS-единицах от страницы (строки, напр. "100%" — правый край), которая остаётся на месте, `scale` — во сколько раз. Всплывающие окна страницы ([data-popover])
 * проявляются, когда камера почти доехала.
 */
export function Zoom({
  on,
  focus,
  scale,
  popover,
  children,
}: {
  on: boolean;
  focus: [number | string, number | string];
  scale: number;
  /** Открыть всплывающие окна сейчас; не задано — сами, когда камера почти доехала */
  popover?: boolean;
  children: ReactNode;
}) {
  const style = {
    transformOrigin: focus.map((v) => (typeof v === "number" ? `${v}rem` : v)).join(" "),
    transform: on ? `scale(${scale})` : undefined,
  } as CSSProperties;
  return (
    <div
      className={s.zoom}
      style={style}
      data-zoomed={on || undefined}
      data-popover-state={popover === undefined ? undefined : popover ? "open" : "closed"}
    >
      {children}
    </div>
  );
}
