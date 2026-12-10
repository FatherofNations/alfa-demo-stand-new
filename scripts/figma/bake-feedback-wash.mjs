#!/usr/bin/env node
/**
 * Подсветка за шариком отзыва (Figma 6848:509142, кадры 16–18 «Оставить отзыв») → assets-src/feedback/wash.png.
 * Два слоя, как в макете (поверх главной, под карточкой и шариком):
 *  - 7193:232722 «blur» — круг #F2F3F5 800×800 в (−389, 546), layer blur 190: приглушает главную в углу;
 *  - 7193:232723 «Vector 234254876» — многоугольник #EF3124, opacity 0.2, layer blur 300 в (−351, 732).
 *
 *   node scripts/figma/bake-feedback-wash.mjs && npm run assets
 *
 * Layer blur Figma ≈ гаусс со stdDeviation = радиус / 2 · FIGMA_BLUR_K. Рисуем сразу в координатах
 * кадра 1600×900 и вырезаем видимую часть AREA; деталей нет — 1x (пайплайн считает исходники 2x,
 * размер задаёт CSS: .wash).
 */
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "../..");
/** См. FIGMA_BLUR_K в src/lib/glow.ts */
const FIGMA_BLUR_K = 0.85;
const std = (radius) => ((radius / 2) * FIGMA_BLUR_K).toFixed(3);
/** Видимая часть подсветки в координатах кадра (дальше обоих слоёв почти ноль) */
export const AREA = { x: 0, y: 280, w: 760, h: 620 };

const VECTOR =
  "M 0 271.7014925373134 L 183.7985257985258 26.925373134328357 L 322.8673218673219 164.81592039800995 L 601.8181818181819 0 L 662 202.34825870646765 L 641.6683046683047 478.9452736318408 L 378.16953316953317 491.99999999999994 L 218.76904176904176 424.2786069651741 L 56.92874692874693 464.2587064676617 L 0 271.7014925373134 Z";

/** Холст с запасом вокруг кадра: иначе слои за его краем не попадают в размытие */
const PAD = 1200;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${1600 + 2 * PAD}" height="${900 + 2 * PAD}" viewBox="${-PAD} ${-PAD} ${1600 + 2 * PAD} ${900 + 2 * PAD}">
  <defs>
    <filter id="a" filterUnits="userSpaceOnUse" x="${-PAD}" y="${-PAD}" width="${1600 + 2 * PAD}" height="${900 + 2 * PAD}"><feGaussianBlur stdDeviation="${std(190)}"/></filter>
    <filter id="b" filterUnits="userSpaceOnUse" x="${-PAD}" y="${-PAD}" width="${1600 + 2 * PAD}" height="${900 + 2 * PAD}"><feGaussianBlur stdDeviation="${std(300)}"/></filter>
  </defs>
  <circle cx="${-389 + 400}" cy="${546 + 400}" r="400" fill="#F2F3F5" filter="url(#a)"/>
  <g filter="url(#b)" opacity="0.2"><path transform="translate(-351 732)" d="${VECTOR}" fill="#EF3124"/></g>
</svg>`;

await sharp(Buffer.from(svg), { density: 72 })
  .extract({ left: PAD + AREA.x, top: PAD + AREA.y, width: AREA.w, height: AREA.h })
  .png()
  .toFile(path.join(ROOT, "assets-src/feedback/wash.png"));
console.log("assets-src/feedback/wash.png", AREA);
