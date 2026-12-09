#!/usr/bin/env node
/**
 * Розовая подсветка за карточкой отзыва (Figma 7050:138107 «Vector 234254875», кадры 16–18 «Оставить отзыв»):
 * размытый вектор (blur 150, opacity 0.2) → assets-src/feedback/wash.png.
 *
 *   node scripts/figma/bake-feedback-wash.mjs
 *
 * Исходник — SVG-экспорт узла (scripts/figma/intermediate/feedback-wash.svg) вместе с полями размытия:
 * его рамка в кадре 1600×900 — x −540.9…713.2, y 331.8…1187.2. Берём видимую часть (x ≥ 0, y ≤ 900).
 * Деталей нет — рендерим в 1x (пайплайн считает исходники 2x, размер задаёт CSS: .wash).
 */
import path from "node:path";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "../..");
/** См. FIGMA_BLUR_K в src/lib/glow.ts */
const FIGMA_BLUR_K = 0.85;
/** Рамка SVG в координатах кадра */
const BOX = { x: -540.9, y: 331.8, w: 1254.13, h: 1055.39 };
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
