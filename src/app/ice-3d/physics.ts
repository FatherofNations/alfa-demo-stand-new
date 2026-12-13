import * as THREE from "three";
import { createCrust } from "./crust";

export const initialRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.147, 0.244, -0.116));
const up = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3(1, 0, 0);
const delta = new THREE.Quaternion();

export function rotate(orientation: THREE.Quaternion, x: number, y: number) {
  orientation.premultiply(delta.setFromAxisAngle(up, x));
  orientation.premultiply(delta.setFromAxisAngle(right, y)).normalize();
}

export type Strike = {
  time: number;
  local: THREE.Vector3;
  rotation: THREE.Quaternion;
  cells: number[];
};

type Cell = {
  center: THREE.Vector3;
  direction: THREE.Vector3;
  indices: number[];
};

// The GLB holds the connected surface and the closed solids released at impact.
export function createShell(source: THREE.BufferGeometry) {
  const { position, uv } = source.attributes;
  const index = source.getIndex()!;
  const cells: Cell[] = [];
  const point = new THREE.Vector3();
  for (let i = 0; i < index.count; i++) {
    const vertex = index.getX(i);
    const id = uv.getY(vertex);
    const cell = (cells[id] ??= {
      center: new THREE.Vector3(),
      direction: new THREE.Vector3(),
      indices: [],
    });
    cell.center.add(point.fromBufferAttribute(position, vertex));
    cell.indices.push(vertex);
  }
  for (const cell of cells) {
    cell.center.divideScalar(cell.indices.length);
    cell.direction.copy(cell.center).normalize();
  }
  const crust = createCrust(
    source,
    cells.map((cell) => cell.direction),
  );
  const loose = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(source.attributes)) loose.setAttribute(name, attr);
  loose.setIndex(index.clone().setUsage(THREE.DynamicDrawUsage));
  const parts = [crust.mesh, loose];
  // Each row describes the exact release pose of one real piece. One draw
  // call animates even the final break, with no per-frame mesh uploads.
  const data = new Float32Array(12 * cells.length);
  const launches = new THREE.DataTexture(data, 3, cells.length, THREE.RGBAFormat, THREE.FloatType);
  function update(hits: Strike[]) {
    const gone = hits.flatMap((hit) => hit.cells);
    crust.rebuild(gone, hits.length > chipCounts.length);
    let offset = 0;
    for (const id of gone) {
      loose.index!.array.set(cells[id].indices, offset);
      offset += cells[id].indices.length;
    }
    loose.index!.needsUpdate = true;
    loose.setDrawRange(0, offset);
    const hit = hits.at(-1);
    if (hit)
      for (const id of hit.cells) {
        const cell = cells[id];
        const k = id * 12;
        cell.center.toArray(data, k);
        data[k + 3] = hit.time / 1000;
        hit.rotation.toArray(data, k + 4);
        data[k + 8] = hits.length === sphereHits ? 1 : 0;
        data[k + 9] = cell.center.distanceTo(hit.local);
      }
    launches.needsUpdate = true;
  }
  update([]);
  return {
    parts,
    chipOrigin: crust.chipOrigin,
    cells,
    launches,
    update,
    dispose() {
      parts.forEach((part) => part.dispose());
      launches.dispose();
    },
  };
}

export const chipCounts = [3, 5, 7, 9, 11, 12];
export const sphereHits = chipCounts.length + 1;

export function detach(cells: Cell[], hits: Strike[], local: THREE.Vector3) {
  const gone = new Set(hits.flatMap((hit) => hit.cells));
  const direction = local.clone().normalize();
  // A tap on fresh ice can only shed the outer skin. On subsequent
  // hits, peel the exposed inner cells and frost around the same point.
  const budget = chipCounts[hits.length];
  if (!budget) return cells.flatMap((_, i) => (gone.has(i) ? [] : [i]));
  return cells
    .map((cell, id) => ({
      id,
      score: cell.direction.distanceToSquared(direction) * (1 + 0.11 * Math.sin(id * 17)) - (id % 2) * 0.065,
    }))
    .filter(({ id }) => !gone.has(id) && (id % 2 === 0 || gone.has(id - 1)))
    .sort((a, b) => a.score - b.score)
    .slice(0, budget)
    .map(({ id }) => id);
}

// Keep the airborne effect independent of how deep each hit cuts.
export const debrisCounts = [48, 64, 80, 92, 110, 132, 160];
export const debrisCapacity = debrisCounts.reduce((sum, count) => sum + count, 0);
const transform = new THREE.Object3D();

// Keep each chip on its original trajectory when the remaining shell turns.
export function release(origin: THREE.Vector3, id: number, hit: Strike) {
  const center = origin.clone().applyQuaternion(hit.rotation);
  const radial = center.clone().normalize();
  let seed = id + 1;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const angle = id * 2.4 + random() * 0.65;
  const scatter = new THREE.Vector3(Math.cos(angle), Math.sin(angle), random() - 0.5);
  const velocity = radial.clone();
  velocity.z *= 0.32;
  velocity.addScaledVector(scatter, 0.32 + random() * 0.45);
  if (Math.hypot(velocity.x, velocity.y) < 0.32) velocity.addScaledVector(scatter, 0.5);
  velocity.normalize().multiplyScalar(1.6 + random() * 2.85);
  const axis = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
  const spin = 4 + random() * 8;
  const delay = random() ** 2 * 0.13;
  const radius = 0.007 + random() ** 3 * 0.021;
  const size = new THREE.Vector3(1, 0.38 + random() * 0.56, 0.31 + random() * 0.52).multiplyScalar(radius);
  return (batch: THREE.InstancedMesh, now: number) => {
    const t = Math.max(0, (now - hit.time) / 1000 - delay) / (1 - delay / 0.95);
    if (t >= 0.95) return;
    const scale = 1 - THREE.MathUtils.smoothstep(t, 0.5, 0.95);
    transform.position.copy(center).addScaledVector(velocity, t);
    transform.position.y -= 1.8 * t * t;
    transform.quaternion.setFromAxisAngle(axis, angle + t * spin).multiply(hit.rotation);
    transform.scale.copy(size).multiplyScalar(scale);
    transform.updateMatrix();
    batch.setMatrixAt(batch.count++, transform.matrix);
  };
}
