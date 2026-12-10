#!/usr/bin/env node
/**
 * Розовая подсветка за карточкой отзыва (Figma 7050:138107 «Vector 234254875», кадры 16–18 «Оставить отзыв»):
 * размытый вектор (layer blur 230 → stdDeviation 115, opacity 1 — сделан ярче) → assets-src/feedback/wash.png.
 *
 *   node scripts/figma/bake-feedback-wash.mjs
 *
 * Исходник — SVG-экспорт узла (scripts/figma/intermediate/feedback-wash.svg), уже сдвинутый
 * на видимую часть кадра 1600×900: x 0…712, y 332…900.
 * Деталей нет — рендерим в 1x (пайплайн считает исходники 2x, размер задаёт CSS: .wash).
 */
import path from "node:path";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "../..");
/** См. FIGMA_BLUR_K в src/lib/glow.ts */
const FIGMA_BLUR_K = 0.85;
/** Рамка SVG в координатах кадра */
const BOX = { x: 0, y: 332, w: 712, h: 568 };
/** Что вырезаем — в координатах кадра */
export const AREA = { x: 0, y: 332, w: 712, h: 568 };

let svg = await readFile(path.join(ROOT, "scripts/figma/intermediate/feedback-wash.svg"), "utf8");
svg = svg.replace(/stdDeviation="([\d.]+)"/g, (_, v) => `stdDeviation="${(Number(v) * FIGMA_BLUR_K).toFixed(3)}"`);

await sharp(Buffer.from(svg), { density: 72 })
  .extract({
    left: Math.round(AREA.x - BOX.x),
    top: Math.round(AREA.y - BOX.y),
    width: AREA.w,
    height: AREA.h,
  })
  .png()
  .toFile(path.join(ROOT, "assets-src/feedback/wash.png"));
console.log("assets-src/feedback/wash.png", AREA);
