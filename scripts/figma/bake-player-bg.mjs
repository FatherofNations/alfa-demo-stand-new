#!/usr/bin/env node
/**
 * Фон плеера, «запечённый» в одну картинку → assets-src/player/background.png.
 *
 *   node scripts/figma/bake-player-bg.mjs   (после prepare-player.mjs — нужен ellipse-glow.png)
 *
 * Зачем: в макете фон — свечения в режимах normal + color-dodge поверх эллипса.
 * Safari рисует CSS color-dodge иначе, чем Figma/Chromium (пересвет и рябь от дизеринга),
 * поэтому смешиваем сами по формулам W3C Compositing (в sRGB) и отдаём готовый растр.
 * Деталей нет — хватает 1/4 разрешения макета, браузер растягивает плавно.
 *
 * Картинка покрывает с запасом область вокруг холстов 1194×834 и 1920×1080: при любом соотношении
 * сторон (iPad портрет/ландшафт) фон не обрывается.
 */
import path from "node:path";
import sharp from "sharp";
import { blurredDiscIntensity, FIGMA_BLUR_K } from "../../src/lib/glow.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(ROOT, "assets-src/player/background.png");

/** Область в координатах макета и масштаб растра (см. .player в Baked.module.css) */
export const AREA = { x: -400, y: -1100, w: 2720, h: 3200 };
const SCALE = 0.25;
const W = Math.round(AREA.w * SCALE);
const H = Math.round(AREA.h * SCALE);

const R = 795.2644;
const SIGMA = 719.015 * FIGMA_BLUR_K;
const EXTENT = R + 3.5 * SIGMA;
const GREEN = { cx: 165 + R, cy: 585 + R, rgb: [0x0c, 0xc4, 0x9c] };
const RED = { cx: -900 + R, cy: 796 + R, rgb: [0xc4, 0x14, 0x00] };
const ELLIPSE = { cx: 943.5, cy: 746, w: 2262.85, h: 861.846 };

// Профиль размытого круга — таблицей по расстоянию
const LUT_N = 4096;
const lut = Float64Array.from({ length: LUT_N + 1 }, (_, i) => blurredDiscIntensity((EXTENT * i) / LUT_N, R, SIGMA));
const intensity = (d) => {
  if (d >= EXTENT) return 0;
  const f = (d / EXTENT) * LUT_N;
  const i = Math.floor(f);
  return lut[i] + (lut[i + 1] - lut[i]) * (f - i);
};

const normal = (dst, c, a) => dst * (1 - a) + c * a;
const dodge = (dst, c, a) => {
  const b = dst === 0 ? 0 : c >= 1 ? 1 : Math.min(1, dst / (1 - c));
  return dst * (1 - a) + b * a;
};

const ell = await sharp(path.join(ROOT, "scripts/figma/intermediate/ellipse-glow.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const sampleEllipse = (x, y) => {
  // билинейная выборка с премножением альфы
  const u = ((x - (ELLIPSE.cx - ELLIPSE.w / 2)) / ELLIPSE.w) * ell.info.width - 0.5;
  const v = ((y - (ELLIPSE.cy - ELLIPSE.h / 2)) / ELLIPSE.h) * ell.info.height - 0.5;
  const out = [0, 0, 0, 0];
  const x0 = Math.floor(u), y0 = Math.floor(v);
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const px = x0 + dx, py = y0 + dy;
    if (px < 0 || py < 0 || px >= ell.info.width || py >= ell.info.height) continue;
    const w = (dx ? u - x0 : 1 - (u - x0)) * (dy ? v - y0 : 1 - (v - y0));
    const o = (py * ell.info.width + px) * 4;
    const a = ell.data[o + 3] / 255;
    for (let c = 0; c < 3; c++) out[c] += (ell.data[o + c] / 255) * a * w;
    out[3] += a * w;
  }
  return out; // премноженный цвет + альфа
};

const buf = Buffer.alloc(W * H * 3);
for (let j = 0; j < H; j++) {
  for (let i = 0; i < W; i++) {
    const x = AREA.x + (i + 0.5) / SCALE;
    const y = AREA.y + (j + 0.5) / SCALE;
    const px = [0, 0, 0];
    const ag = intensity(Math.hypot(x - GREEN.cx, y - GREEN.cy));
    const ar = intensity(Math.hypot(x - RED.cx, y - RED.cy));
    const e = sampleEllipse(x, y);
    for (let c = 0; c < 3; c++) {
      let v = 0;
      v = normal(v, GREEN.rgb[c] / 255, ag);
      v = dodge(v, GREEN.rgb[c] / 255, ag);
      v = e[c] + v * (1 - e[3]);
      v = normal(v, RED.rgb[c] / 255, ar);
      v = dodge(v, RED.rgb[c] / 255, ar);
      px[c] = v;
    }
    const o = (j * W + i) * 3;
    for (let c = 0; c < 3; c++) buf[o + c] = Math.round(Math.min(1, Math.max(0, px[c])) * 255);
  }
}
await sharp(buf, { raw: { width: W, height: H, channels: 3 } }).png({ compressionLevel: 9 }).toFile(OUT);
console.log(`player/background.png ${W}×${H} (1/4 разрешения)`);
