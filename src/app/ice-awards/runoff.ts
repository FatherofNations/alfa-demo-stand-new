import * as T from "three";
import type { Waterway } from "./geometry";
import type { makeThaw } from "./thaw";

export const dropCapacity = 64;
const size = 512;
const sample = (n: number) => Math.abs(Math.sin(n * 17.371) * 43758.54) % 1;
const smooth = T.MathUtils.smoothstep;

// A transient film in the same surface coordinates as the heat. Water can
// run over cold ice without warming it or adding to the portrait progress.
function makeFilm() {
  const data = new Uint8Array(size * size * 2);
  const map = new T.DataTexture(data, size, size, T.RGFormat);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const damp = new Set<number>();
  let remainder = 0;
  return {
    map,
    reset() {
      data.fill(0);
      damp.clear();
      remainder = 0;
      map.needsUpdate = true;
    },
    fade(dt: number) {
      if (!damp.size) return;
      remainder += (255 * dt) / 1.7;
      const loss = Math.floor(remainder);
      remainder -= loss;
      for (const k of damp) {
        data[k] = Math.max(0, data[k] - loss);
        if (!data[k]) damp.delete(k);
      }
      map.needsUpdate = true;
    },
    get active() {
      return damp.size > 0;
    },
    trace(x: number, y: number, layer: number, width: number) {
      if (!damp.size) map.needsUpdate = true;
      const u = (size - 1 + x) / 2,
        v = (size - 1 + y) / 2;
      for (let j = Math.ceil(v - width); j <= v + width; j++) {
        for (let i = Math.ceil(u - width); i <= u + width; i++) {
          const d = ((i - u) ** 2 + (j - v) ** 2) / (width * width);
          if (d >= 1) continue;
          const k = 2 * (j * size + i) + layer;
          data[k] = Math.max(data[k], Math.round(255 * (1 - d) ** 1.4));
          damp.add(k);
        }
      }
    },
  };
}

type Bead = {
  path: Waterway;
  start: number;
  threshold: number;
  radius: number;
  gather: number;
  speed: number;
  age: number;
  step: number;
  travel: number;
  falling: number;
};

export function makeRunoff(paths: Waterway[], thaw: ReturnType<typeof makeThaw>) {
  const film = makeFilm();
  const beads: Bead[] = [];
  let seed = 0;
  // Stagger the nucleation sites by arc length. Small beads cling for
  // longer, while larger ones overcome surface tension and run earlier.
  for (const path of paths) {
    const points = path.points;
    let remaining = 8 + 30 * sample(beads.length + 36);
    for (let i = 1; i < points.length - 1; i++) {
      remaining -= points[i].outer.distanceTo(points[i - 1].outer);
      if (remaining > 0) continue;
      const k = ++seed;
      remaining = 30 + 24 * sample(k + 10);
      // The bowl's longitudes converge at the stem. Space sources by
      // physical distance as well, or one touch there produces a shower.
      const here = points[i].outer;
      if (
        beads.some(
          (b) =>
            b.path.layer === path.layer &&
            b.path.points[b.start].outer.distanceToSquared(here) < (path.layer ? 29 : 46) ** 2,
        )
      )
        continue;
      const volume = sample(k + 72);
      beads.push({
        path,
        start: i,
        step: i,
        travel: 0,
        age: -1,
        falling: 0,
        radius: 4.1 + 4.8 * volume,
        threshold: 0.13 + 0.56 * sample(k + 54),
        gather: 0.27 + 0.4 * (1 - volume),
        speed: 144 + 155 * volume,
      });
    }
  }
  const p = new T.Vector3(),
    delta = new T.Vector3(),
    transform = new T.Object3D();
  function slide(b: Bead, dt: number, scale: number) {
    const { points, layer } = b.path;
    const speed = b.speed * smooth(b.age, b.gather, b.gather + 0.54);
    let distance = dt * speed;
    // Substeps keep the thin trailing stream connected on slower devices.
    while (distance > 0 && b.step < points.length - 1) {
      const a = points[b.step],
        c = points[b.step + 1];
      const length = a.outer.distanceTo(c.outer);
      const step = Math.min(distance, 1.7);
      distance -= step;
      const slope = T.MathUtils.clamp((a.outer.y - c.outer.y) / length, 0, 1);
      b.travel += step * (0.32 + 0.68 * slope);
      p.lerpVectors(a.outer, c.outer, Math.min(1, b.travel / length));
      const taper = 0.86 + 0.14 * Math.sin(0.16 * p.y + 0.08 * p.x + b.start);
      film.trace(p.x, p.y, layer, (0.95 + b.radius * 0.27) * taper * Math.sqrt(scale));
      if (b.travel >= length) {
        b.step++;
        b.travel -= length;
      }
    }
    const last = points.length - 1;
    const i = Math.min(last - 1, b.step);
    const a = points[i],
      c = points[i + 1];
    const t = b.step === last ? 1 : b.travel / a.outer.distanceTo(c.outer);
    p.lerpVectors(a.outer, c.outer, t);
    delta.lerpVectors(a.inset, c.inset, t);
    p.addScaledVector(delta, thaw.recession(p, layer));
    // Only the underside of the handle or the base lets a drop fall free.
    if (b.step === last) {
      b.falling += dt;
      p.y -= b.falling * (speed * 0.45 + 840 * b.falling);
    }
    const r = b.radius * scale * smooth(b.age, 0, b.gather) * (1 - smooth(b.falling, 0.23, 0.63));
    const stretch = speed / 510 + b.falling * 0.8;
    transform.position.copy(p);
    transform.position.z += 0.55 * r + 1.8;
    transform.rotation.z =
      Math.atan2(c.outer.x - a.outer.x, Math.max(2, a.outer.y - c.outer.y)) *
      (1 - smooth(b.falling, 0, 0.14)) *
      smooth(speed, 0, 125);
    transform.scale.set(r / Math.sqrt(1 + stretch), r * (1 + stretch), r * 0.76);
    transform.updateMatrix();
  }
  return {
    map: film.map,
    reset() {
      film.reset();
      for (const b of beads) {
        b.step = b.start;
        b.age = -1;
        b.travel = b.falling = 0;
      }
    },
    advance(batch: T.InstancedMesh, dt: number, zoom = 1) {
      // Keep highlights readable on phone-sized cups. The flow and heat
      // coordinates stay in model space at all viewport sizes.
      const scale = T.MathUtils.clamp(0.64 / zoom, 1, 1.42);
      film.fade(dt);
      batch.count = 0;
      for (const b of beads) {
        if (b.falling >= 0.63) continue;
        if (b.age < 0) {
          const { x, y } = b.path.points[b.start].outer;
          if (thaw.heat(x, y, b.path.layer) < b.threshold) continue;
          b.age = 0;
        }
        b.age += dt;
        slide(b, dt, scale);
        if (batch.count < dropCapacity) batch.setMatrixAt(batch.count++, transform.matrix);
      }
      if (batch.count) batch.instanceMatrix.needsUpdate = true;
      return batch.count > 0 || film.active;
    },
  };
}
