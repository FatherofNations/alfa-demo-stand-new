import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";

// Проверяем именно собранный фон без слоя планеты. На плавном синем свечении
// не должно быть второго контура даже там, где его скрывает передняя сфера.
for (const screen of ["welcome", "final"]) {
  for (const suffix of ["", "-desktop"]) {
    const key = `${screen}/background${suffix}`;
    test(`${key}: плавный фон без края планеты в AVIF и WebP`, async () => {
      const { data, info } = await sharp(`assets-src/${key}.png`).raw().toBuffer({ resolveWithObject: true });
      assert.ok(info.width >= (suffix ? 1920 : 1194));
      const row = info.width * info.channels;
      // Контур старой маски давал скачки в десятки уровней между соседними строками.
      for (let i = row; i < data.length; i++) {
        if (Math.abs(data[i] - data[i - row]) > 4) {
          assert.fail(`Резкий переход на фоне в точке ${Math.floor((i % row) / info.channels)}, ${Math.floor(i / row)}`);
        }
      }
      for (const ext of ["avif", "webp"]) {
        const compressed = await sharp(`public/assets/${key}.${ext}`).raw().toBuffer();
        assert.ok(data.equals(compressed), `${key}.${ext} отличается от исходного градиента`);
      }
    });
  }
}
