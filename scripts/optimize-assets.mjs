#!/usr/bin/env node
/**
 * Оптимизация растровых ассетов.
 *
 * Исходники кладём в assets-src/ в 2x (экспорт из Figma @2x), например
 *   assets-src/welcome/person-small.png
 * Скрипт пишет в public/assets/ одноимённые .avif и .webp и генерирует
 * src/lib/assets-manifest.json с размерами в 1x (для width/height в вёрстке).
 *
 *   npm run assets          — обработать изменённые файлы
 *   npm run assets -- --force — пересобрать всё
 */
import { readdir, stat, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "assets-src");
const OUT = path.join(ROOT, "public/assets");
const MANIFEST = path.join(ROOT, "src/lib/assets-manifest.json");
const FORCE = process.argv.includes("--force");
// На больших плавных заливках обычная фотокомпрессия даёт видимые блоки и полосы.
// npm run assets -- --gradients пересобирает только эти слои из исходных PNG.
const gradientsOnly = process.argv.includes("--gradients");
const gradients = new Set([
  "welcome/background", "welcome/background-desktop", "player/background",
  "final/background", "final/background-desktop", "login/gradient",
  "welcome/planet", "welcome/planet-desktop", "final/planet", "final/planet-desktop",
  "onboarding/bg-hello", "onboarding/bg-persona", "onboarding/bg-setup",
  "onboarding-ksb/bg-orb-appear", "onboarding-ksb/bg-form",
  "onboarding-ksb/bg-benefits", "onboarding-ksb/bg-setup",
  "feedback/wash", "assistant/footer-bg", "ksb-boss/hero-background",
]);
const INPUT_EXT = new Set([".png", ".jpg", ".jpeg", ".webp"]);
/** Плотность исходников: 2x → в манифест пишем размер / 2 */
const DENSITY = 2;

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (INPUT_EXT.has(path.extname(entry.name).toLowerCase())) yield full;
  }
}

async function isFresh(src, out) {
  if (FORCE) return false;
  try {
    return (await stat(out)).mtimeMs >= (await stat(src)).mtimeMs;
  } catch {
    return false;
  }
}

const kb = (bytes) => `${(bytes / 1024).toFixed(0)} КБ`;

const manifest = {};
let total = 0;

for await (const file of walk(SRC)) {
  const rel = path.relative(SRC, file);
  const key = rel.slice(0, -path.extname(rel).length).split(path.sep).join("/");
  const base = path.join(OUT, key);
  await mkdir(path.dirname(base), { recursive: true });

  const img = sharp(file);
  const { width, height, hasAlpha } = await img.metadata();
  manifest[key] = {
    width: Math.round(width / DENSITY),
    height: Math.round(height / DENSITY),
    alpha: Boolean(hasAlpha),
  };

  const avifOut = `${base}.avif`;
  const webpOut = `${base}.webp`;
  const gradient = gradients.has(key);
  // На мелких контрастных знаках банков важно сохранить каждый исходный пиксель.
  const lossless = gradient || key === "ksb-boss/companies";
  if (gradientsOnly ? !gradient : (await isFresh(file, avifOut)) && (await isFresh(file, webpOut))) continue;

  const [avif, webp] = await Promise.all([
    img.clone().avif(lossless ? { lossless: true, effort: 4 } : { quality: 62, effort: 6, chromaSubsampling: "4:4:4" }).toFile(avifOut),
    img.clone().webp(lossless ? { lossless: true, effort: 5 } : { quality: 82, effort: 6, alphaQuality: 90, smartSubsample: true }).toFile(webpOut),
  ]);
  const original = (await stat(file)).size;
  total += avif.size + webp.size;
  console.log(`${key}: ${kb(original)} → avif ${kb(avif.size)}, webp ${kb(webp.size)}`);
}

await writeFile(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Готово: ${Object.keys(manifest).length} ассетов, записано ${kb(total)}.`);
