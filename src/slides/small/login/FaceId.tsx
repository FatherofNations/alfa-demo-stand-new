"use client";

import { useEffect, useId, useRef } from "react";
import { reducedMotion } from "@/components/motion/reducedMotion";

/*
 * Глиф Face ID (Figma 6948:113850, face-id xxl, 64×64), пересобранный обводками,
 * чтобы его можно было анимировать как в iOS: «сканирование» → уголки рамки
 * скругляются и смыкаются в круг с поворотом, черты лица гаснут → в круге
 * рисуется галочка.
 *
 * Рамка — один <rect> со штрихом из четырёх видимых отрезков (уголков).
 * Отрезки центрированы на скруглениях; растим скругление до круга и
 * закрываем промежутки — получаем окружность.
 */

const SW = 3.56; // толщина штриха как у глифа
const C = { x: 32, y: 32.6 }; // центр рамки
const S = 39.76; // сторона рамки по оси штриха
const R0 = 5.4; // скругление уголков в покое
const ARM = 5.3; // прямой «ус» уголка после скругления
const CIRCLE = 0.86; // круг чуть меньше рамки, как в iOS

/** Тайминги, мс */
const SCAN = 650; // лицо «узнаётся»: лёгкое покачивание
const MORPH = 520; // рамка → круг
const CHECK = 380; // галочка
const CHECK_AT = SCAN + MORPH - 140;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
/** Пружинка с лёгким перелётом — для «щелчка» в конце */
const easeBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

type Parts = {
  frame: SVGRectElement;
  face: SVGGElement;
  check: SVGPathElement;
  root: SVGGElement;
};

/** Состояние рамки при морфинге m ∈ [0, 1] */
function frameAt(m: number) {
  const size = S * (1 - (1 - CIRCLE) * m);
  const r = R0 + (size / 2 - R0) * m;
  const straight = size - 2 * r;
  const arc = (Math.PI * r) / 2;
  const quarter = straight + arc;
  const gap0 = Math.max(0, straight - 2 * ARM);
  const gap = gap0 * (1 - m);
  const vis = quarter - gap;
  return { size, r, dash: `${vis} ${gap}`, offset: (arc + vis) / 2 };
}

function render(p: Parts, t: number) {
  // 1. Сканирование: черты лица чуть «оглядываются», глиф дышит
  const scan = clamp(t / SCAN);
  const wobble = Math.sin(scan * Math.PI * 2) * (1 - scan);
  const breathe = 1 - 0.06 * Math.sin(scan * Math.PI);
  // 2. Морфинг рамки
  const m = easeInOut(clamp((t - SCAN) / MORPH));
  const f = frameAt(m);
  p.frame.setAttribute("x", String(C.x - f.size / 2));
  p.frame.setAttribute("y", String(C.y - f.size / 2));
  p.frame.setAttribute("width", String(f.size));
  p.frame.setAttribute("height", String(f.size));
  p.frame.setAttribute("rx", String(f.r));
  p.frame.setAttribute("stroke-dasharray", f.dash);
  p.frame.setAttribute("stroke-dashoffset", String(f.offset));
  p.frame.style.transform = `rotate(${-120 * m}deg)`;
  // черты лица: сдвиг взгляда во время сканирования, затем сжимаются и гаснут
  const fade = easeOut(clamp((t - SCAN) / (MORPH * 0.55)));
  p.face.style.opacity = String(1 - fade);
  p.face.style.transform = `translate(${wobble * 2.6}px, ${-1.2 * Math.sin(scan * Math.PI)}px) scale(${1 - 0.5 * fade})`;
  // 3. Галочка дорисовывается, затем весь глиф коротко «щёлкает»
  const c = easeOut(clamp((t - CHECK_AT) / CHECK));
  p.check.style.strokeDashoffset = String(1 - c);
  p.check.style.opacity = c > 0 ? "1" : "0";
  const pop = clamp((t - CHECK_AT - CHECK * 0.6) / 260);
  const popScale = pop > 0 && pop < 1 ? 1 + 0.08 * Math.sin(easeBack(pop) * Math.PI) : 1;
  p.root.style.transform = `scale(${breathe * popScale})`;
}

const TOTAL = CHECK_AT + CHECK + 300;

/**
 * play — проиграть анимацию; done — сразу показать итог (галочку) без анимации;
 * onComplete — вызывается, когда галочка дорисована и «щёлкнула» (галочка остаётся).
 */
export function FaceId({
  play = false,
  done = false,
  onComplete,
  className,
}: {
  play?: boolean;
  done?: boolean;
  onComplete?: () => void;
  className?: string;
}) {
  const id = `faceid-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const frame = useRef<SVGRectElement>(null);
  const face = useRef<SVGGElement>(null);
  const check = useRef<SVGPathElement>(null);
  const root = useRef<SVGGElement>(null);
  const complete = useRef(onComplete);
  useEffect(() => {
    complete.current = onComplete;
  });

  useEffect(() => {
    const parts = { frame: frame.current, face: face.current, check: check.current, root: root.current };
    if (!parts.frame || !parts.face || !parts.check || !parts.root) return;
    const p = parts as Parts;
    // итог зафиксирован — галочка остаётся и при уходе со слайда
    if (done) {
      render(p, TOTAL);
      return;
    }
    if (!play) {
      render(p, 0);
      return;
    }
    if (reducedMotion()) {
      render(p, TOTAL);
      const id = window.setTimeout(() => complete.current?.(), 600);
      return () => window.clearTimeout(id);
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = now - t0;
      render(p, Math.min(t, TOTAL));
      if (t < TOTAL) raf = requestAnimationFrame(tick);
      else complete.current?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play, done]);

  const rest = frameAt(0);
  const origin = { transformBox: "view-box", transformOrigin: `${C.x}px ${C.y}px` } as const;

  return (
    <svg className={className} width="100%" height="100%" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="32" y1="10.94" x2="32" y2="54.26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF48C9" />
          <stop offset="1" stopColor="#FF1418" />
        </linearGradient>
      </defs>
      <g ref={root} style={origin} stroke={`url(#${id})`} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round">
        <rect
          ref={frame}
          x={C.x - rest.size / 2}
          y={C.y - rest.size / 2}
          width={rest.size}
          height={rest.size}
          rx={rest.r}
          strokeDasharray={rest.dash}
          strokeDashoffset={rest.offset}
          style={origin}
        />
        <g ref={face} style={origin}>
          {/* глаза */}
          <path d="M23.57 26.3V29.31M40.36 26.3V29.31" />
          {/* нос */}
          <path d="M32.43 25.9V32.9C32.43 34.27 31.75 34.87 30.4 34.87H29.9" />
          {/* улыбка */}
          <path d="M25.6 39.63C27.2 41.5 29.6 42.34 31.88 42.34C34.2 42.34 36.6 41.4 38.14 39.63" />
        </g>
        <path
          ref={check}
          d="M23.2 33.4L29.4 39.4L41.2 26.4"
          pathLength={1}
          strokeDasharray="1 1"
          style={{ strokeDashoffset: 1, opacity: 0 }}
        />
      </g>
    </svg>
  );
}
