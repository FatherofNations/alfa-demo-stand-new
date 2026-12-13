import type { PerspectiveCamera } from "three";

export const tripDuration = 6400;
export const stops = { small: 0, street: 0.5, large: 1 } as const;
export type Stop = keyof typeof stops;
export const rooms = {
  small: { x: 460, floor: 18, height: 276 },
  large: { x: 927, floor: 859, height: 246 },
};
export const outside = { x: 627, y: 627, z: 1840, span: 1684 };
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

// Spatial units coincide with pixels on the supplied 1254-square elevation.
// Z = 0 is the glass. Negative Z is inside, the pavement extends towards +Z.
const depth = track([
  [0, -301],
  [0.075, -263],
  [0.14, -149],
  [0.195, 0],
  [0.25, 250],
  [0.31, 679],
  [0.38, 1310],
  [0.45, 1751],
  [0.5, outside.z],
]);
const horizontal = track([
  [0, 460],
  [0.1, 466],
  [0.195, 459],
  [0.29, 351],
  [0.36, 294],
  [0.5, 627],
  [0.64, 1005],
  [0.71, 1028],
  [0.805, 927],
  [0.9, 921],
  [1, 927],
]);
const vertical = track([
  [0, 124],
  [0.1, 130],
  [0.195, 140],
  [0.27, 173],
  [0.365, 344],
  [0.5, 627],
  [0.635, 855],
  [0.73, 963],
  [0.805, 981],
  [0.91, 969],
  [1, 965],
]);
const yaw = track([
  [0, 0],
  [0.1, -1.3],
  [0.2, 0],
  [0.305, 8.5],
  [0.36, 10],
  [0.5, 0],
  [0.625, -11],
  [0.694, -8],
  [0.805, 0],
  [0.9, 1.3],
  [1, 0],
]);
const pitch = track([
  [0, -4.4],
  [0.1, -3.3],
  [0.195, -1.2],
  [0.285, 4.2],
  [0.367, 6.4],
  [0.5, 0],
  [0.64, -5.6],
  [0.737, -2.5],
  [0.805, -1.4],
  [0.91, -3.35],
  [1, -4.4],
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
  // Leave the desk below the subject for the stacked controls on tablets.
  const stacked = 1 + 0.42 * (1 - smooth(1.03, 1.38, a));
  const room = Math.tan(19.8 * rad) * Math.max(stacked, Math.min(1.7, 0.78 / a));
  const street = (outside.span / (2 * outside.z)) * Math.max(1, 0.89 / a);
  camera.fov = (2 * Math.atan(room * (1 - wide) + street * wide)) / rad;
  camera.updateProjectionMatrix();
  const x = horizontal(t),
    y = vertical(t),
    z = depth(half);
  const drift = 1 + wide * 7;
  camera.position.set(x + dx * drift, y + dy * drift, z);
  camera.rotation.set(
    pitch(t) * rad - Math.atan((dy * drift) / (144 + wide * 1696)),
    -yaw(t) * rad + Math.atan((dx * drift) / (144 + wide * 1696)),
    bank(t) * rad,
    "YXZ",
  );
  camera.updateMatrixWorld();
}

// Front elevation at the street stop. Only the two glazed floors are
// destinations. Stonework, pavement and the middle storey stay inert.
export function officeAt(px: number, py: number, width: number, height: number, recorded = false) {
  const aspect = width / height;
  const fitted = Math.min(height, width / 0.89);
  const cover = aspect <= 0.89 ? Math.max(width, height * 0.5) / 0.89 : Math.max(height, (width * 9) / 16);
  const scale = (recorded ? cover : fitted) / outside.span;
  const x = (px - width * 0.5) / scale + outside.x;
  const y = (py - height * 0.5) / scale + outside.y;
  if (x >= 47 && x <= 1236 && y >= 143 && y <= 399) return "large";
  if (x >= 4 && x <= 1250 && y >= 957 && y <= 1241) return "small";
  return null;
}
