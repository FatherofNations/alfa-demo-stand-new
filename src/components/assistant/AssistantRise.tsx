"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import s from "./AssistantRise.module.css";

/**
 * Переход «главная → умный поиск» (как в alfa-discovery-prototype, роль «Предприниматель»):
 *  - сайдбар и контент главной съезжают на 24px вниз и гаснут, фон становится #f2f3f5;
 *  - логотип и кнопки шапки перелетают на свои места в шапке ассистента (FLIP по data-flip);
 *  - фон шапки проявляется, белая панель выезжает снизу.
 *
 * `from` — страница-источник с data-part="sidebar|topbar|content" и data-flip-элементами;
 * `children` — AssistantShell (data-part="header-bg|panel", те же data-flip-ключи).
 * `reverse` — обратный переход «ассистент закрывается → главная» тем же движением назад.
 */

const START_MS = 180;
const MOVE_MS = 580;
const EASE = "cubic-bezier(.32,.72,0,1)";
/** Когда панель почти встала — можно начинать диалог */
const OPENED_MS = START_MS + MOVE_MS - 120;

type Stage = "from" | "run" | "open";

export function AssistantRise({
  active,
  from,
  children,
  onOpened,
  reverse = false,
}: {
  active: boolean;
  from: ReactNode;
  children: ReactNode;
  /** Переход почти закончен (панель встала / ушла) — можно запускать следующее */
  onOpened?: () => void;
  reverse?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage>("from");
  const openedRef = useRef(onOpened);
  useEffect(() => {
    openedRef.current = onOpened;
  });

  useEffect(() => {
    if (!active) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      const id = setTimeout(() => {
        setStage("open");
        openedRef.current?.();
      });
      return () => clearTimeout(id);
    }
    const t1 = setTimeout(() => setStage("run"), START_MS);
    const t2 = setTimeout(() => openedRef.current?.(), OPENED_MS);
    const t3 = setTimeout(() => setStage("open"), START_MS + MOVE_MS + 120);
    return () => [t1, t2, t3].forEach(clearTimeout);
  }, [active]);

  // Анимации ставим в том же кадре, где CSS переключился на конечное состояние
  useLayoutEffect(() => {
    if (stage !== "run") return;
    const el = root.current;
    if (!el) return;
    const src = el.querySelector<HTMLElement>(`.${s.from}`)!;
    const dst = el.querySelector<HTMLElement>(`.${s.to}`)!;
    const scale = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
    const anims: Animation[] = [];
    // Рамки для FLIP меряем до запуска анимаций: в обратную сторону сайдбар главной сразу
    // встаёт на +24px (fill: both), и логотип прилетел бы ниже своего места, а потом прыгнул
    const flips = [...dst.querySelectorAll<HTMLElement>("[data-flip]")].map((to) => {
      const fromEl = src.querySelector<HTMLElement>(`[data-flip='${to.dataset.flip}']`);
      return { to, fromEl, a: fromEl?.getBoundingClientRect(), b: to.getBoundingClientRect() };
    });
    // В обратную сторону — те же кадры задом наперёд; панель уходит первой, главная — следом
    const run = (node: Element | null, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
      if (!node) return;
      const o = reverse ? { ...opts, delay: opts.delay === 60 ? 0 : (opts.delay ?? 0) + 90 } : opts;
      anims.push(node.animate(reverse ? [...frames].reverse() : frames, { easing: EASE, fill: "both", ...o }));
    };

    // Главная уходит
    src.querySelectorAll("[data-part='sidebar'], [data-part='content']").forEach((n) => {
      run(n, [{ transform: "none" }, { transform: "translateY(24rem)" }], { duration: MOVE_MS });
      run(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 });
    });
    run(src.querySelector("[data-part='topbar']"), [{ opacity: 1 }, { opacity: 0 }], {
      duration: 240,
      easing: "ease-out",
    });
    run(src.firstElementChild, [{}, { backgroundColor: "#f2f3f5" }], { duration: 360, easing: "ease-out" });

    // Шапка ассистента
    run(dst.querySelector("[data-part='header-bg']"), [{ opacity: 0 }, { opacity: 1 }], {
      duration: 360,
      easing: "ease-out",
    });
    flips.forEach(({ to, fromEl, a, b }) => {
      if (!fromEl || !a) {
        run(to, [{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: 200, easing: "ease-out" });
        return;
      }
      const dx = (a.left - b.left) / scale;
      const dy = (a.top + a.height / 2 - (b.top + b.height / 2)) / scale;
      fromEl.style.visibility = "hidden";
      // data-flip-scale — элемент меняет и размер (разделители шапки: 24px → 40px по высоте)
      const resize = to.hasAttribute("data-flip-scale")
        ? ` scale(${a.width / b.width || 1}, ${a.height / b.height || 1})`
        : "";
      run(to, [{ transform: `translate(${dx}px, ${dy}px)${resize}` }, { transform: "none" }], { duration: MOVE_MS });
    });

    // Панель выезжает снизу
    run(dst.querySelector("[data-part='panel']"), [{ transform: "translateY(100%)" }, { transform: "none" }], {
      duration: MOVE_MS,
      delay: 60,
    });

    return () => {
      anims.forEach((a) => a.cancel());
      src.querySelectorAll<HTMLElement>("[data-flip]").forEach((n) => (n.style.visibility = ""));
    };
  }, [stage, reverse]);

  return (
    <div ref={root} className={s.root} data-stage={stage} data-reverse={reverse || undefined}>
      {(reverse || stage !== "open") && <div className={s.from}>{from}</div>}
      {(!reverse || stage !== "open") && <div className={s.to}>{children}</div>}
    </div>
  );
}
