"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { reducedMotion, scaleOf } from "./reducedMotion";
import s from "./Grow.module.css";

/**
 * Блок, высота которого плавно следует за содержимым: 0 → высота при появлении,
 * «печатает» → текст ответа. Содержимое прижато к низу строки и не обрезается —
 * поэтому лента выше уезжает вверх синхронно с ростом.
 */
export function Grow({
  children,
  className,
  innerClassName,
  duration = 520,
  appear = true,
  collapsed = false,
}: {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  duration?: number;
  /** false — первую высоту не анимировать (блок уже был на экране) */
  appear?: boolean;
  /** true — блок плавно схлопывается до 0 и остаётся схлопнутым (содержимое гасит CSS по data-collapsed) */
  collapsed?: boolean;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const collapsedRef = useRef(collapsed);
  const sync = useRef<() => void>(() => {});

  useLayoutEffect(() => {
    const o = outer.current;
    const el = inner.current;
    if (!o || !el) return;
    let prev = appear ? 0 : el.offsetHeight;
    let anim: Animation | null = null;
    const update = () => {
      const h = collapsedRef.current ? 0 : el.offsetHeight;
      if (h === prev) return;
      // начинаем с текущей (возможно, промежуточной) высоты — без рывка
      const from = anim ? o.getBoundingClientRect().height / scaleOf(o) : prev;
      anim?.cancel();
      prev = h;
      if (reducedMotion()) return;
      anim = o.animate([{ height: `${from}px` }, { height: `${h}px` }], {
        duration,
        easing: "cubic-bezier(.32,.72,0,1)",
      });
      anim.onfinish = () => (anim = null);
    };
    update();
    sync.current = update;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      ro.disconnect();
      anim?.cancel();
    };
  }, [duration, appear]);

  useLayoutEffect(() => {
    collapsedRef.current = collapsed;
    // При замене «печатает» на ответ сохраняем старую высоту до первого кадра.
    // ResizeObserver остаётся для изменений размеров вне React.
    sync.current();
  }, [children, collapsed]);

  return (
    <div
      ref={outer}
      className={[s.row, className].filter(Boolean).join(" ")}
      data-collapsed={collapsed || undefined}
      aria-hidden={collapsed || undefined}
      style={collapsed ? { height: 0, overflow: "hidden" } : undefined}
    >
      <div ref={inner} className={[s.inner, innerClassName].filter(Boolean).join(" ")}>
        {children}
      </div>
    </div>
  );
}
