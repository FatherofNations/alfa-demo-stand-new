import * as T from "three";
import { cupStrikes, splitPath, type Contact } from "./geometry";

// One tile per impact. Red stores the time of arrival along the crack,
// green the local depth in the strike pose, alpha its fine branching shape.
// No texture updates while the crack grows or the trophy is being rotated.
const span = 1024;
const tile = 768;
export function makeSplits() {
  const canvas = document.createElement("canvas");
  canvas.width = tile * 2;
  canvas.height = tile * Math.ceil(cupStrikes.length / 2);
  const ctx = canvas.getContext("2d")!;
  const atlas = new T.CanvasTexture(canvas);
  atlas.generateMipmaps = false;
  atlas.minFilter = T.LinearFilter;
  const turns = cupStrikes.map(() => new T.Matrix3());
  const times = cupStrikes.map(() => -10);
  function paint(index: number, contact: Contact, rotation: T.Quaternion, now: number) {
    turns[index].setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(rotation));
    times[index] = now;
    const route = splitPath(contact, rotation);
    const line = new T.CatmullRomCurve3(route);
    const length = line.getLength();
    if (length < 1) return clearTile(index);

    let seed = 113 + contact.cell.id * 391 + index;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    clearTile(index);
    ctx.save();
    ctx.translate(((index % 2) + 0.5) * tile, (Math.floor(index / 2) + 0.5) * tile);
    ctx.scale(tile / span, -tile / span);
    ctx.lineCap = "round";
    function stroke(p: T.Vector3, q: T.Vector3, t: number, w: number, alpha: number) {
      ctx.strokeStyle = `rgba(${Math.round(244 * t)},${Math.round(128 + q.z / 4)},255,${alpha})`;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
    function fork(from: T.Vector3, heading: number, t: number, depth: number) {
      const steps = 2 + Math.floor(random() * (depth ? 6 : 3));
      let p = from;
      for (let i = 0; i < steps; i++) {
        const a = heading + (random() - 0.5) * 1.08;
        const d = 3 + random() * (depth ? 13 : 7);
        const q = new T.Vector3(p.x + d * Math.cos(a), p.y + d * Math.sin(a), p.z);
        stroke(p, q, Math.min(1, t + i * 0.022), (depth ? 2.2 : 1.38) * (1 - (0.58 * i) / steps), 0.7);
        if (depth && random() < 0.35) fork(q, a + (random() < 0.5 ? -0.75 : 0.75), t + 0.025, 0);
        p = q;
      }
    }
    let p = route[0];
    const count = Math.max(3, Math.round(length / 8));
    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const q = line.getPointAt(t);
      const tangent = line.getTangentAt(t);
      const rough = (random() - 0.5) * 12 + Math.sin(t * 27) * 4;
      q.x += tangent.y * rough;
      q.y -= tangent.x * rough;
      const w = (3.3 - 1.6 * t) * (0.7 + random() * 0.64);
      stroke(p, q, t, w * 3.2, 0.13);
      stroke(p, q, t, w, 0.95);
      if (random() < 0.31) {
        const bend = (random() < 0.5 ? -1 : 1) * (0.38 + random());
        fork(q, Math.atan2(tangent.y, tangent.x) + bend, t, 1);
      }
      p = q;
    }
    ctx.restore();
  }
  function clearTile(i: number) {
    ctx.clearRect((i % 2) * tile, Math.floor(i / 2) * tile, tile, tile);
    atlas.needsUpdate = true;
  }
  return { atlas, turns, times, paint };
}
