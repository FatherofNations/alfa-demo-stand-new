/**
 * Подсветка под карточкой отзыва (экраны 6–9, Figma «Group 2131329378»: Ambient wash + Halftone).
 * Figma отдаёт слой уже наложенным на серый фон кадра E (= #e7e8eb), без прозрачности.
 * Снимаем фон «цвет → прозрачность» с минимальной альфой (как Color to Alpha в GIMP):
 * поверх E результат совпадает с экспортом, поверх других фонов — близок к Figma.
 *
 *   node scripts/figma/bake-feedback-wash.mjs scripts/figma/intermediate/feedback-wash.png
 *   → assets-src/feedback/wash.png (кадр 1600×900 в 2x, обрезан сверху по первому видимому ряду)
 */
import sharp from "sharp";

const src = process.argv[2] ?? "scripts/figma/intermediate/feedback-wash.png";
const E = [231, 232, 235];
const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const out = Buffer.alloc(W * H * 4);
let top = H;
for (let p = 0; p < W * H; p++) {
  let a = 0;
  for (let c = 0; c < 3; c++) {
    const v = data[p * 3 + c];
    const e = E[c];
    a = Math.max(a, v > e ? (v - e) / (255 - e) : (e - v) / e);
  }
  a = Math.min(1, a);
  if (a < 0.008) a = 0;
  for (let c = 0; c < 3; c++) {
    const v = data[p * 3 + c];
    out[p * 4 + c] = a ? Math.round(Math.min(255, Math.max(0, E[c] + (v - E[c]) / a))) : 0;
  }
  out[p * 4 + 3] = Math.round(a * 255);
  if (a && p / W < top) top = Math.floor(p / W);
}
top = Math.max(0, top - (top % 2));
console.log(`видимая часть с y=${top / 2} (1x)`);
await sharp(out, { raw: { width: W, height: H, channels: 4 } })
  .extract({ left: 0, top, width: W, height: H - top })
  .png()
  .toFile("assets-src/feedback/wash.png");
