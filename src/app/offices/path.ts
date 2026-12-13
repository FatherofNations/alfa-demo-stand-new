import type { PerspectiveCamera } from "three";

export const tripDuration = 6400;
export const stops = { small: 0, street: 0.5, large: 1 } as const;
export type Stop = keyof typeof stops;
// All measurements, including the interactive panes, are in facade space.
// A single ground-level door occupies the two central bays.
export const building = {
  width: 1680,
  height: 1164,
  border: 60,
  bay: 156,
  opening: 290,
  levels: [18, 352, 686],
} as const;
export const bay = (i: number) => building.border + building.bay * i;
export const rooms = {
  small: { x: bay(2.5), floor: building.levels[0], height: building.opening },
  large: { x: bay(7.5), floor: building.levels[2], height: building.opening },
};
// The two desks use one calibrated camera so the photos can retain the
// framing of the source images, including the hands on the work surface.
export const deskView = { eye: 106, z: -301, pitch: -6.8, table: 59, chairZ: -445 } as const;

// The keyboard extends towards local -Z from the hinge. Aim that axis
// at the seated person and rotate the contact patch with the chassis.
const laptopOffset = 47;
export function laptopPlacement(kind: keyof typeof rooms) {
  const seat = rooms[kind].x;
  const x = seat + (kind === "large" ? laptopOffset : -laptopOffset);
  const z = deskView.chairZ + 39.5;
  const yaw = Math.atan2(x - seat, z - deskView.chairZ);
  const baseZ = -7;
  return {
    x,
    z,
    yaw,
    baseZ,
    contactX: x + baseZ * Math.sin(yaw),
    contactZ: z + baseZ * Math.cos(yaw),
  };
}

// Shared projection of the two room photographs. The snow seen beyond
// the top-floor windows uses the same optical centre as the back wall.
export const backdrop = {
  rear: -786,
  field: 0.858,
  small: [0.544, 0.558],
  large: [0.452, 0.531],
} as const;
export const outside = { x: building.width / 2, y: 593, z: 2050, span: 1608, rise: 186 };
export const minSpan = 1870;
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
const rad = Math.PI / 180;
const smooth = (a: number, b: number, t: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};

// Shape-preserving Hermite interpolation. The camera has a continuous velocity
// through the glazing and does not overshoot when it changes direction.
function track(keys: [number, number][]) {
  const slopes = keys.slice(1).map(([time, value], i) => (value - keys[i][1]) / (time - keys[i][0]));
  const speed = keys.map((_, i) => {
    const a = slopes[i - 1],
      b = slopes[i];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  return (t: number) => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [start, a] = keys[i],
      [end, b] = keys[i + 1];
    const dt = end - start,
      u = clamp((t - start) / dt);
    return a + (b - a) * u * u * (3 - 2 * u) + dt * u * (1 - u) * ((1 - u) * speed[i] - u * speed[i + 1]);
  };
}

// Z = 0 is the plane of the glazing. Keep the optical axis inside a clear
// pane until the camera is fully outside, then reveal the full building.
const depth = track([
  [0, deskView.z],
  [0.075, -267],
  [0.14, -154],
  [0.195, 0],
  [0.25, 260],
  [0.31, 710],
  [0.38, 1470],
  [0.45, 1960],
  [0.5, outside.z],
]);
const start = rooms.small.x,
  end = rooms.large.x;
const horizontal = track([
  [0, start],
  [0.1, start + 4],
  [0.195, start],
  [0.29, start - 72],
  [0.355, start - 96],
  [0.5, outside.x],
  [0.645, end + 96],
  [0.71, end + 72],
  [0.805, end],
  [0.9, end - 4],
  [1, end],
]);
const bottom = rooms.small.floor,
  top = rooms.large.floor;
const vertical = track([
  [0, bottom + deskView.eye],
  [0.1, bottom + 111],
  [0.195, bottom + 129],
  [0.27, bottom + 160],
  [0.365, 341],
  [0.5, outside.y],
  [0.635, 771],
  [0.73, top + 132],
  [0.805, top + 125],
  [0.9, top + 111],
  [1, top + deskView.eye],
]);
// Gain height before reaching the upper desk so its front edge never
// obscures the portrait. A shifted lens keeps the facade upright and centred.
const rise = track([
  [0.27, 0],
  [0.352, 98],
  [0.434, 264],
  [0.48, 217],
  [0.5, outside.rise],
  [0.567, 85],
  [0.635, 20],
  [0.73, 0],
]);
const yaw = track([
  [0, 0],
  [0.095, -1],
  [0.195, 0],
  [0.31, 7.6],
  [0.368, 10.1],
  [0.5, 0],
  [0.632, -10.1],
  [0.69, -7.6],
  [0.805, 0],
  [0.905, 1],
  [1, 0],
]);
const pitch = track([
  [0, deskView.pitch],
  [0.1, -4.65],
  [0.195, -1.7],
  [0.285, 4.0],
  [0.367, 6.1],
  [0.5, 0],
  [0.64, -5.1],
  [0.737, -2.0],
  [0.805, -1.7],
  [0.9, -4.65],
  [1, deskView.pitch],
]);
const bank = track([
  [0, 0],
  [0.18, 0.24],
  [0.31, 1.15],
  [0.5, 0],
  [0.69, -1.15],
  [0.82, -0.24],
  [1, 0],
]);

export function placeCamera(camera: PerspectiveCamera, t: number, dx = 0, dy = 0) {
  const half = Math.min(t, 1 - t),
    wide = smooth(0.08, 0.47, half);
  const a = camera.aspect;
  // Leave the near corners of the open laptops above the footer. Portrait
  // displays need additional space for the stacked caption and navigation.
  const stacked = 1 - smooth(1.05, 1.45, a);
  const room = Math.max(0.452 + 0.051 * stacked, 0.35 / a);
  const street = Math.max(outside.span, minSpan / a) / (2 * outside.z);
  const tangent = room * (1 - wide) + street * wide;
  camera.fov = (2 * Math.atan(tangent)) / rad;
  // On a phone, look over the laptop towards the sitter. Return to the
  // centre of the pane before passing through the glass in either direction.
  const narrow = (1 - smooth(0.65, 1.32, a)) * (1 - smooth(0, 0.17, half));
  const side = t < 0.5 ? -narrow : narrow;
  const pullback = 22 * narrow;
  const x = horizontal(t) + laptopOffset * side,
    y = vertical(t),
    z = depth(half) + pullback;
  const turn = Math.atan2(33 * side, z - deskView.chairZ);
  const lift = rise(t);
  if (lift > 0) camera.setViewOffset(a, 1, 0, lift / (2 * z * tangent), a, 1);
  else camera.clearViewOffset();
  const drift = 1 + wide * 7;
  const distance = deskView.z + pullback - deskView.chairZ;
  const focus = distance + wide * (outside.z - distance);
  camera.position.set(x + dx * drift, y + lift + dy * drift, z);
  camera.rotation.set(
    pitch(t) * rad - 0.069 * (1 - smooth(0, 0.19, half)) - Math.atan((dy * drift) / focus),
    -yaw(t) * rad + turn + Math.atan((dx * drift) / focus),
    bank(t) * rad,
    "YXZ",
  );
  camera.updateMatrixWorld();
}

// The two fallback recordings include extra scenery beyond the live view.
// The centre of projection stays fixed. The 8:5 master covers square and
// wide windows, the 2:5 master extends above and below a phone screen.
export const phoneMedia = "(max-aspect-ratio: 4/5)";
export function placeRecording(camera: PerspectiveCamera, t: number, phone: boolean) {
  camera.aspect = phone ? 0.6 : 16 / 9;
  placeCamera(camera, t);
  camera.aspect = phone ? 2 / 5 : 8 / 5;
  const m = camera.projectionMatrix.elements;
  m[0] /= phone ? 1 : 1.35;
  m[5] /= 1.5;
  m[9] /= 1.5;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

// Visible sensor height, in CSS pixels, including the overscan hidden by
// the viewport. Keep the flakes aligned with the film at all aspect ratios.
export function recordingHeight(width: number, height: number, phone: boolean) {
  return phone ? width * 2.5 : 1.5 * Math.min(height, width * (outside.span / minSpan));
}

// The recorded views use the same fitting limits as the street camera.
export function officeAt(px: number, py: number, width: number, height: number) {
  const scale = Math.min(height / outside.span, width / minSpan);
  const x = (px - width * 0.5) / scale + outside.x;
  const y = (height * 0.5 - py) / scale + outside.y;
  if (x < bay(0) || x > bay(10)) return null;
  if (y >= rooms.large.floor && y <= rooms.large.floor + building.opening) return "large";
  if (y >= rooms.small.floor && y <= rooms.small.floor + building.opening && (x < bay(4) || x > bay(6)))
    return "small";
  return null;
}
