import * as T from "three";
import type { deskView, rooms } from "./path";

// The full UV rectangle of the original portrait is projected along rays
// from the desk camera. Depth gives the hands and face parallax, without
// pushing a lower part of the photograph under the tabletop.
export function portraitGeometry(kind: keyof typeof rooms, view: typeof deskView) {
  const { table, eye } = view;
  const depth = view.z - view.chairZ;
  const small = kind === "small",
    pitch = (view.pitch * Math.PI) / 180,
    c = Math.cos(pitch),
    s = Math.sin(pitch);
  const relief = small ? 12 : 0;
  // The hands in small.webp rest 24px above the bottom of the source.
  const baseline = small ? 24 / 1254 : 0;
  const scale = 0.449;
  const angle = Math.atan((table + 0.36 - eye) / (depth - relief)) - pitch;
  const geo = new T.PlaneGeometry(1, 1, 80, 74);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i),
      v = pos.getY(i) + 0.5;
    const face = Math.exp(-((u / 0.122) ** 2 + ((v - 0.78) / 0.18) ** 2));
    const arm = small
      ? relief * (1 - T.MathUtils.smoothstep(v, 0.035, 0.288))
      : 7 * Math.exp(-(((v - 0.215) / 0.136) ** 2)) * T.MathUtils.smoothstep(v, 0, 0.126);
    const z = 4.2 * face + arm - 11 * u * u * T.MathUtils.smoothstep(v, 0.04, 0.3);
    const ty = Math.tan(angle) + scale * (v - baseline);
    const dz = c - s * ty,
      dy = s + ty * c;
    // Slide even the translucent fringe along its viewing ray. No row of
    // either photograph should intersect the top of the desk.
    const toDesk = dy < 0 ? (table + 0.18 - eye) / dy : Infinity;
    const distance = Math.min((depth - z) / dz, toDesk);
    pos.setXYZ(i, scale * u * distance, eye + dy * distance, depth - dz * distance);
  }
  geo.computeVertexNormals();
  return geo;
}
