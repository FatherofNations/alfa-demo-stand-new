import type { CSSProperties } from "react";

/**
 * Свечения из Figma — круги с Layer blur (feGaussianBlur, σ до ~580px).
 * Живой blur такого радиуса тяжёлый для iPad, поэтому считаем точный профиль
 * размытого круга (свёртка диска с гауссианой) и отдаём его как radial-gradient
 * (свечения карточек) или запекаем в картинку (фоны экранов, scripts/figma/bake-*.mjs).
 *
 * Все величины — пиксели макета; в inline-стилях пишем rem (1rem = 1px макета),
 * т.к. PostCSS inline-стили не обрабатывает.
 */

type Rgb = readonly [number, number, number];

/** Пара Figma-слоёв «normal + color-dodge» одного свечения поверх чёрного */
export type DodgePairSpec = {
  /** центр круга (px макета) в системе координат родителя */
  cx: number;
  cy: number;
  /** радиус круга до размытия */
  r: number;
  /** stdDeviation из экспорта Figma */
  sigma: number;
  color: Rgb | string;
};

/** Экспоненциально масштабированная функция Бесселя I0(x)·e^(−x), Abramowitz & Stegun 9.8.1–9.8.2 */
function besselI0e(x: number) {
  const ax = Math.abs(x);
  if (ax < 3.75) {
    const t = (ax / 3.75) ** 2;
    const i0 =
      1 + t * (3.5156229 + t * (3.0899424 + t * (1.2067492 + t * (0.2659732 + t * (0.0360768 + t * 0.0045813)))));
    return i0 * Math.exp(-ax);
  }
  const t = 3.75 / ax;
  return (
    (0.39894228 +
      t * (0.01328592 + t * (0.00225319 + t * (-0.00157565 + t * (0.00916281 + t * (-0.02057706 + t * (0.02635537 + t * (-0.01647633 + t * 0.00392377)))))))) /
    Math.sqrt(ax)
  );
}

/** Интенсивность (0..1) размытого диска радиуса r на расстоянии d от центра. */
export function blurredDiscIntensity(d: number, r: number, sigma: number) {
  const s2 = sigma * sigma;
  const steps = 240; // Симпсон, чётное число шагов
  const h = r / steps;
  let sum = 0;
  for (let i = 0; i <= steps; i++) {
    const rho = i * h;
    const f = (rho / s2) * Math.exp(-((rho - d) ** 2) / (2 * s2)) * besselI0e((rho * d) / s2);
    sum += f * (i === 0 || i === steps ? 1 : i % 2 ? 4 : 2);
  }
  return Math.min(1, (sum * h) / 3);
}

const cache = new Map<string, string>();

function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Figma рендерит Layer blur заметно уже, чем пишет stdDeviation в SVG-экспорт.
 * Коэффициент подобран по пикселям эталонного рендера экрана выбора сегмента:
 * фон — расхождение ~1.5/255, свечения карточек — до ~5/255 (при k = 1 — до 30/255).
 */
export const FIGMA_BLUR_K = 0.85;

/**
 * Пара слоёв одного свечения — normal и color-dodge — поверх непрозрачного чёрного.
 * Результат смешивания считаем сами (формулы W3C Compositing, в sRGB, как Figma и Chromium)
 * и отдаём непрозрачным градиентом: WebKit/Safari рисует color-dodge по-своему —
 * пересвечивает и превращает дизеринг градиента в рябь.
 */
export function dodgePairGradient(r: number, sigma: number, color: Rgb | string) {
  const key = `dodge|${r}|${sigma}|${color}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rgb = typeof color === "string" ? hexToRgb(color) : color;
  const extent = r + 3.5 * sigma;
  const N = 64;
  const stops: string[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const a = i === N ? 0 : blurredDiscIntensity(extent * u, r, sigma);
    const ch = rgb.map((c255) => {
      const c = c255 / 255;
      const base = a * c; // normal-слой поверх чёрного
      const dodge = base === 0 ? 0 : c >= 1 ? 1 : Math.min(1, base / (1 - c));
      return Math.round(((1 - a) * base + a * dodge) * 255);
    });
    stops.push(`rgb(${ch.join(" ")}) ${(u * 100).toFixed(2)}%`);
  }
  const css = `radial-gradient(circle closest-side, ${stops.join(", ")})`;
  cache.set(key, css);
  return css;
}

/** Стиль div со свечением «normal + color-dodge» поверх чёрного (см. dodgePairGradient). */
export function dodgePairStyle({ cx, cy, r, sigma: exported, color }: DodgePairSpec): CSSProperties {
  const sigma = exported * FIGMA_BLUR_K;
  const extent = r + 3.5 * sigma;
  return {
    position: "absolute",
    left: `${cx - extent}rem`,
    top: `${cy - extent}rem`,
    width: `${extent * 2}rem`,
    height: `${extent * 2}rem`,
    backgroundImage: dodgePairGradient(r, sigma, color),
    pointerEvents: "none",
  };
}

/** Перевод значения из px макета в rem для inline-стилей. */
export const px = (v: number) => `${v}rem`;
