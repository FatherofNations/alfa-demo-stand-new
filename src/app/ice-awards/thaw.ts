import * as T from "three";
import type { Cell, Contact, cupOrb } from "./geometry";

const side = 256;
const pixel = 4;
const half = (side - 1) / 2;
const offset = (v: number) => v / pixel + half;
const at = (x: number, y: number) => 2 * (Math.round(offset(y)) * side + Math.round(offset(x)));
// Match the vertex displacement in the melt pass, including linear sampling.
export const maxRecession = 0.87;

// The cup stays face-on in this mode. Red tracks the bowl and stem, green
// the handles, so even a brush over a joint cannot melt through to the bowl.
export function makeThaw(cells: Cell[], orb: typeof cupOrb, firstHandle: number) {
  const handleStart = cells.findIndex((cell) => cell.part === firstHandle);
  const channel = (cell: Cell) => Number(cell.part >= firstHandle);
  const pixels = new Uint8Array(2 * side * side);
  const map = new T.DataTexture(pixels, side, side, T.RGFormat);
  map.minFilter = map.magFilter = T.LinearFilter;
  const targets = new Float32Array(pixels.length);
  const levels = new Float32Array(pixels.length);
  const pending = new Set<number>();
  const melted = 204; // Credit toward release only. The material stays continuous through this value.
  const { center, radius } = orb;
  const windowMask = new Uint8Array(pixels.length);
  const resistance = new Float32Array(side * side);
  let windowSize = 0;
  let cleared = 0;
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const x = (i - half) * pixel;
      const y = (j - half) * pixel;
      // Vary the melt rate along fixed veins in the ice. The uneven lip
      // stays attached to the surface as the finger moves past it.
      const grain = x + 5.5 * Math.sin(y * 0.047 + x * 0.013);
      resistance[j * side + i] =
        0.26 * Math.sin(grain * 0.077 + y * 0.041) +
        0.16 * Math.cos(grain * 0.17 - y * 0.069) +
        0.09 * Math.sin(x * 0.24 + y * 0.22);
      if ((x - center.x) ** 2 + (y - center.y) ** 2 > radius * radius) continue;
      windowMask[2 * (j * side + i)] = 1;
      windowSize++;
    }
  }
  function heat(x: number, y: number, layer: number) {
    const u = offset(x),
      v = offset(y);
    const i = Math.floor(u),
      j = Math.floor(v);
    const k = 2 * (j * side + i) + layer;
    const row = 2 * side;
    const { lerp } = T.MathUtils;
    return (
      lerp(lerp(pixels[k], pixels[k + 2], u - i), lerp(pixels[k + row], pixels[k + row + 2], u - i), v - j) /
      255
    );
  }
  function recession(p: T.Vector3, layer: number) {
    return maxRecession * T.MathUtils.smoothstep(heat(p.x, p.y, layer), 0.15, 1);
  }
  let active: Contact | null = null;
  function reset() {
    active = null;
    cleared = 0;
    pending.clear();
    pixels.fill(0);
    targets.fill(0);
    levels.fill(0);
    map.needsUpdate = true;
  }
  reset();

  // A finite footprint, even for an indefinitely held finger. Only a
  // neighbourhood of the contact point is updated, independent of cup height.
  const reach = (layer: number) => (layer ? 68 : 106);
  function warm(x: number, y: number, layer: number, amount: number) {
    const cx = offset(x),
      cy = offset(y);
    const r = reach(layer) / pixel;
    for (let j = Math.max(0, Math.ceil(cy - r)); j <= Math.min(side - 1, cy + r); j++) {
      for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(side - 1, cx + r); i++) {
        const d2 = ((i - cx) ** 2 + (j - cy) ** 2) / (r * r);
        if (d2 >= 1) continue;
        const k = 2 * (j * side + i) + layer;
        const weight = ((1 - d2) * (1 - d2 * resistance[j * side + i])) ** 2;
        const limit = Math.min(1.25, 4 * weight);
        if (targets[k] >= limit - 0.0001) continue;
        targets[k] = Math.min(limit, targets[k] + amount * weight);
        pending.add(k);
      }
    }
  }
  function touch(contact: Contact | null, start = false) {
    const last = active;
    active = contact;
    if (!contact) return;
    const { x, y } = contact.point;
    const layer = channel(contact.cell);
    if (start) return warm(x, y, layer, 0.51);
    if (!last || channel(last.cell) !== layer) return;
    // Integrate over distance, not pointer event count. Interpolate sparse
    // events so that quick strokes do not leave a dotted trail.
    const dx = x - last.point.x,
      dy = y - last.point.y;
    const length = Math.hypot(dx, dy);
    const steps = Math.ceil(length / 12);
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      warm(last.point.x + dx * t, last.point.y + dy * t, layer, (1.35 * length) / (steps * reach(layer)));
    }
  }
  return {
    map,
    heat,
    recession,
    handleStart,
    reset,
    touch,
    get freed() {
      return cleared >= windowSize * 0.75;
    },
    liquid(x: number, y: number, cell: Cell) {
      return pixels[at(x, y) + channel(cell)] >= melted;
    },
    keyboardPoint() {
      // Repeated Space / Enter moves the brush to a still-frozen patch.
      const best = center.clone();
      let minimum = Infinity;
      for (let dy = -radius; dy <= radius; dy += pixel) {
        for (let dx = -radius; dx <= radius; dx += pixel) {
          const d2 = (dx * dx + dy * dy) / (radius * radius);
          if (d2 > 1) continue;
          const x = center.x + dx,
            y = center.y + dy;
          const score = targets[at(x, y)] + d2 * 0.32;
          if (score >= minimum) continue;
          minimum = score;
          best.set(x, y, 0);
        }
      }
      return best;
    },
    advance(dt: number, reduced: boolean) {
      if (active && dt > 0) warm(active.point.x, active.point.y, channel(active.cell), dt * 1.08);
      if (!pending.size) return false;
      const alpha = reduced ? 1 : 1 - Math.exp(-dt * 5.2);
      let changed = false;
      for (const k of pending) {
        const delta = targets[k] - levels[k];
        if (reduced || delta < 0.001) {
          levels[k] = targets[k];
          pending.delete(k);
        } else levels[k] += delta * alpha;
        const value = Math.round(levels[k] * melted);
        if (pixels[k] === value) continue;
        if (pixels[k] < melted && value >= melted) cleared += windowMask[k];
        pixels[k] = value;
        changed = true;
      }
      if (changed) map.needsUpdate = true;
      return true;
    },
  };
}
