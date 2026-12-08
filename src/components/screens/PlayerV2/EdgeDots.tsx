"use client";

import { useEffect, useRef } from "react";

/** Шаг сетки точек, CSS px */
const STEP = 8;
/** Глубина свечения от края, CSS px */
const DEPTH = 120;
/** Наибольший радиус точки у самого края, CSS px */
const MAX_R = 1.45;
/** Длина волны и период волн, бегущих от края к центру */
const WAVE_PX = 72;
const WAVE_S = 2.8;
/** Мягкость углов: расстояние до края — сглаженный минимум по четырём краям */
const SOFT = 22;
/** Полный оборот градиента по периметру, с */
const SPIN_S = 9;

const COLORS: [number, string][] = [
  [0, "#ff2d5b"],
  [0.22, "#ff26f1"],
  [0.4, "#ff8a5c"],
  [0.62, "#ff203a"],
  [0.82, "#ff26f1"],
  [1, "#ff2d5b"],
];

/**
 * Свечение по периметру из точек (полутон): сетка точек у краёв экрана, чем ближе к краю —
 * тем точка крупнее; от краёв к центру плавно бегут волны яркости. Точки окрашены градиентом
 * Альфы, который медленно поворачивается вокруг центра — как живое свечение по краю.
 * Рисуется одним путём за кадр; углы — без скругления, свечение уходит в самые углы экрана.
 */
export function EdgeDots({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let dpr = 1;
    /** точки в полосе у краёв: x, y, расстояние до ближайшего края */
    let dots = new Float32Array(0);

    const layout = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      // сетка от центра, чтобы рисунок был симметричным
      const ox = (w / 2) % STEP;
      const oy = (h / 2) % STEP;
      const list: number[] = [];
      for (let y = oy; y < h; y += STEP) {
        for (let x = ox; x < w; x += STEP) {
          // сглаженный минимум: в углах контуры скругляются, без квадратного «ящика» и шва
          const s =
            Math.exp(-x / SOFT) + Math.exp(-y / SOFT) + Math.exp(-(w - x) / SOFT) + Math.exp(-(h - y) / SOFT);
          const e = Math.max(0, -SOFT * Math.log(s));
          if (e < DEPTH) list.push(x, y, e);
        }
      }
      dots = Float32Array.from(list);
    };

    const paint = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, w, h);
      ctx.beginPath();
      const phase = t / WAVE_S;
      for (let i = 0; i < dots.length; i += 3) {
        const e = dots[i + 2];
        const k = 1 - e / DEPTH;
        const base = k * k * (3 - 2 * k); // плавный спад к центру
        const wave = 0.5 + 0.5 * Math.cos(2 * Math.PI * (e / WAVE_PX - phase));
        const v = base * (0.5 + 0.5 * wave);
        if (v < 0.1) continue;
        const r = MAX_R * Math.pow(v, 0.75);
        ctx.moveTo(dots[i] + r, dots[i + 1]);
        ctx.arc(dots[i], dots[i + 1], r, 0, Math.PI * 2);
      }
      ctx.fillStyle = "#fff";
      ctx.fill();
      // окрашиваем точки градиентом, повёрнутым на угол времени
      ctx.globalCompositeOperation = "source-in";
      const angle = ((t / SPIN_S) % 1) * Math.PI * 2;
      let g: CanvasGradient;
      if (typeof ctx.createConicGradient === "function") {
        g = ctx.createConicGradient(angle, w / 2, h / 2);
      } else {
        const R = Math.hypot(w, h) / 2;
        g = ctx.createLinearGradient(
          w / 2 - Math.cos(angle) * R,
          h / 2 - Math.sin(angle) * R,
          w / 2 + Math.cos(angle) * R,
          h / 2 + Math.sin(angle) * R,
        );
      }
      for (const [o, c] of COLORS) g.addColorStop(o, c);
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    };

    layout();
    const ro = new ResizeObserver(() => {
      layout();
      if (still) paint(0);
    });
    ro.observe(canvas);

    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      paint((now - t0) / 1000);
      raf = requestAnimationFrame(frame);
    };
    if (still) paint(0);
    else raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden />;
}
