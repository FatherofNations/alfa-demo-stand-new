#!/usr/bin/env node
/**
 * Одноразовая подготовка исходников экрана выбора сегмента (Figma 6592:560611)
 * из оригиналов, выгруженных из Figma, в assets-src/welcome/*.png (2x).
 *
 *   node scripts/figma/prepare-welcome.mjs <папка с оригиналами>
 *
 * Оригиналы: 3a8aa.png (персона «Малый»), f52e6.png (персона «Крупный»),
 * f22cb.png (текстура планеты «w23»).
 *
 * Что делается (все координаты — пиксели макета, ×2 на выходе):
 *  - фото кадрируются как object-fit: cover в рамке из макета и обрезаются
 *    по видимой области карточки;
 *  - линейная маска-затухание из макета (прямоугольник с градиентом, повёрнутый на 180°)
 *    и обрезка по верхней границе фрейма запекаются в альфа-канал;
 *  - текстура планеты обрезается кругом «Ellipse 8893» и по видимой высоте.
 */
import path from "node:path";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const SRC = process.argv[2];
if (!SRC) throw new Error("Укажите папку с оригиналами");
const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(ROOT, "assets-src/welcome");
await mkdir(path.join(ROOT, "scripts/figma/intermediate"), { recursive: true });
const S = 2;

await mkdir(OUT, { recursive: true });

/**
 * @param file    исходник (квадрат 4096 с альфой)
 * @param box     рамка картинки в координатах карточки {x, y, w, h} (object-fit: cover)
 * @param clipTop верхняя граница видимости (верх фрейма-маски) в координатах карточки
 * @param fade    [y полностью видно, y полностью прозрачно] в координатах карточки
 * @param cardW   ширина карточки
 */
async function person(file, out, { box, clipTop, fade, cardW }) {
  const meta = await sharp(file).metadata();
  const scale = (Math.max(box.w / meta.width, box.h / meta.height) * S);
  const rw = Math.round(meta.width * scale);
  const rh = Math.round(meta.height * scale);
  // смещение cover-кадрирования внутри рамки
  const offX = (rw / S - box.w) / 2;
  const offY = (rh / S - box.h) / 2;

  const x0 = 0, y0 = clipTop; // видимая область в координатах карточки
  const x1 = cardW, y1 = fade[1];
  const left = Math.round((x0 - box.x + offX) * S);
  const top = Math.round((y0 - box.y + offY) * S);
  const width = Math.round((x1 - x0) * S);
  const height = Math.round((y1 - y0) * S);

  const { data, info } = await sharp(file)
    .resize(rw, rh, { kernel: "lanczos3" })
    .extract({ left, top, width, height })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  for (let row = 0; row < info.height; row++) {
    const y = y0 + (row + 0.5) / S;
    // Как Figma рендерит альфа-маску с градиентом (проверено по эталону, ±4/255):
    // премультиплицированный цвет умножается на k², а покрытие — на k.
    // В PNG с обычной (straight) альфой это: альфа × k, цвет × k — низ фото темнеет.
    const k = Math.min(1, Math.max(0, (fade[1] - y) / (fade[1] - fade[0])));
    for (let col = 0; col < info.width; col++) {
      const i = (row * info.width + col) * 4;
      data[i] = Math.round(data[i] * k);
      data[i + 1] = Math.round(data[i + 1] * k);
      data[i + 2] = Math.round(data[i + 2] * k);
      data[i + 3] = Math.round(data[i + 3] * k);
    }
  }
  await sharp(data, { raw: info }).png({ compressionLevel: 9 }).toFile(path.join(OUT, out));
  console.log(`${out}: ${info.width}×${info.height} (место в карточке: x 0, y ${y0}, ${x1 - x0}×${(y1 - y0).toFixed(3)})`);
}

// Карточка «Малый бизнес» (6592:576262): фрейм «Персона» 719.894×483.095 в (-206.056, 58.418),
// фото 457.632×509.738, центр смещён на (+12.09, −15.63); маска: видно до y 176.858, прозрачно с 326.893 (во фрейме).
await person(path.join(SRC, "3a8aa.png"), "person-small.png", {
  box: { x: -206.056 + 719.894 / 2 + 12.09 - 457.632 / 2, y: 58.418 + 483.095 / 2 - 15.63 - 509.738 / 2, w: 457.632, h: 509.738 },
  clipTop: 58.418,
  fade: [58.418 + 483.095 - 306.237, 58.418 + 483.095 - 156.202],
  cardW: 308.249,
});

// КСБ (6853:227344): фото 311×346 в (-35.781, 37) и маска высотой 388.672.
// Стопы маски (y = 171 и 290) подобраны по сравнению кадра с карточкой без фото.
const frameScale = 834 / 1080;
await person(path.join(SRC, "f52e6.png"), "person-large.png", {
  box: { x: -35.781 * frameScale, y: 37 * frameScale, w: 311 * frameScale, h: 346 * frameScale },
  clipTop: 37 * frameScale,
  fade: [171 * frameScale, 290 * frameScale],
  cardW: 248 * frameScale,
});

// Текстура планеты «w23 2»: 1286.176×724.117 в (-42.973, 232.217), маска — круг Ø1891 в (-345.225, 620).
{
  const tex = { x: -42.973, y: 232.217, w: 1286.176, h: 724.117 };
  const circle = { cx: -345.225 + 945.5, cy: 620 + 945.5, r: 945.5 };
  const yTop = circle.cy - circle.r; // 620 — выше круга текстура не видна
  const rw = Math.round(tex.w * S);
  const rh = Math.round(tex.h * S);
  const top = Math.round((yTop - tex.y) * S);
  const { data, info } = await sharp(path.join(SRC, "f22cb.png"))
    .resize(rw, rh, { fit: "cover", kernel: "lanczos3" })
    .extract({ left: 0, top, width: rw, height: rh - top })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let row = 0; row < info.height; row++) {
    const y = yTop + (row + 0.5) / S;
    for (let col = 0; col < info.width; col++) {
      const x = tex.x + (col + 0.5) / S;
      const d = Math.hypot(x - circle.cx, y - circle.cy) - circle.r; // <0 внутри
      const a = Math.min(1, Math.max(0, 0.5 - d * S)); // сглаженный край
      data[(row * info.width + col) * 4 + 3] = Math.round(255 * a);
    }
  }
  await sharp(data, { raw: info }).png({ compressionLevel: 9 }).toFile(path.join(ROOT, "scripts/figma/intermediate/planet-texture.png"));
  console.log(`scripts/figma/intermediate/planet-texture.png (для bake-planet-screens.mjs): ${info.width}×${info.height} (место: x ${tex.x}, y ${yTop}, ${tex.w}×${(tex.h - (yTop - tex.y)).toFixed(3)})`);
}
