"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { reducedMotion } from "@/components/motion/reducedMotion";
import s from "./SkeletonCurtain.module.css";

/**
 * Скелетная загрузка при первом показе страницы — по мотивам Skeleton из core-components
 * (серая заливка rgba(15 25 55 / .1), скругление 8, лёгкая пульсация), плюс диагональный блик
 * из левого верхнего угла в правый нижний.
 *
 * Кладётся последним ребёнком в контейнер страницы и закрывает его: блоки скелета снимаются
 * с настоящей вёрстки (меню, шапка, карточки контента) — крупно, без отдельной разметки на каждую
 * страницу. Анимации входа страницы на это время ставятся на паузу и стартуют, когда скелет уходит.
 */

/** Сколько держим скелет и сколько он растворяется, мс */
const HOLD_MS = 1300;
const FADE_MS = 450;

/** С чего начинаем собирать блоки (внутри контейнера) */
const ROOTS = '[data-part="sidebar"], [data-part="topbar"], [data-part="content"], [data-part="assistant-bar"], [data-part="panel"]';
/** Блок крупнее этого (дизайн-px) — дробим на детей */
const SPLIT_W = 900;
const SPLIT_H = 360;
const MAX_BLOCKS = 90;

type Block = { x: number; y: number; w: number; h: number; r: number };

const hasOwnText = (el: Element) =>
  Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());

const visible = (el: Element) => {
  const cs = getComputedStyle(el);
  return cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05;
};

export function SkeletonCurtain({ onDone }: { onDone?: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [blocks, setBlocks] = useState<Block[] | null>(null);
  const [size, setSize] = useState({ w: 1600, h: 900 });
  const [bg, setBg] = useState("#f2f3f5");
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useLayoutEffect(() => {
    const curtain = root.current;
    const host = curtain?.parentElement;
    if (!curtain || !host) return;
    const box = host.getBoundingClientRect();
    const scale = box.width / host.offsetWidth || 1;

    // анимации входа: на замер — в конечное положение, на время скелета — в начало и на паузу
    const anims = host.getAnimations({ subtree: true }).filter((a) => {
      const end = Number(a.effect?.getComputedTiming().endTime);
      return Number.isFinite(end) && end > 0;
    });
    for (const a of anims) a.currentTime = Number(a.effect!.getComputedTiming().endTime);

    const found: Block[] = [];
    const add = (r: DOMRect, radius: number) => {
      const x = (r.left - box.left) / scale;
      const y = (r.top - box.top) / scale;
      const w = r.width / scale;
      const h = r.height / scale;
      // только то, что на экране и не пылинка
      const x0 = Math.max(0, x);
      const y0 = Math.max(0, y);
      const x1 = Math.min(host.offsetWidth, x + w);
      const y1 = Math.min(host.offsetHeight, y + h);
      if (x1 - x0 < 16 || y1 - y0 < 10) return;
      found.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, r: Math.min(radius, (y1 - y0) / 2) });
    };
    const radiusOf = (el: Element) => {
      const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) / (box.width / host.offsetWidth || 1);
      return Number.isFinite(r) && r > 0 ? Math.max(8, r) : 8;
    };
    const walk = (el: Element, depth: number) => {
      if (found.length >= MAX_BLOCKS || !visible(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return;
      const kids = Array.from(el.children).filter((c) => !(c instanceof SVGElement && depth > 0));
      const big = r.width / scale > SPLIT_W || r.height / scale > SPLIT_H;
      if (depth < 5 && big && kids.length && !hasOwnText(el)) {
        kids.forEach((c) => walk(c, depth + 1));
        return;
      }
      // строка текста — по самому тексту, а не по всей ширине колонки
      if (hasOwnText(el) && !kids.length) {
        const range = document.createRange();
        range.selectNodeContents(el);
        add(range.getBoundingClientRect(), 8);
        return;
      }
      add(r, radiusOf(el));
    };
    host.querySelectorAll(ROOTS).forEach((el) => {
      if (curtain.contains(el)) return;
      // меню и шапка — их строки по отдельности; контент — карточками
      if (el.matches('[data-part="sidebar"]')) {
        Array.from(el.children).forEach((c) => walk(c, 1));
      } else {
        walk(el, 0);
      }
    });

    for (const a of anims) {
      a.currentTime = 0;
      a.pause();
    }
    const page = host.firstElementChild;
    const color = page ? getComputedStyle(page).backgroundColor : "";
    if (color && color !== "rgba(0, 0, 0, 0)") setBg(color);
    setSize({ w: host.offsetWidth, h: host.offsetHeight });
    setBlocks(found);

    const quick = reducedMotion();
    const t1 = window.setTimeout(() => {
      setLeaving(true);
      anims.forEach((a) => a.play());
    }, quick ? 600 : HOLD_MS);
    const t2 = window.setTimeout(() => {
      setGone(true);
      onDone?.();
    }, (quick ? 600 : HOLD_MS) + FADE_MS);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      anims.forEach((a) => a.playState === "paused" && a.play());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- один раз при показе
  }, []);

  if (gone) return null;
  const { w, h } = size;
  return (
    <div
      ref={root}
      className={s.curtain}
      data-leaving={leaving || undefined}
      style={{ background: bg, transitionDuration: `${FADE_MS}ms` }}
      aria-hidden
    >
      {blocks && (
        <svg className={s.svg} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
          <defs>
            {/* полоса блика поперёк диагонали; едет из левого верхнего угла в правый нижний */}
            <linearGradient id="skeleton-shine" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={w} y2={h}>
              <stop offset="0.36" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
              <stop offset="0.64" stopColor="#fff" stopOpacity="0" />
              <animateTransform
                attributeName="gradientTransform"
                type="translate"
                from={`${-w} ${-h}`}
                to={`${w} ${h}`}
                dur="1.5s"
                repeatCount="indefinite"
                calcMode="spline"
                keyTimes="0;1"
                keySplines="0.45 0 0.55 1"
              />
            </linearGradient>
          </defs>
          <g className={s.base}>
            {blocks.map((b, i) => (
              <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx={b.r} />
            ))}
          </g>
          <g fill="url(#skeleton-shine)">
            {blocks.map((b, i) => (
              <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx={b.r} />
            ))}
          </g>
        </svg>
      )}
    </div>
  );
}
