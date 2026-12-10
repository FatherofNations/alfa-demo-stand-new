"use client";

import { Children, useLayoutEffect, useRef, type ReactNode } from "react";
import s from "./TabPanels.module.css";

/**
 * Наполнение вкладок дашборда: все ряды лежат друг на друге, открытый проявляется, прежний
 * растворяется; высота плавно подстраивается под открытый ряд — лента операций под ним
 * подъезжает или отъезжает вместе с ним.
 */
export function TabPanels({ active, className, children }: { active: number; className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = root.current;
    const panel = el?.children[active] as HTMLElement | undefined;
    if (!el || !panel) return;
    // первый показ — сразу нужной высоты, без анимации
    if (first.current) el.style.transition = "none";
    el.style.height = `${panel.offsetHeight}px`;
    if (first.current) {
      void el.offsetHeight;
      el.style.transition = "";
      first.current = false;
    }
  }, [active]);
  return (
    <div ref={root} className={className ? `${s.panels} ${className}` : s.panels}>
      {Children.map(children, (child, i) => (
        <div className={s.panel} data-active={i === active || undefined} aria-hidden={i !== active}>
          {child}
        </div>
      ))}
    </div>
  );
}
