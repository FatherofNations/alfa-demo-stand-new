import assert from "node:assert/strict";
import test from "node:test";
import { drawClickRings } from "../src/components/CursorLab/clickRings.ts";

// Canvas уже перенесён в точку касания. Снимаем геометрию каждого штриха до растеризации.
function frame(t, radius = 150) {
  const rings = [];
  const ctx = {
    createLinearGradient: () => ({ addColorStop() {} }),
    beginPath() {},
    arc(x, y, r) {
      assert.deepEqual([x, y], [0, 0]);
      this.radius = r;
    },
    stroke() {
      rings.push({ radius: this.radius, width: this.lineWidth, alpha: this.globalAlpha });
    },
  };
  drawClickRings(ctx, radius, t);
  return rings;
}

test("Обе внешние волны сходятся к месту касания, затем полностью гаснут", () => {
  for (const limit of [10, 150, 400]) {
    assert.deepEqual(frame(0, limit), []);
    const early = frame(0.16, limit);
    const late = frame(0.36, limit);
    assert.equal(early.length, 3);
    assert.equal(late.length, 3);
    for (let i = 0; i < 2; i++) {
      assert.ok(early[i].radius > late[i].radius);
      assert.ok(late[i].radius > late[i + 1].radius);
    }
    for (let i = 1; i < 100; i++) {
      for (const ring of frame(i / 100, limit)) {
        assert.ok(ring.radius > ring.width / 2 && ring.radius + ring.width / 2 <= limit);
        assert.ok(ring.alpha > 0 && ring.alpha <= 1);
      }
    }
    assert.deepEqual(frame(1, limit), []);
  }
});

test("Центральное кольцо повторяет сжатие и пружинящий возврат первого TapCue", () => {
  const ring = (t) => frame(t).at(-1);
  assert.equal(ring(0.25).radius, 33);
  assert.equal(ring(0.25).width, 13);
  assert.ok(Math.abs(ring(0.42).radius - 33 * 0.78) < 0.01);
  assert.ok(ring(0.75).radius > 33);
  assert.ok(ring(0.75).alpha < ring(0.42).alpha);
  assert.ok(ring(0.95).alpha < 0.05);
});
