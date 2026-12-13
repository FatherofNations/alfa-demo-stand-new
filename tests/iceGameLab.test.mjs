import assert from "node:assert/strict";
import test from "node:test";
import { InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import { cupEntry, cupZoom, entryDuration } from "../src/app/ice-awards/entry.ts";
import { awardHits, createIce, cupOrb, firstHandle, makeCupPicker } from "../src/app/ice-awards/geometry.ts";
import { makeThaw, maxRecession } from "../src/app/ice-awards/thaw.ts";
import { makeRunoff, dropCapacity } from "../src/app/ice-awards/runoff.ts";

const cup = createIce("cup", true);
const pick = makeCupPicker(cup);
const pose = new Quaternion();
const thawCup = () => makeThaw(cup.cells, cupOrb, firstHandle);
function contact(x, y) {
  const target = pick(pose, x, y);
  assert.ok(target, `Нет льда в точке ${x}, ${y}`);
  return target;
}
const bowl = contact(0, 171);
const handle = contact(350, 240);

test("Въезд начинается ниже окна, движение и масштаб замедляются к центру", () => {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [844, 390],
    [320, 568],
  ]) {
    const zoom = cupZoom(width, height);
    const view = height / zoom;
    const poses = Array.from({ length: 9 }, (_, i) => cupEntry((entryDuration * i) / 8, view));
    assert.ok(poses[0].scale > 3);
    assert.ok(poses[0].y + 388 * poses[0].scale < -view / 2);
    let speed = Infinity,
      shrink = Infinity;
    for (let i = 1; i < poses.length; i++) {
      const dy = poses[i].y - poses[i - 1].y;
      const ds = poses[i - 1].scale - poses[i].scale;
      assert.ok(dy > 0 && dy < speed);
      assert.ok(ds > 0 && ds < shrink);
      speed = dy;
      shrink = ds;
    }
    assert.equal(poses.at(-1).scale, 1);
    assert.ok(Math.abs(poses.at(-1).y) < 0.0001);
    assert.deepEqual(cupEntry(5, view), poses.at(-1));
    assert.ok(zoom * 780 < width && zoom * 850 < height);
  }
});

function frames(thaw, seconds, reduced = false) {
  for (let i = 0; i < Math.round(seconds * 60); i++) thaw.advance(1 / 60, reduced);
}

test("У кубка шесть локальных попаданий перед финалом, у компаса остаётся четыре", () => {
  assert.equal(awardHits("cup"), 7);
  assert.equal(awardHits("compass"), 5);
});

test("Долгое удержание на ручке не трогает чашу даже у соединения и не запускает финал", () => {
  const thaw = thawCup();
  const data = thaw.map.image.data;
  const thinned = makeCupPicker(cup, thaw.recession);
  for (const cell of cup.cells) assert.equal(cell.id >= thaw.handleStart, cell.part >= firstHandle);
  frames(thaw, 5);
  assert.ok(data.every((v) => !v));
  for (const [x, y] of [
    [350, 240],
    [-245, 280],
  ]) {
    const target = contact(x, y);
    assert.ok(target.cell.part >= firstHandle);
    thaw.touch(target, true);
    frames(thaw, 12);
    assert.ok(thaw.liquid(x, y, target.cell));
    assert.ok(!thaw.liquid(-x, y, target.cell));
    assert.ok(!thaw.liquid(x, y, bowl.cell));
    assert.ok(data.every((v, k) => k % 2 === 1 || v === 0));
    assert.equal(thaw.freed, false);
    assert.equal(thaw.advance(1 / 60, false), false);
    assert.equal(thinned(pose, x, y)?.cell.part, target.cell.part);
    thaw.reset();
    assert.ok(data.every((v) => !v));
  }
  thaw.map.dispose();
});

test("Ручка истончается постепенно, тонкая стенка остаётся доступной для касаний", () => {
  const thaw = thawCup();
  const live = makeCupPicker(cup, thaw.recession);
  function width() {
    let count = 0;
    for (let x = 307; x <= 393; x++) {
      if (live(pose, x, 240)?.cell.part === handle.cell.part) count++;
    }
    return count;
  }
  const original = width();
  assert.ok(original > 0);
  thaw.touch(handle, true);
  let previous = 0;
  for (const dt of [0.1, 0.15, 0.25, 0.25]) {
    frames(thaw, dt);
    const depth = thaw.recession(handle.point, 1);
    assert.ok(previous < depth && depth < maxRecession);
    previous = depth;
    assert.equal(thaw.recession(handle.point, 0), 0);
  }
  const partial = width();
  frames(thaw, 1.25);
  const final = width();
  assert.ok(original > partial && partial > final && final > original * 0.4);
  assert.ok(maxRecession < 1);
  assert.equal(thaw.recession(handle.point, 1), maxRecession);
  assert.equal(live(pose, 350, 240)?.cell.part, handle.cell.part);
  thaw.reset();
  assert.equal(width(), original);
  thaw.map.dispose();
});

test("На обеих ручках и на чаше вода движется вниз даже на завитках и выступах", () => {
  for (const { points } of cup.paths) {
    for (let i = 1; i < points.length; i++) {
      assert.ok(points[i].outer.y < points[i - 1].outer.y);
    }
  }
});

function waterTest() {
  const thaw = thawCup();
  const runoff = makeRunoff(cup.paths, thaw);
  const batch = new InstancedMesh(undefined, undefined, dropCapacity);
  const matrix = new Matrix4();
  return {
    thaw,
    runoff,
    frame() {
      thaw.advance(1 / 60, false);
      const active = runoff.advance(batch, 1 / 60);
      assert.ok(batch.count <= dropCapacity);
      const positions = Array.from({ length: batch.count }, (_, j) => {
        batch.getMatrixAt(j, matrix);
        const point = new Vector3().setFromMatrixPosition(matrix);
        assert.ok(point.toArray().every(Number.isFinite));
        return point;
      });
      return { positions, active };
    },
    dispose() {
      batch.dispose();
      batch.geometry.dispose();
      batch.material.dispose();
      runoff.map.dispose();
      thaw.map.dispose();
    },
  };
}

test("Капли огибают ручку и срываются с нижнего края. След высыхает без нагрева чаши", () => {
  const { thaw, runoff, frame, dispose } = waterTest();
  thaw.touch(handle, true);
  let start = false,
    bend = false,
    detached = false;
  const film = runoff.map.image.data;
  for (let i = 0; i < 240; i++) {
    if (i === 150) thaw.touch(null);
    const { positions } = frame();
    for (const { x, y } of positions) {
      assert.ok(x > 155 && y < 312);
      if (x > 310 && y > 210) start = true;
      if (start && x < 300 && y < 170 && y > 70) bend = true;
      if (bend && x < 255 && y < 0) detached = true;
    }
    if (i === 120) {
      assert.ok(film.some((v) => v > 0));
      assert.ok(film.every((v, k) => k % 2 === 1 || v === 0));
    }
  }
  assert.ok(start && bend && detached);
  assert.ok(thaw.map.image.data.every((v, k) => k % 2 === 1 || v === 0));
  const saved = thaw.map.image.data.slice();
  for (let i = 0; i < 240; i++) frame();
  assert.deepEqual(frame(), { positions: [], active: false });
  assert.ok(film.every((v) => !v));
  assert.deepEqual(thaw.map.image.data, saved);
  assert.equal(thaw.freed, false);
  dispose();
});

test("Вода собирается до полного просветления, стекает с чаши на ножку и очищается при повторе", () => {
  const { thaw, runoff, frame, dispose } = waterTest();
  thaw.touch(bowl, true);
  let bead = false,
    stem = false;
  for (let i = 0; i < 200; i++) {
    if (i === 90) thaw.touch(null);
    const { positions } = frame();
    for (const { y, z } of positions) {
      if (!thaw.liquid(0, 171, bowl.cell) && y > 130 && z > 166) bead = true;
      if (bead && y < -90 && z > 35 && z < 100) stem = true;
    }
  }
  assert.ok(bead && stem);
  assert.equal(thaw.heat(0, -150, 0), 0);
  const film = runoff.map.image.data;
  assert.ok(film.some((v) => v > 0));
  assert.ok(film.every((v, k) => k % 2 === 0 || v === 0));
  assert.equal(thaw.freed, false);
  thaw.reset();
  runoff.reset();
  assert.deepEqual(frame(), { positions: [], active: false });
  assert.ok(film.every((v) => !v));
  dispose();
});

test("Таяние ограничено пятном касания. Отрыв пальца разрывает линию нагрева", () => {
  const thaw = thawCup();
  thaw.touch(bowl, true);
  frames(thaw, 10);
  assert.ok(thaw.liquid(0, 171, bowl.cell));
  assert.ok(!thaw.liquid(117, 171, bowl.cell));
  assert.ok(!thaw.liquid(0, 289, bowl.cell));
  assert.equal(thaw.freed, false);
  thaw.touch(null);
  thaw.touch(contact(0, -390), true);
  frames(thaw, 1);
  assert.ok(thaw.liquid(0, -390, bowl.cell));
  assert.ok(!thaw.liquid(0, -150, bowl.cell));
  assert.ok(!thaw.liquid(350, 240, handle.cell));
  assert.equal(thaw.freed, false);
  thaw.map.dispose();
});

test("Быстрый жест оставляет непрерывную проталину. Шар освобождается при очистке его поверхности", () => {
  for (const samples of [1, 24]) {
    const thaw = thawCup();
    const live = makeCupPicker(cup, thaw.recession);
    function stroke(y) {
      thaw.touch(live(pose, -120, y), true);
      for (let i = 1; i <= samples; i++) thaw.touch(live(pose, -120 + (240 * i) / samples, y));
      thaw.touch(null);
      if (y === 230) {
        assert.equal(thaw.heat(0, y, 0), 0);
        frames(thaw, 0.1);
        assert.ok(thaw.heat(0, y, 0) > 0 && !thaw.liquid(0, y, bowl.cell));
        frames(thaw, 0.7);
      } else frames(thaw, 0.8);
    }
    stroke(230);
    for (let x = -90; x <= 90; x += 5) assert.ok(thaw.liquid(x, 230, bowl.cell));
    assert.ok(!thaw.liquid(0, 100, bowl.cell));
    assert.equal(thaw.freed, false);
    stroke(160);
    assert.equal(thaw.freed, false);
    stroke(91);
    assert.equal(thaw.freed, true);
    assert.ok(!thaw.liquid(0, -200, bowl.cell));
    assert.ok(!thaw.liquid(350, 240, handle.cell));
    assert.ok(cup.cells.every((c) => !c.gone));
    thaw.reset();
    assert.equal(thaw.freed, false);
    assert.ok(!thaw.liquid(0, 171, bowl.cell));
    thaw.map.dispose();
  }
});

test("Короткие нажатия с клавиатуры постепенно открывают портрет и при ограничении движения", () => {
  for (const reduced of [true, false]) {
    const thaw = thawCup();
    const live = makeCupPicker(cup, thaw.recession);
    for (let i = 0; i < 24 && !thaw.freed; i++) {
      const { x, y } = thaw.keyboardPoint();
      thaw.touch(live(pose, x, y), true);
      thaw.touch(null);
      frames(thaw, 0.8, reduced);
      if (i === 0) {
        assert.ok(thaw.map.image.data.some((v) => v > 0));
        assert.ok(!thaw.liquid(0, 171, bowl.cell));
        assert.equal(thaw.freed, false);
      }
    }
    assert.equal(thaw.freed, true);
    assert.ok(!thaw.liquid(0, -200, bowl.cell));
    thaw.map.dispose();
  }
});
