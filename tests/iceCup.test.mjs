import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import {
  CatmullRomCurve3,
  DoubleSide,
  Euler,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Raycaster,
  Vector2,
  Vector3,
} from "three";
import { createIce, cupChips, cupOrb, makeCupPicker, splitPath } from "../src/app/ice-awards/geometry.ts";

const ice = createIce("cup");
const shell = new Mesh(ice.geometry, new MeshBasicMaterial({ side: DoubleSide }));
const { center, radius } = cupOrb;
const pick = makeCupPicker(ice);
beforeEach(() => ice.reset());

function strike(hit, cursor, pose = new Quaternion()) {
  const remaining = ice.cells.filter((cell) => !cell.gone);
  const contact = pick(pose, cursor.x, cursor.y);
  assert.ok(contact);
  const chips = cupChips(remaining, contact, hit);
  assert.ok(chips.length > 0);
  ice.detach(chips, pose, hit, contact.point, true);
  return chips;
}

test("Сфера стоит на оси чаши и помещается между стенками", () => {
  // Front reference: rim near y=94, stem starts near y=520 in a 930px image.
  const bowlMidpoint = 465 - (94 + 520) / 2;
  assert.equal(center.x, 0);
  assert.equal(center.z, 0);
  assert.ok(Math.abs(center.y - bowlMidpoint) < 20);
  for (const sign of [-1, 1]) {
    const ray = new Raycaster(center, new Vector3(sign, 0, 0));
    const [wall] = ray.intersectObject(shell);
    assert.ok(wall && wall.distance > radius);
  }
});

test("До первого удара чаша целая, без стартового скола и подвешенных осколков", () => {
  assert.equal(ice.suspended.length, 0);
  assert.ok(ice.cells.every((cell) => !cell.opening && !cell.gone));
  const towardCup = new Vector3(0, 0, -1);
  for (const [x, y] of [
    [0, 160],
    [-60, 160],
    [60, 160],
    [0, 232],
    [0, 100],
  ]) {
    const ray = new Raycaster(new Vector3(x, y, 1800), towardCup);
    const walls = ray.intersectObject(shell);
    assert.ok(walls.at(0).point.z > radius);
    assert.ok(walls.at(-1).point.z < -radius);
  }
  for (const tilt of [0, Math.PI / 6, Math.PI / 3]) {
    const up = new Vector3(0, Math.cos(tilt), Math.sin(tilt));
    const [top] = new Raycaster(center, up).intersectObject(shell);
    assert.ok(top && top.distance > radius);
  }
});

test("Каждый из семи ударов по центру чаши открывает больше шара, повтор закрывает его полностью", () => {
  // Sample the real triangles in front of the sphere independently of the
  // chip ranking and the area estimate used to choose the next fracture.
  const rays = [];
  for (let x = -120; x <= 120; x += 24) {
    for (let y = -120; y <= 120; y += 24) {
      if (Math.hypot(x, y) >= radius) continue;
      const ray = new Raycaster(new Vector3(x, center.y + y, 1800), new Vector3(0, 0, -1));
      rays.push(
        ray
          .intersectObject(shell)
          .filter((hit) => hit.point.z > 0)
          .map((hit) => ice.cells[ice.geometry.attributes.cell.getX(hit.face.a)]),
      );
    }
  }
  const visible = () => rays.filter((cells) => cells.every((cell) => cell.gone)).length / rays.length;
  for (const cursor of [new Vector2(0, 171), new Vector2(15, 163)]) {
    let previous = 0;
    assert.equal(visible(), 0);
    for (let hit = 1; hit <= 7; hit++) {
      strike(hit, cursor);
      const fraction = visible();
      assert.ok(fraction > previous);
      if (hit === 1) assert.ok(fraction < 0.16);
      if (hit < 7) assert.ok(ice.cells.some((c) => !c.gone));
      if (hit === 6) assert.ok(fraction > 0.7 && fraction < 1);
      previous = fraction;
    }
    assert.equal(visible(), 1);
    assert.ok(ice.cells.every((cell) => cell.gone));
    ice.reset();
    assert.equal(visible(), 0);
    assert.ok(ice.cells.every((cell) => ice.launches.image.data[cell.id * 12 + 3] < 0));
  }
});

test("После поворота скалывается стенка со стороны зрителя", () => {
  for (const yaw of [0, -0.22, 0.44, Math.PI]) {
    ice.reset();
    const pose = new Quaternion().setFromEuler(new Euler(0.1, yaw, 0));
    const target = center.clone().applyQuaternion(pose);
    const chips = strike(1, new Vector2(target.x, target.y), pose);
    assert.ok(chips.every((cell) => cell.center.clone().applyQuaternion(pose).z > target.z));
  }
});

test("Лёд отслаивается в точке касания ручки, до шара доходит только трещина", () => {
  for (const sign of [-1, 1]) {
    const pose = new Quaternion();
    for (const [i, [x, y]] of [
      [350, 240],
      [306, 346],
      [300, 150],
      [235, 85],
    ].entries()) {
      const cursor = new Vector2(sign * x, y);
      const contact = pick(pose, cursor.x, cursor.y);
      assert.ok(contact && contact.cell.part >= 2);
      const path = splitPath(contact, pose);
      assert.ok(path[0].distanceTo(contact.point) < 0.01);
      assert.ok(path.length > 2);
      assert.ok(Math.hypot(path.at(-1).x, path.at(-1).y - center.y) < 1);
      const chips = strike(i + 1, cursor);
      assert.ok(chips.includes(contact.cell));
      assert.ok(chips.every((c) => c.center.distanceTo(contact.point) < 85));
      assert.ok(ice.cells.every((c) => !c.gone || c.part === contact.cell.part));
    }
    ice.reset();
  }
});

test("Промахи и просветы ручек считаются фоном, основание колется локально", () => {
  const pose = new Quaternion();
  for (const [x, y] of [
    [-270, 240],
    [270, 240],
    [411, 300],
    [0, 399],
    [85, -130],
  ]) {
    assert.equal(pick(pose, x, y), null);
  }
  assert.ok(strike(1, new Vector2(0, -395)).every((c) => c.center.y < -340));
});

test("Попадание после поворота совпадает с видимым треугольником", () => {
  for (const yaw of [0, 0.3, 0.87, 2.8]) {
    const pose = new Quaternion().setFromEuler(new Euler(0.13, yaw, -0.07));
    const inv = pose.clone().invert();
    for (const [x, y] of [
      [0, 170],
      [220, 220],
      [-330, 235],
      [0, -180],
    ]) {
      const ray = new Raycaster(
        new Vector3(x, y, 1800).applyQuaternion(inv),
        new Vector3(0, 0, -1).applyQuaternion(inv),
      );
      const [hit] = ray.intersectObject(shell).filter((h) => ice.geometry.attributes.cell.getY(h.face.a) < 0);
      const contact = pick(pose, x, y);
      if (hit) assert.ok(contact && hit.point.distanceTo(contact.point) < 0.001);
      else assert.equal(contact, null);
    }
  }
});

test("Трещина проходит по ручкам и ножке без разрывов на чёрном фоне", () => {
  const q = new Quaternion();
  for (const [x, y] of [
    [-135, -407],
    [126, -399],
    [80, -360],
    [0, -215],
    [-350, 240],
    [-320, 200],
    [340, 335],
    [230, 55],
  ]) {
    const source = pick(q, x, y);
    assert.ok(source);
    const line = new CatmullRomCurve3(splitPath(source, q));
    for (const v of line.getSpacedPoints(80)) {
      assert.ok(pick(q, v.x, v.y), `Трещина от ${x},${y} вышла за контур`);
    }
  }
});
