import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import {
  building,
  deskView,
  laptopPlacement,
  officeAt,
  placeCamera,
  placeRecording,
  recordingHeight,
  rooms,
  stops,
  tripDuration,
} from "../src/app/offices/path.ts";
import { portraitGeometry } from "../src/app/offices/portrait.ts";
import { reflectCamera, strengths } from "../src/app/offices/mirrors.ts";

const screens = [
  [1920, 1080],
  [1194, 834],
  [768, 1024],
  [390, 844],
  [320, 568],
  [844, 390],
  [390, 390],
  [700, 525],
  [2560, 1080],
];
const camera = (w, h) => new PerspectiveCamera(42, w / h, 3, 12000);
const aim = [
  [0, 0],
  [-3.1, -1.6],
  [3.1, 1.6],
  [-3.1, 1.6],
  [3.1, -1.6],
];

test("Оба экрана и клавиатуры направлены к сидящим, а контактная тень совпадает с основанием", () => {
  const up = new Vector3(0, 1, 0);
  for (const id of ["small", "large"]) {
    const { x, z, yaw, baseZ, contactX, contactZ } = laptopPlacement(id);
    const chair = new Vector3(rooms[id].x, 0, deskView.chairZ);
    const onTable = (dx, dz) => new Vector3(dx, 0, dz).applyAxisAngle(up, yaw).add(new Vector3(x, 0, z));
    const hinge = onTable(0, 3);
    const towardSeat = chair.clone().sub(hinge).normalize();
    const screenNormal = new Vector3(0, 0, -1).applyAxisAngle(up, yaw);
    assert.ok(screenNormal.dot(towardSeat) > 0.999);
    const center = onTable(0, baseZ);
    assert.ok(center.distanceTo(chair) < hinge.distanceTo(chair));
    assert.ok(center.distanceTo(new Vector3(contactX, 0, contactZ)) < 1e-8);
    for (const dx of [-17, 17]) {
      for (const dz of [-17.5, 3.5]) {
        const corner = onTable(dx, dz);
        assert.ok(Math.abs(corner.x - chair.x) < 94 && Math.abs(corner.z + 398) < 47.5);
      }
    }
  }
});

test("При параллаксе ноутбуки целиком помещаются в кадр на узких и широких экранах", () => {
  const up = new Vector3(0, 1, 0);
  for (const id of ["small", "large"]) {
    const { x, z, yaw } = laptopPlacement(id);
    const origin = new Vector3(x, rooms[id].floor + deskView.table, z);
    const corners = [-17, 17].flatMap((side) =>
      [
        [0, -17.5],
        [0, 3.5],
        [22, 6.7],
      ].map(([y, depth]) => new Vector3(side, y, depth).applyAxisAngle(up, yaw).add(origin)),
    );
    for (const [width, height] of screens) {
      const cam = camera(width, height);
      for (const [dx, dy] of aim) {
        placeCamera(cam, stops[id], dx, dy);
        for (const corner of corners) {
          const point = corner.clone().project(cam);
          assert.ok(Math.abs(point.x) < 0.96 && Math.abs(point.y) < 0.7);
        }
      }
    }
  }
});

test("Обе фотографии целиком помещаются в кадр и не пересекаются со столом", () => {
  for (const id of ["small", "large"]) {
    const geo = portraitGeometry(id, deskView);
    const { position, uv } = geo.attributes;
    const { x, floor } = rooms[id];
    const corners = new Set();
    const point = new Vector3();
    for (let i = 0; i < position.count; i++) {
      assert.ok(position.getY(i) > deskView.table + 0.055);
      if (Number.isInteger(uv.getX(i)) && Number.isInteger(uv.getY(i)))
        corners.add([uv.getX(i), uv.getY(i)].join(","));
    }
    assert.deepEqual(corners, new Set(["0,0", "0,1", "1,0", "1,1"]));
    for (const [w, h] of screens) {
      const cam = camera(w, h);
      for (const [dx, dy] of aim) {
        placeCamera(cam, stops[id], dx, dy);
        for (let i = 0; i < position.count; i++) {
          point.fromBufferAttribute(position, i);
          point.set(point.x + x, point.y + floor, point.z + deskView.chairZ).project(cam);
          assert.ok(Math.abs(point.x) < 0.92 && point.y < 0.86 && point.y > -0.68 && Math.abs(point.z) < 1);
          // Keep the entire lower band free for the stacked mobile caption.
          if (w <= h) assert.ok(point.y > -0.39);
        }
      }
    }
    geo.dispose();
  }
});

test("Общий план вмещает всё здание и только окна первого и третьего этажей ведут к персонам", () => {
  for (const [w, h] of screens) {
    const cam = camera(w, h);
    for (const [dx, dy] of aim) {
      placeCamera(cam, stops.street, dx, dy);
      for (const x of [-10, building.width + 10]) {
        for (const y of [0, building.height]) {
          const p = new Vector3(x, y, 34).project(cam);
          assert.ok(Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98);
        }
      }
      // Click interior points away from the piers, including the entrance
      // on the pavement and the working floor between the two destinations.
      for (const [x, y, office] of [
        [450, 145, "small"],
        [1230, 835, "large"],
        [840, 144, null],
        [840, 500, null],
        [840, 1080, null],
        [840, -60, null],
      ]) {
        const p = new Vector3(x, y, 0).project(cam);
        assert.equal(officeAt(((1 + p.x) * w) / 2, ((1 - p.y) * h) / 2, w, h), office);
      }
    }
  }
});

test("За один перелёт камера ровно дважды проходит сквозь окна разных этажей", () => {
  assert.equal(tripDuration, 6400);
  const cam = camera(1194, 834);
  const crossings = [];
  placeCamera(cam, 0);
  const previous = cam.position.clone();
  for (let i = 1; i <= 1000; i++) {
    placeCamera(cam, i / 1000);
    const { x, y, z } = cam.position;
    assert.ok(cam.position.distanceTo(previous) < 18);
    assert.ok(previous.z <= z || i > 500);
    assert.ok(previous.z >= z || i <= 500);
    const outdoors = z >= 0;
    if (outdoors !== previous.z >= 0) {
      const office = z >= 0 ? "small" : "large";
      crossings.push(office);
      assert.ok(Math.abs(x - rooms[office].x) < 10);
      assert.ok(y > rooms[office].floor + 60 && y < rooms[office].floor + building.opening - 60);
    }
    previous.copy(cam.position);
  }
  assert.deepEqual(crossings, ["small", "large"]);
});

test("Камера остаётся над столом у обоих портретов, включая обратный пролёт", () => {
  const view = camera(390, 844);
  for (let i = 0; i <= 1000; i++) {
    const t = i / 1000;
    placeCamera(view, t);
    const floor = t < 0.5 ? 18 : 686;
    assert.ok(view.position.y > floor + 59);
    const [desk, tiles] = strengths(view.position.z);
    assert.ok(desk >= 0 && desk <= 1 && tiles >= 0 && tiles <= 1);
    if (view.position.z > 510) assert.equal(desk + tiles, 0);
  }
});

test("Отражение совпадает с предметом на границе стола и не захватывает его нижнюю сторону", () => {
  for (const [w, h] of screens) {
    const normal = camera(w, h),
      mirror = camera(w, h);
    for (const t of [0, 0.084, 0.173, 0.206, 0.245, 0.746, 0.822, 0.91, 1]) {
      placeCamera(normal, t, 1.3, -0.56);
      const seat = t < 0.5 ? 450 : 1230;
      const floor = t < 0.5 ? 18 : 686;
      for (const height of [floor, floor + 59]) {
        reflectCamera(normal, height, mirror);
        for (const x of [-36, 0, 43]) {
          const real = new Vector3(seat + x, height + 6, -413);
          const reflected = new Vector3(seat + x, height - 6, -413);
          const a = real.clone().project(mirror);
          const b = reflected.clone().project(normal);
          assert.ok(Math.abs(a.x - b.x) < 1e-8 && Math.abs(a.y + b.y) < 1e-8);
          assert.ok(a.z >= -1 && a.z <= 1);
          assert.ok(reflected.project(mirror).z < -1);
        }
      }
    }
  }
});

test("Портреты помещаются в обе записи с учётом кадрирования видео на экране", () => {
  for (const [w, h] of [
    ...screens,
    [320, 400],
    [321, 400],
    [360, 880],
    [360, 900],
    [3440, 1440],
    [2400, 1000],
  ]) {
    const mobile = w / h <= 0.8;
    const height = recordingHeight(w, h, mobile);
    const width = height * (mobile ? 720 / 1800 : 1664 / 1040);
    // The clips have scenery all the way to the edges on every screen.
    assert.ok(width >= w - 0.001 && height >= h - 0.001);
    const cam = camera(width, height);
    placeRecording(cam, stops.street, mobile);
    for (const [x, y, office] of [
      [450, 145, "small"],
      [1230, 835, "large"],
      [840, 144, null],
    ]) {
      const p = new Vector3(x, y, 0).project(cam);
      assert.equal(officeAt((w + p.x * width) * 0.5, (h - p.y * height) * 0.5, w, h), office);
    }
    for (const x of [0, 1680])
      for (const y of [0, 1164]) {
        const p = new Vector3(x, y, 34).project(cam);
        assert.ok(Math.abs(p.x) * width < w && Math.abs(p.y) * height < h);
      }
    for (const id of ["small", "large"]) {
      const geo = portraitGeometry(id, deskView),
        positions = geo.attributes.position;
      const eye = new Vector3(),
        { x, floor } = rooms[id];
      placeRecording(cam, stops[id], mobile);
      for (let i = 0; i < positions.count; i++) {
        eye.fromBufferAttribute(positions, i);
        eye.set(eye.x + x, eye.y + floor, eye.z + deskView.chairZ).project(cam);
        assert.ok(
          Math.abs(eye.x) * width < w && Math.abs(eye.y) * height < h,
          [w, h, id, i, eye.x, eye.y].join(" "),
        );
      }
      geo.dispose();
    }
  }
});
