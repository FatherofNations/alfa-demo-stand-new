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
 * страницу. Анимации входа страницы сразу доводятся до конца: под скелетом страница уже стоит
 * в конечном виде, и когда он растворяется, ничего не подъезжает и не скачет — блоки встают
 * ровно туда, где были их заглушки.
 */

/** Сколько держим скелет и сколько он растворяется, мс */
const HOLD_MS = 1300;
const FADE_MS = 450;

/** С чего начинаем собирать блоки (внутри контейнера) */
const ROOTS = '[data-part="sidebar"], [data-part="topbar"], [data-part="content"], [data-part="assistant-bar"], [data-part="panel"]';
/** Блок крупнее этого (дизайн-px) — дробим на детей */
const SPLIT_W = 900;
const SPLIT_H = 360;
const MAX_BLOCKS = 400;
/** В меню дробим всё выше одной строки — заглушка на каждый пункт */
const SIDEBAR_SPLIT = { w: 400, h: 60 };

type Block = { x: number; y: number; w: number; h: number; r: number };

const hasOwnText = (el: Element) =>
  Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());

/** Непрозрачность цвета из getComputedStyle */
const alpha = (c: string) => {
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (!m) return c === "transparent" ? 0 : 1;
  const parts = m[1].split(/[\s,/]+/).filter(Boolean);
  return parts.length > 3 ? parseFloat(parts[3]) : 1;
};

/** У элемента своя «коробка»: фон, картинка-фон, рамка или тень — в скелете он целым блоком */
const boxed = (el: Element) => {
  if (el instanceof SVGElement || el instanceof HTMLImageElement || el instanceof HTMLVideoElement || el instanceof HTMLCanvasElement || el.tagName === "PICTURE") return true;
  const cs = getComputedStyle(el);
  return (
    alpha(cs.backgroundColor) > 0.02 ||
    cs.backgroundImage !== "none" ||
    parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth) + parseFloat(cs.borderLeftWidth) > 0 ||
    cs.boxShadow !== "none"
  );
};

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

    // анимации входа — сразу в конечное положение и там остаются: замер = итоговая вёрстка
    host.getAnimations({ subtree: true }).forEach((a) => {
      const end = Number(a.effect?.getComputedTiming().endTime);
      if (Number.isFinite(end) && end > 0) a.finish();
    });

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
    /** Рамка текста элемента: собственные текстовые узлы (без детей) — по самим буквам */
    const addOwnText = (el: Element) => {
      for (const node of Array.from(el.childNodes)) {
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        add(range.getBoundingClientRect(), 8);
      }
    };
    /**
     * Блоки скелета — по настоящей вёрстке, один в один:
     * - крупный контейнер (больше split) — дробим на детей;
     * - «коробка» (фон, рамка, тень: карточка, кнопка, плашка) — одним блоком её размера;
     * - без коробки (строка меню, подпись, группа) — по содержимому: иконки и картинки —
     *   своими рамками, текст — по буквам.
     */
    const walk = (el: Element, depth: number, split = { w: SPLIT_W, h: SPLIT_H }) => {
      if (found.length >= MAX_BLOCKS || !visible(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return;
      const kids = Array.from(el.children).filter((c) => !(c instanceof SVGElement && depth > 0));
      const big = r.width / scale > split.w || r.height / scale > split.h;
      if (depth < 6 && big && kids.length && !hasOwnText(el)) {
        kids.forEach((c) => walk(c, depth + 1, split));
        return;
      }
      if (boxed(el) || depth >= 14) {
        add(r, radiusOf(el));
        return;
      }
      if (!kids.length) {
        if (hasOwnText(el)) addOwnText(el);
        else add(r, radiusOf(el));
        return;
      }
      kids.forEach((c) => walk(c, depth + 1, split));
      addOwnText(el);
    };
    host.querySelectorAll(ROOTS).forEach((el) => {
      if (curtain.contains(el)) return;
      // меню — по пунктам (строки ~48 px); шапка и контент — карточками
      if (el.matches('[data-part="sidebar"]')) {
        Array.from(el.children).forEach((c) => walk(c, 1, SIDEBAR_SPLIT));
      } else {
        walk(el, 0);
      }
    });

    // фон — как у загруженной страницы: берём самый глубокий слой, который закрывает почти весь
    // экран и залит цветом (у финэксперта внешняя подложка серее, а видна внутренняя рамка)
    const hostBox = host.getBoundingClientRect();
    const area = hostBox.width * hostBox.height;
    let color = "";
    let el = host.firstElementChild;
    while (el && !curtain.contains(el)) {
      const box = el.getBoundingClientRect();
      const visible =
        Math.max(0, Math.min(box.right, hostBox.right) - Math.max(box.left, hostBox.left)) *
        Math.max(0, Math.min(box.bottom, hostBox.bottom) - Math.max(box.top, hostBox.top));
      if (visible < area * 0.85) break;
      const c = getComputedStyle(el).backgroundColor;
      if (alpha(c) > 0.98) color = c;
      el = Array.from(el.children).find((c) => !curtain.contains(c)) ?? null;
    }
    if (color) setBg(color);
    setSize({ w: host.offsetWidth, h: host.offsetHeight });
    setBlocks(found);

    const quick = reducedMotion();
    const t1 = window.setTimeout(() => setLeaving(true), quick ? 600 : HOLD_MS);
    const t2 = window.setTimeout(() => {
      setGone(true);
      onDone?.();
    }, (quick ? 600 : HOLD_MS) + FADE_MS);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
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
      // пока скелет на экране, слайд занят — «Далее» ждёт загрузки
      data-cue-busy=""
      style={{ background: bg, transitionDuration: `${FADE_MS}ms` }}
      aria-hidden
    >
      {blocks && (
        <svg className={s.svg} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
          <defs>
            {/* полоса блика поперёк диагонали; едет из левого верхнего угла в правый нижний */}
            <linearGradient id="skeleton-shine" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={w} y2={h}>
              {/* широкая мягкая полоса: плавно нарастает и гаснет, без резкой кромки */}
              <stop offset="0.28" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.4" stopColor="#fff" stopOpacity="0.22" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.5" />
              <stop offset="0.6" stopColor="#fff" stopOpacity="0.22" />
              <stop offset="0.72" stopColor="#fff" stopOpacity="0" />
              {/* проход только по видимой части — без пустого хода за краями */}
              <animateTransform
                attributeName="gradientTransform"
                type="translate"
                from={`${-0.65 * w} ${-0.65 * h}`}
                to={`${0.65 * w} ${0.65 * h}`}
                dur="2.4s"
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
