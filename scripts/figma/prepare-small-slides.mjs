#!/usr/bin/env node
/**
 * Заглушки слайдов сценария «Малый бизнес» (Figma 6592:354976) → assets-src/slides/small/NN.png.
 *
 *   node scripts/figma/prepare-small-slides.mjs [папка с экспортами]
 *
 * Экспорты — кадры страниц 1600×900 в 2x (sNN@2x.png, 3200×1800), по умолчанию из design-ref/small.
 * На экране ноутбука страница занимает 1030.82×579.836, поэтому храним 2x от этого размера.
 */
import path from "node:path";
import { mkdir, readdir } from "node:fs/promises";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "../..");
const SRC = process.argv[2] ?? path.join(ROOT, "design-ref/small");
const OUT = path.join(ROOT, "assets-src/slides/small");
await mkdir(OUT, { recursive: true });

const W = Math.round(1030.82 * 2);
const H = Math.round(579.836 * 2);

for (const file of (await readdir(SRC)).sort()) {
  const m = /^s(\d+)@2x\.png$/.exec(file);
  if (!m) continue;
  const out = path.join(OUT, `${m[1].padStart(2, "0")}.png`);
  await sharp(path.join(SRC, file))
    .resize(W, H, { kernel: "lanczos3" })
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile(out);
  console.log(path.relative(ROOT, out));
}
