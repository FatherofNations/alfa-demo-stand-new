#!/usr/bin/env node
/**
 * Градиент страницы входа (Figma 6854:676390 «Gradient», 8 размытых эллипсов, включая серое свечение справа) → assets-src/login/gradient.png.
 *
 *   node scripts/figma/bake-login-gradient.mjs
 *
 * Исходник — SVG-экспорт узла (scripts/figma/intermediate/login-gradient.svg). В Figma он обрезан кадром
 * 1600×900, но на экране 1 градиент «выезжает» снизу — поэтому снимаем обрезку и рендерим всю область
 * размытия (AREA, координаты кадра). Высокочастотных деталей нет — рендерим в 1x (пайплайн считает исходники 2x, размер всё равно задаёт CSS).
 * В вёрстке: <img> в left/top/width/height = AREA (см. src/slides/small/login/LoginGradient.tsx).
 */
import path from "node:path";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "../..");
/** См. FIGMA_BLUR_K в src/lib/glow.ts */
const FIGMA_BLUR_K = 0.85;
export const AREA = { x: 290, y: 380, w: 1080, h: 1100 };
const SCALE = 0.5;

let svg = await readFile(path.join(ROOT, "scripts/figma/intermediate/login-gradient.svg"), "utf8");
svg = svg
  .replace(/ clip-path="url\(#clip0[^"]*\)"/, "")
  .replace(/stdDeviation="([\d.]+)"/g, (_, v) => `stdDeviation="${(Number(v) * FIGMA_BLUR_K).toFixed(3)}"`)
  .replace(/width="1600" height="900" viewBox="0 0 1600 900"/,
    `width="${AREA.w}" height="${AREA.h}" viewBox="${AREA.x} ${AREA.y} ${AREA.w} ${AREA.h}"`)
  // область фильтров может выходить за AREA — пусть рендерится целиком
  .replace(/overflow="visible" /, "");
if (!svg.includes(`viewBox="${AREA.x} `)) throw new Error("не нашёл viewBox");

await sharp(Buffer.from(svg), { density: 72 * SCALE * 2 })
  .resize(Math.round(AREA.w * SCALE * 2), Math.round(AREA.h * SCALE * 2))
  .png()
  .toFile(path.join(ROOT, "assets-src/login/gradient.png"));
console.log("assets-src/login/gradient.png", AREA);
