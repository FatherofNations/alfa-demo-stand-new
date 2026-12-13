import * as THREE from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";

const noise = new ImprovedNoise();
const { smoothstep } = THREE.MathUtils;
const inside = 0.705; // Orb radius plus clearance, as in scripts/ice-model.py.
const support = 0.33;
const lip = 0.11;
const levels = 2;
const extraIndices = 3 * (4 ** levels - 1);

// Invert the compact kernel after summing neighbours. Overlapping bites
// form one opening without tracing the straight Voronoi borders.
function edge(weight: number, offset: number) {
  const d = Math.max(0, support - 0.262 * Math.sqrt(weight));
  return d + offset * smoothstep(d, 0.015, 0.11) * (1 - smoothstep(d, 0.2, support));
}

// Preserve the exact exterior of the GLB and refine only the struck area.
// The resulting indexed surface is also used for picking at oblique angles.
export function createCrust(source: THREE.BufferGeometry, centers: THREE.Vector3[]) {
  const { position, normal, uv } = source.attributes;
  const rest: number[] = [];
  const normals: number[] = [];
  const skin: number[] = [];
  const remap = new Int32Array(position.count).fill(-1);
  for (const i of source.getIndex()!.array) {
    if (uv.getX(i) < 0.5) continue;
    if (remap[i] < 0) {
      remap[i] = rest.length / 3;
      rest.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    }
    skin.push(remap[i]);
  }

  const mesh = new THREE.BufferGeometry();
  const baseCount = rest.length / 3;
  const middle = new Map<number, number>();
  const refined = new Map<number, number[]>();
  const rim: number[] = [];
  let previous = 0;
  let coords = new Float32Array(0);
  let field = new Float32Array(0);
  let weights = new Float32Array(0);
  let faces = new Uint32Array(0);

  // Reuse CPU and GPU buffers between hits. Grow only when a new patch of
  // crust needs more vertices. The refinement cache is discarded on reset.
  function reserve(count: number, indices: number) {
    if (count * 3 <= coords.length && indices <= faces.length) return;
    mesh.dispose();
    const capacity = Math.max(count, baseCount * 2, coords.length / 3);
    const grow = (old: Float32Array, n: number) => {
      const next = new Float32Array(n);
      next.set(old);
      return next;
    };
    coords = grow(coords, capacity * 3);
    field = grow(field, capacity * 2);
    weights = grow(weights, capacity * 2);
    faces = new Uint32Array(Math.max(indices, skin.length * 2, faces.length));
    const dynamic = (data: Float32Array | Uint32Array, stride: number) =>
      new THREE.BufferAttribute(data, stride).setUsage(THREE.DynamicDrawUsage);
    mesh.setAttribute("position", dynamic(coords, 3));
    mesh.setAttribute("normal", dynamic(new Float32Array(coords.length), 3));
    mesh.setAttribute("uv", dynamic(field, 2));
    mesh.setIndex(dynamic(faces, 1));
  }

  // Contributions from prior taps are immutable. Old vertices only need the
  // new chips, while newly split edges are sampled against all previous hits.
  function carve(i: number, ids: number[], from: number) {
    const j = i * 3,
      k = i * 2;
    const rx = rest[j],
      ry = rest[j + 1],
      rz = rest[j + 2];
    const radius = Math.sqrt(rx * rx + ry * ry + rz * rz);
    const x = rx / radius,
      y = ry / radius,
      z = rz / radius;
    let outer = 0,
      inner = 0;
    for (let n = from; n < ids.length; n++) {
      const id = ids[n],
        d = centers[id];
      const f = 1 - (2 - 2 * (x * d.x + y * d.y + z * d.z)) / (support * support);
      if (f <= 0) continue;
      if (id % 2) inner += f * f * f;
      else outer += f * f * f;
    }
    if (!outer && !inner) return;
    // The grain is fixed in object space and has three scales: a scalloped
    // break, smaller flakes and a final granular edge around the portrait.
    const rock = noise.noise(x * 8, y * 8, z * 8);
    const flake = noise.noise(x * 20, y * 20, z * 20);
    const grit = noise.noise(x * 54, y * 54, z * 54);
    const oldOuter = field[k];
    const oldInner = field[k + 1];
    weights[k] += outer;
    weights[k + 1] += inner;
    const a = Math.min(oldOuter, edge(weights[k], 0.071 * rock + 0.032 * flake + 0.017 * grit));
    const b = Math.min(oldInner, edge(weights[k + 1], 0.1 * rock - 0.05 * flake + 0.03 * grit));
    field[k] = a;
    field[k + 1] = b;
    const peel = 1 - smoothstep(a, 0.073, 0.184);
    const hole = 1 - smoothstep(b, lip, 0.222);
    const depth = 0.43 * Math.max(peel, hole) + 0.57 * hole;
    const scale = 1 - depth * (1 - inside / radius);
    coords[j] = rx * scale;
    coords[j + 1] = ry * scale;
    coords[j + 2] = rz * scale;
    if ((a < oldOuter && b > lip && a > 0.105 && a < 0.17) || (b < oldInner && b > lip && b < 0.175))
      rim.push(i);
  }

  function midpoint(a: number, b: number) {
    const key = Math.min(a, b) * 0x100000000 + Math.max(a, b);
    const known = middle.get(key);
    if (known !== undefined) return known;
    const i = rest.length / 3;
    middle.set(key, i);
    for (let k = 0; k < 3; k++) {
      rest.push((rest[a * 3 + k] + rest[b * 3 + k]) * 0.5);
      normals.push((normals[a * 3 + k] + normals[b * 3 + k]) * 0.5);
    }
    return i;
  }

  function divide(out: number[], a: number, b: number, c: number, remaining: number) {
    if (!remaining) {
      out.push(a, b, c);
      return;
    }
    const ab = midpoint(a, b),
      bc = midpoint(b, c),
      ca = midpoint(c, a);
    divide(out, a, ab, ca, remaining - 1);
    divide(out, b, bc, ab, remaining - 1);
    divide(out, c, ca, bc, remaining - 1);
    divide(out, ab, bc, ca, remaining - 1);
  }

  function rebuild(ids: number[], final: boolean) {
    rim.length = 0;
    if (final) {
      mesh.setDrawRange(0, 0);
      return;
    }
    const start = rest.length / 3;
    if (!ids.length) {
      middle.clear();
      refined.clear();
      rest.length = normals.length = baseCount * 3;
      reserve(baseCount, skin.length);
      coords.set(rest);
      field.fill(support);
      weights.fill(0);
    } else {
      for (let i = 0; i < start; i++) carve(i, ids, previous);
      for (let t = 0; t < skin.length; t += 3) {
        if (refined.has(t)) continue;
        const a = skin[t],
          b = skin[t + 1],
          c = skin[t + 2];
        if (Math.min(field[2 * a], field[2 * b], field[2 * c]) >= 0.295) continue;
        const patch: number[] = [];
        divide(patch, a, b, c, levels);
        refined.set(t, patch);
      }
      const count = rest.length / 3;
      const required = skin.length + refined.size * extraIndices;
      if (count * 3 > coords.length || required > faces.length)
        reserve(Math.ceil(count * 1.35), Math.ceil(required * 1.35));
      for (let i = start; i < count; i++) {
        for (let k = 3 * i; k < 3 * i + 3; k++) coords[k] = rest[k];
        field[2 * i] = field[2 * i + 1] = support;
        carve(i, ids, 0);
      }
    }
    previous = ids.length;
    let cursor = 0;
    for (let t = 0; t < skin.length; t += 3) {
      const patch = refined.get(t);
      if (!patch) {
        faces[cursor++] = skin[t];
        faces[cursor++] = skin[t + 1];
        faces[cursor++] = skin[t + 2];
        continue;
      }
      for (let i = 0; i < patch.length; i += 3) {
        const a = patch[i],
          b = patch[i + 1],
          c = patch[i + 2];
        if (Math.max(field[2 * a + 1], field[2 * b + 1], field[2 * c + 1]) <= lip) continue;
        faces[cursor++] = a;
        faces[cursor++] = b;
        faces[cursor++] = c;
      }
    }
    mesh.attributes.normal.array.set(normals);
    for (const attr of Object.values(mesh.attributes)) attr.needsUpdate = true;
    mesh.index!.needsUpdate = true;
    mesh.setDrawRange(0, cursor);
  }

  function chipOrigin(seed: number) {
    if (!rim.length) return;
    const i = rim[Math.floor(((seed * 0.61803398875) % 1) * rim.length)];
    return new THREE.Vector3().fromArray(coords, 3 * i);
  }

  return { mesh, rebuild, chipOrigin };
}
