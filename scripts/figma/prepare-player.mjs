#!/usr/bin/env node
/**
 * Подготовка исходников экрана плеера (Figma 6583:22399) → assets-src/player/, assets-src/slides/.
 *
 *   node scripts/figma/prepare-player.mjs <папка с оригиналами>
 *
 * Оригиналы из Figma:
 *   9a4ed.png — мокап ноутбука «Frame 2147238677 1» (1194.458×850.934, экран прозрачный)
 *   8dab9.png — экран интерфейса «image 1926988554» (1031×618)
 *   6cf05.svg — «Ellipse 2633»: эллипс с радиальным градиентом и Layer blur σ=134.961
 */
import path from "node:path";
import { mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";

const SRC = process.argv[2];
if (!SRC) throw new Error("Укажите папку с оригиналами");
const ROOT = path.resolve(import.meta.dirname, "../..");
const PLAYER = path.join(ROOT, "assets-src/player");
const SLIDES = path.join(ROOT, "assets-src/slides");
await mkdir(PLAYER, { recursive: true });
await mkdir(SLIDES, { recursive: true });

/** См. FIGMA_BLUR_K в src/lib/glow.ts */
const FIGMA_BLUR_K = 0.85;

// 1. Мокап ноутбука в 2x
await sharp(path.join(SRC, "9a4ed.png"))
  .resize(Math.round(1194.458 * 2), Math.round(850.934 * 2), { kernel: "lanczos3" })
  .png({ compressionLevel: 9 })
  .toFile(path.join(PLAYER, "laptop.png"));
console.log("player/laptop.png");

// 2. Размытый эллипс: высокочастотных деталей нет, поэтому рендерим в 1/4 и растягиваем в CSS.
//    В вёрстке: блок 2262.85×861.846 с центром в (943.5, 746) — SVG повёрнут на 90° по часовой.
{
  let svg = await readFile(path.join(SRC, "6cf05.svg"), "utf8");
  svg = svg
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/, "") // backdrop blur поверх гладких свечений ничего не меняет
    .replace(/stdDeviation="([\d.]+)"/, (_, v) => `stdDeviation="${(Number(v) * FIGMA_BLUR_K).toFixed(3)}"`);
  const SCALE = 0.25;
  await mkdir(path.join(ROOT, "scripts/figma/intermediate"), { recursive: true });
  await sharp(Buffer.from(svg), { density: 72 * SCALE })
    .rotate(90)
    .png()
    .toFile(path.join(ROOT, "scripts/figma/intermediate/ellipse-glow.png"));
  console.log("scripts/figma/intermediate/ellipse-glow.png — для bake-player-bg.mjs");
}

// 3. Заглушки слайдов: экран интерфейса 2x, обрезанный по видимой области экрана ноутбука
//    (1030.82×579.836), с номером — чтобы было видно, что слайд сменился.
{
  const W = Math.round(1030.82 * 2);
  const H = Math.round(579.836 * 2);
  const base = await sharp(path.join(SRC, "8dab9.png"))
    .resize(Math.round(1031 * 2), Math.round(618 * 2), { fit: "cover", kernel: "lanczos3" })
    .extract({ left: 0, top: 0, width: W, height: H })
    .toBuffer();
  for (let n = 1; n <= 5; n++) {
    const badge = Buffer.from(`
      <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
        <rect x="${W / 2 - 125}" y="${H - 170}" width="250" height="120" rx="60" fill="#0b1f3a" fill-opacity="0.85"/>
        <text x="${W / 2}" y="${H - 88}" font-family="Helvetica, Arial, sans-serif" font-size="56" font-weight="700"
              fill="#fff" text-anchor="middle">${n} / 5</text>
      </svg>`);
    await sharp(base)
      .composite([{ input: badge }])
      .png({ compressionLevel: 9 })
      .toFile(path.join(SLIDES, `placeholder-${n}.png`));
  }
  console.log("slides/placeholder-1…5.png");
}
