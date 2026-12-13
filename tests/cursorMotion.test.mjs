import assert from "node:assert/strict";
import test from "node:test";
import { CursorSim, wrap } from "../src/components/CursorLab/cursorSim.ts";
import { PROTOTYPE_TUNING } from "../src/components/TapCue/cursorConfig.ts";

const bounds = { w: 1600, h: 900 };
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const make = (x, y, angle) => new CursorSim(PROTOTYPE_TUNING, { x, y }, angle * Math.PI / 180);

test("Открытый участок пути совпадает с Playground на разных частотах кадров", () => {
  const goal = { x: 570, y: 460, reach: 48 };
  for (const fps of [30, 60, 120]) {
    const player = make(1300, 620, -150);
    const lab = make(1300, 620, -150);
    const at = player.timeToPress({ ...goal, bounds });
    player.go({ ...goal, bounds });
    lab.go(goal);
    let presses = 0;
    player.onPress = (point) => {
      presses++;
      assert.ok(distance(point, goal) < 1);
    };
    for (let frame = 1; frame <= fps * 2; frame++) {
      player.advance(1 / fps);
      lab.advance(1 / fps);
      assert.deepEqual(player.tip, lab.tip);
      assert.equal(player.heading, lab.heading);
      assert.equal(player.pitch, lab.pitch);
      if (frame / fps < at) assert.equal(presses, 0);
      if (frame / fps > at + 1 / fps) assert.equal(presses, 1);
    }
  }
});

test("Разворот у края проходит внутри экрана, остриё попадает в цель", () => {
  for (const [x, y, heading, tx, ty] of [
    [625, 730, 155, 1253, 844],
    [38, 42, -90, 1360, 70],
    [800, 860, -90, 810, 870],
    [1370, 320, -10, 65, 460],
  ]) {
    const sim = make(x, y, heading);
    const goal = { x: tx, y: ty, reach: 40, bounds };
    let hit;
    sim.onPress = (point) => { hit = point; };
    sim.go(goal);
    for (let i = 0; i < 240 && !hit; i++) {
      sim.advance(1 / 120);
      const { x, y } = sim.pos;
      assert.ok(Math.min(x, y, bounds.w - x, bounds.h - y) > 18);
    }
    assert.ok(hit && distance(hit, goal) < 1);
  }
});

test("Близкая цель не вызывает оборота, отъезд сохраняет направление и не создаёт второго клика", () => {
  const sim = make(600, 400, 0);
  const goal = { x: 605, y: 400, reach: 24, bounds };
  let presses = 0;
  let speed = 0;
  sim.onPress = () => presses++;
  sim.onRest = () => sim.glideBy(-42.5, 0, 0.3);
  sim.go(goal);
  for (let i = 0; i < 120; i++) {
    sim.advance(1 / 60);
    assert.ok(Math.abs(wrap(sim.heading)) < 0.1);
    if (sim.gliding) speed = Math.max(speed, sim.speed);
  }
  assert.equal(presses, 1);
  assert.ok(speed > 0);
  assert.ok(Math.abs(goal.x - sim.tip.x - 47.5) < 0.1);
  assert.ok(sim.speed < 0.01);
});

test("Смещение цели не сдвигает летящую стрелку, нажатый ползунок остаётся под остриём", () => {
  const sim = make(800, 420, 90);
  const goal = { x: 650, y: 700, reach: 68, hold: 0.9, bounds };
  sim.go(goal);
  sim.advance(0.18);
  const before = sim.tip;
  sim.followTarget(16, 20);
  assert.deepEqual(sim.tip, before);
  for (let i = 0; i < 120 && sim.phase !== "hold"; i++) sim.advance(1 / 60);
  assert.equal(sim.phase, "hold");
  let roll = 0;
  for (let i = 1; i <= 48; i++) {
    sim.followTarget(272 / 48, 0);
    sim.advance(1 / 60);
    assert.ok(distance(sim.tip, { x: 666 + i * 272 / 48, y: 720 }) < 1);
    roll = Math.max(roll, Math.abs(sim.roll));
  }
  assert.ok(roll > 0.01 && roll < 0.2);
});
