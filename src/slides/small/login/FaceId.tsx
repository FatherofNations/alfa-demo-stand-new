"use client";

import { useEffect, useId, useRef } from "react";
import { reducedMotion } from "@/components/motion/reducedMotion";

/*
 * Глиф Face ID (Figma 6948:113850, face-id xxl, 64×64), пересобранный обводками,
 * чтобы его можно было анимировать как в iOS:
 *  1) сканирование — лицо «осматривается» (глаза, нос и улыбка смещаются с параллаксом,
 *     как при повороте головы), по рамке сверху вниз и обратно проходит светящийся луч,
 *     плитка под глифом мягко светится;
 *  2) уголки рамки скругляются и смыкаются в круг с поворотом, черты лица гаснут;
 *  3) в круге рисуется галочка, плитка коротко пружинит («хаптик»), от неё расходится волна.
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
const SCAN = 1150; // лицо «узнаётся»: осматривается, луч проходит по рамке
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
  eyes: SVGGElement;
  nose: SVGGElement;
  mouth: SVGGElement;
  face: SVGGElement;
  beam: SVGGElement;
  ripple: SVGCircleElement;
  check: SVGPathElement;
  root: SVGGElement;
  /** плитка под глифом (родитель svg) — свечение и «хаптик» */
  tile: HTMLElement | null;
};

/** Колокол 0 → 1 → 0 на отрезке [0, 1] */
const bell = (t: number) => Math.sin(clamp(t) * Math.PI);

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
  // 1. Сканирование: голова «поворачивается» влево-вправо — черты смещаются с параллаксом
  // (нос ближе к камере — сильнее), глиф дышит, луч ходит по рамке
  const scan = clamp(t / SCAN);
  const look = Math.sin(scan * Math.PI * 2) * bell(scan);
  const nod = Math.sin(scan * Math.PI * 3) * bell(scan) * 0.6;
  const breathe = 1 - 0.05 * bell(scan);
  p.eyes.style.transform = `translate(${look * 2.4}px, ${nod * 0.8}px)`;
  p.nose.style.transform = `translate(${look * 3.4}px, ${nod * 1.1}px)`;
  p.mouth.style.transform = `translate(${look * 1.8}px, ${nod * 0.6}px) scale(${1 - Math.abs(look) * 0.08}, 1)`;
  // луч: вниз и обратно за время сканирования, проявляется и гаснет по краям
  const sweep = 0.5 - 0.5 * Math.cos(scan * Math.PI * 2);
  p.beam.style.transform = `translateY(${-17 + 34 * sweep}px)`;
  p.beam.style.opacity = String(0.9 * bell(scan) ** 0.6);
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
  p.face.style.transform = `scale(${1 - 0.5 * fade})`;
  // 3. Галочка дорисовывается, затем весь глиф коротко «щёлкает»
  const c = easeOut(clamp((t - CHECK_AT) / CHECK));
  p.check.style.strokeDashoffset = String(1 - c);
  p.check.style.opacity = c > 0 ? "1" : "0";
  const pop = clamp((t - CHECK_AT - CHECK * 0.6) / 260);
  const popScale = pop > 0 && pop < 1 ? 1 + 0.08 * Math.sin(easeBack(pop) * Math.PI) : 1;
  p.root.style.transform = `scale(${breathe * popScale})`;
  // волна успеха расходится от круга
  const w = clamp((t - CHECK_AT - CHECK * 0.4) / 620);
  p.ripple.setAttribute("r", String(17 + 26 * easeOut(w)));
  p.ripple.style.opacity = w > 0 && w < 1 ? String(0.5 * (1 - w)) : "0";
  // плитка: розовое свечение во время сканирования; на галочке — короткий «хаптик» с отдачей
  if (p.tile) {
    const glow = bell(scan) * 0.7 + (pop > 0 ? 0.55 * (1 - pop) : 0);
    p.tile.style.boxShadow = glow
      ? `0 0 0 ${2 * glow}px rgba(255, 72, 201, ${0.12 * glow}), 0 10px 36px rgba(255, 40, 110, ${0.28 * glow})`
      : "";
    const haptic = pop > 0 && pop < 1 ? 1 + 0.06 * Math.sin(easeBack(pop) * Math.PI) - 0.03 * Math.sin(pop * Math.PI * 3) * (1 - pop) : 1;
    p.tile.style.transform = haptic === 1 ? "" : `scale(${haptic})`;
  }
}

const TOTAL = CHECK_AT + CHECK + 650;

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
  const eyes = useRef<SVGGElement>(null);
  const nose = useRef<SVGGElement>(null);
  const mouth = useRef<SVGGElement>(null);
  const beam = useRef<SVGGElement>(null);
  const ripple = useRef<SVGCircleElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const complete = useRef(onComplete);
  useEffect(() => {
    complete.current = onComplete;
  });

  useEffect(() => {
    const parts = {
      frame: frame.current,
      eyes: eyes.current,
      nose: nose.current,
      mouth: mouth.current,
      face: face.current,
      beam: beam.current,
      ripple: ripple.current,
      check: check.current,
      root: root.current,
      tile: svg.current?.parentElement ?? null,
    };
    if (Object.entries(parts).some(([k, v]) => k !== "tile" && !v)) return;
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
    <svg ref={svg} className={className} width="100%" height="100%" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="32" y1="10.94" x2="32" y2="54.26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF48C9" />
          <stop offset="1" stopColor="#FF1418" />
        </linearGradient>
        {/* луч сканирования: светлая середина, розовые края */}
        <linearGradient id={`${id}-beam`} x1="14" y1="0" x2="50" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF48C9" stopOpacity="0" />
          <stop offset="0.5" stopColor="#FF48C9" />
          <stop offset="1" stopColor="#FF48C9" stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-50%" y="-400%" width="200%" height="900%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
        <clipPath id={`${id}-clip`}>
          <rect x={C.x - S / 2 + 1} y={C.y - S / 2 + 1} width={S - 2} height={S - 2} rx={R0} />
        </clipPath>
      </defs>
      <circle ref={ripple} cx={C.x} cy={C.y} r={17} stroke={`url(#${id})`} strokeWidth={1.6} style={{ opacity: 0 }} />
      <g clipPath={`url(#${id}-clip)`}>
        <g ref={beam} style={{ opacity: 0 }}>
          <rect x={14} y={C.y - 3} width={36} height={6} rx={3} fill={`url(#${id}-beam)`} opacity={0.35} filter={`url(#${id}-glow)`} />
          <rect x={16} y={C.y - 0.6} width={32} height={1.2} rx={0.6} fill={`url(#${id}-beam)`} />
        </g>
      </g>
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
          <g ref={eyes}>
            <path d="M23.57 26.3V29.31M40.36 26.3V29.31" />
          </g>
          <g ref={nose}>
            <path d="M32.43 25.9V32.9C32.43 34.27 31.75 34.87 30.4 34.87H29.9" />
          </g>
          <g ref={mouth} style={origin}>
            <path d="M25.6 39.63C27.2 41.5 29.6 42.34 31.88 42.34C34.2 42.34 36.6 41.4 38.14 39.63" />
          </g>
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
