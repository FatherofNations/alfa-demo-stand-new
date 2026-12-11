#!/usr/bin/env node
/**
 * Фоны экранов выбора роли и финала: синие свечения + «планета», запечённые в картинки.
 *
 *   node scripts/figma/bake-planet-screens.mjs   (после prepare-welcome.mjs — нужна scripts/figma/intermediate/planet-texture.png)
 *
 * Зачем: планета в макете — круг с четырьмя Inner shadow огромного радиуса размытия и текстура
 * в режимах luminosity и soft-light. На iPad все браузеры работают на WebKit, а он рисует эти
 * режимы наложения иначе, чем Figma. Кроме того, inset-тени такого размера тяжелы для GPU.
 * Поэтому считаем картинку сами — по формулам W3C Compositing (в sRGB, как Figma и Chromium).
 *
 * На каждый экран — два файла:
 *   <экран>/background — всё целиком, кроме самого круга планеты, в 1/2 разрешения (в 1/4 у края планеты была видна лесенка);
 *   <экран>/planet     — круг планеты в 2x с прозрачностью снаружи: резкий край и текстура.
 * Круг лежит в слое контента — на экране выбора роли он перекрывает низ карточек, как в макете.
 */
import path from "node:path";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { blurredDiscIntensity, FIGMA_BLUR_K } from "../../src/lib/glow.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const ASSETS = path.join(ROOT, "assets-src");

// Области должны совпадать с Baked.module.css и Baked.tsx.
const BG_SCALE = 0.5;
const PLANET_SCALE = 2;
const DESKTOP_PLANET_SCALE = 2271.336 / 1808.708;
const variants = [
  { name: "welcome", width: 1194, glowY: -101, planetX: -436.52, planetY: 620, planetScale: 1 },
  { name: "final", width: 1194, glowY: -244, planetX: -701, planetY: 396, planetScale: DESKTOP_PLANET_SCALE },
  { name: "welcome", width: 1920, glowY: 0, planetX: -338, planetY: 705, planetScale: DESKTOP_PLANET_SCALE },
  { name: "final", width: 1920, glowY: 0, planetX: -338, planetY: 640, planetScale: DESKTOP_PLANET_SCALE },
];

// ── профиль размытого круга таблицей ─────────────────────────────────────────────
const luts = new Map();
function discProfile(r, sigma) {
  const key = `${r}|${sigma}`;
  if (luts.has(key)) return luts.get(key);
  const extent = r + 5 * sigma;
  const N = 8192;
  const t = Float64Array.from({ length: N + 1 }, (_, i) => blurredDiscIntensity((extent * i) / N, r, sigma));
  const f = (d) => {
    if (d >= extent) return 0;
    const x = (d / extent) * N;
    const i = Math.floor(x);
    return t[i] + (t[i + 1] - t[i]) * (x - i);
  };
  luts.set(key, f);
  return f;
}

/** Свечение <Glow>: профиль обрезан на r + 3.5σ, как CSS-градиент в src/lib/glow.ts */
function glow(cx, cy, r, exportedSigma) {
  const sigma = exportedSigma * FIGMA_BLUR_K;
  const extent = r + 3.5 * sigma;
  const p = discProfile(r, sigma);
  return (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    return d >= extent ? 0 : p(d);
  };
}

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

// ── режимы наложения (W3C Compositing) ────────────────────────────────────────────
const lum = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
function clipColor(c) {
  const l = lum(c);
  const n = Math.min(...c);
  const x = Math.max(...c);
  let out = c;
  if (n < 0) out = out.map((v) => l + ((v - l) * l) / (l - n));
  if (x > 1) out = out.map((v) => l + ((v - l) * (1 - l)) / (x - l));
  return out;
}
const setLum = (c, l) => {
  const d = l - lum(c);
  return clipColor(c.map((v) => v + d));
};
const softLight = (b, s) => {
  if (s <= 0.5) return b - (1 - 2 * s) * b * (1 - b);
  const d = b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b);
  return b + (2 * s - 1) * (d - b);
};

// ── текстура планеты (2x для k = 1, альфа — маска круга Ø1891) ─────────────────────
const tex = await sharp(path.join(ROOT, "scripts/figma/intermediate/planet-texture.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const TEX = { left: 393.547, top: 0, w: 1286.176, h: 336.334 };
/** Билинейная выборка: [r, g, b, a] (цвет без премножения) */
function sampleTexture(gx, gy) {
  const u = ((gx - TEX.left) / TEX.w) * tex.info.width - 0.5;
  const v = ((gy - TEX.top) / TEX.h) * tex.info.height - 0.5;
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const acc = [0, 0, 0, 0];
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const px = x0 + dx;
    const py = y0 + dy;
    if (px < 0 || py < 0 || px >= tex.info.width || py >= tex.info.height) continue;
    const w = (dx ? u - x0 : 1 - (u - x0)) * (dy ? v - y0 : 1 - (v - y0));
    const o = (py * tex.info.width + px) * 4;
    const a = tex.data[o + 3] / 255;
    for (let c = 0; c < 3; c++) acc[c] += (tex.data[o + c] / 255) * a * w;
    acc[3] += a * w;
  }
  if (acc[3] <= 0) return null;
  // Нижний край картинки текстуры в Figma не виден, а у нас дал бы ступеньку
  // (на финале — на y = 818, в портрете — посреди экрана): гасим последние 40px.
  const fade = Math.min(1, Math.max(0, (TEX.h - gy) / 40));
  return [acc[0] / acc[3], acc[1] / acc[3], acc[2] / acc[3], acc[3] * fade];
}

/** Модель экрана: цвет фона и планеты в точке (x, y) макета */
function screenModel({ width, glowY, planetX: px, planetY: py, planetScale: k }) {
  // Синие свечения (Ellipse 9878, 9877 plus-lighter, 9017)
  const frameGlow = (x, y, d, sigma) =>
    glow(x + (width - 1920) / 2 + d / 2, y + glowY + d / 2, d / 2, sigma);
  const blue1 = frameGlow(570.867, 193, 789.235, 212.78);
  const cyan = frameGlow(721.484, 343.617, 487.658, 131.474);
  const blue2 = frameGlow(139.152, 332.57, 1674.841, 581.542);
  const BLUE = hex("#3553FF");
  const CYAN = hex("#22A0FA");

  // Сфера: Ø1808.708 в (142.235, 0) группы, четыре inset-тени (первая — сверху)
  const R = 904.354 * k;
  const scx = px + (142.235 + 904.354) * k;
  const scy = py + 904.354 * k;
  const shadows = [
    { oy: 5.2925, blur: 53.851, color: [136, 255, 178] },
    { oy: 26.4624, blur: 111.01, color: [12, 196, 77] },
    { oy: 0, blur: 32.5488, color: [34, 92, 250] },
    { oy: 169.36, blur: 294.13, color: [34, 113, 250] },
  ]
    .map((s) => ({
      oy: s.oy * k,
      // CSS blur radius = 2σ гауссианы; × FIGMA_BLUR_K, как в Planet.module.css
      p: discProfile(R, (s.blur * k * FIGMA_BLUR_K) / 2),
      color: s.color.map((v) => v / 255),
    }))
    .reverse();

  // Чёрные размытые круги (Ellipse 9875, 9879, 9880)
  const blacks = [
    glow(px + 1053.205 * k, py + 813.72 * k, 640.391 * k, 46.7724 * k),
    glow(px + 314.2415 * k, py + 385.6905 * k, 314.241 * k, 107.371 * k),
    glow(px + 1753.7975 * k, py + 385.6905 * k, 314.241 * k, 107.371 * k),
  ];

  /** Сфера с тенями (цвет внутри круга) */
  const sphere = (x, y) => {
    let c = [0, 0, 0];
    for (const s of shadows) {
      const a = 1 - s.p(Math.hypot(x - scx, y - (scy + s.oy)));
      c = c.map((v, i) => v * (1 - a) + s.color[i] * a);
    }
    return c;
  };

  /** Слои поверх сферы/фона: чёрные круги и две копии текстуры по 30% */
  const overlays = (c, x, y) => {
    for (const b of blacks) {
      const a = b(x, y);
      if (a > 0) c = c.map((v) => v * (1 - a));
    }
    const t = sampleTexture((x - px) / k, (y - py) / k);
    if (t) {
      const a = 0.3 * t[3];
      const ts = [t[0], t[1], t[2]];
      const lumBlend = setLum(c, lum(ts));
      c = c.map((v, i) => v * (1 - a) + lumBlend[i] * a);
      c = c.map((v, i) => v * (1 - a) + softLight(v, ts[i]) * a);
    }
    return c;
  };

  const background = (x, y) => {
    let c = [0, 0, 0];
    let a = blue1(x, y);
    c = c.map((v, i) => v * (1 - a) + BLUE[i] * a);
    a = cyan(x, y);
    c = c.map((v, i) => Math.min(1, v + CYAN[i] * a)); // plus-lighter
    a = blue2(x, y);
    c = c.map((v, i) => v * (1 - a) + BLUE[i] * a);
    return c;
  };

  return {
    top: py,
    /** Расстояние от края круга (< 0 — внутри) */
    edge: (x, y) => Math.hypot(x - scx, y - scy) - R,
    /** Цвет вне круга: фон + чёрные круги + кольцо текстуры */
    outside: (x, y) => overlays(background(x, y), x, y),
    /** Цвет внутри круга */
    inside: (x, y) => overlays(sphere(x, y), x, y),
  };
}

const to8 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);

for (const variant of variants) {
  const { name, width } = variant;
  const desktop = width === 1920;
  const suffix = desktop ? "-desktop" : "";
  const bgArea = { x: -400, y: -1100, w: width + 800, h: 3200 };
  const planetX = -100;
  const planetWidth = width + 200;
  const planetBottom = desktop ? 1150 : 900;
  const m = screenModel(variant);
  await mkdir(path.join(ASSETS, name), { recursive: true });

  // 1. Фон в 1/2. Внутри круга — цвет планеты только ниже резкого слоя (виден в портрете);
  //    выше — цвет снаружи: пока резкий слой появляется (полупрозрачен), из-под него
  //    просвечивала размытая копия сферы в 1/2 — «вторая планета» низкого качества.
  {
    const W = Math.round(bgArea.w * BG_SCALE);
    const H = Math.round(bgArea.h * BG_SCALE);
    const buf = Buffer.alloc(W * H * 3);
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const x = bgArea.x + ((i + 0.5) * bgArea.w) / W;
        const y = bgArea.y + ((j + 0.5) * bgArea.h) / H;
        const c = m.edge(x, y) < -12 && y > planetBottom - 2 ? m.inside(x, y) : m.outside(x, y);
        const o = (j * W + i) * 3;
        for (let ch = 0; ch < 3; ch++) buf[o + ch] = to8(c[ch]);
      }
    }
    await sharp(buf, { raw: { width: W, height: H, channels: 3 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(ASSETS, name, `background${suffix}.png`));
    console.log(`${name}/background${suffix}.png ${W}×${H} (1/2)`);
  }

  // 2. Круг планеты в 2x: внутри — непрозрачный, край сглажен, снаружи прозрачно
  {
    const top = Math.floor(m.top);
    const W = Math.round(planetWidth * PLANET_SCALE);
    const H = Math.round((planetBottom - top) * PLANET_SCALE);
    const buf = Buffer.alloc(W * H * 4);
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const x = planetX + (i + 0.5) / PLANET_SCALE;
        const y = top + (j + 0.5) / PLANET_SCALE;
        const cov = Math.min(1, Math.max(0, 0.5 - m.edge(x, y) * PLANET_SCALE));
        if (cov <= 0) continue;
        const c = m.inside(x, y);
        const o = (j * W + i) * 4;
        for (let ch = 0; ch < 3; ch++) buf[o + ch] = to8(c[ch]);
        buf[o + 3] = to8(cov);
      }
    }
    await sharp(buf, { raw: { width: W, height: H, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(ASSETS, name, `planet${suffix}.png`));
    console.log(`${name}/planet${suffix}.png ${W}×${H} (2x), место: x ${planetX}, y ${top}`);
  }
}
