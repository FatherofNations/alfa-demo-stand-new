type Point = { x: number; y: number };
type ProjectedPoint = Point & { z: number };
type Eye = 0 | 1;

// Original 200 × 200 contours from the ds-alchemy AI Assistant.
export const NEUTRAL_EYES = [
  "M32.5472 90.5542C44.9626 83.8429 51.1557 73.1669 54.8549 63.5514C55.6408 61.5086 59.2971 61.7743 59.9179 63.8732C64.668 79.9348 75.7639 85.2246 86.175 89.3846C87.9335 90.0872 87.841 92.6612 86.0821 93.3627C71.6074 99.1354 63.2104 109.36 58.5354 120.739C57.8007 122.527 55.0502 122.579 54.3 120.798C49.5426 109.498 43.1422 100.675 32.4842 94.5633C30.9825 93.7022 31.0243 91.3774 32.5472 90.5542Z",
  "M167.953 90.5542C155.537 83.8429 149.344 73.1669 145.645 63.5514C144.859 61.5086 141.203 61.7743 140.582 63.8732C135.832 79.9348 124.736 85.2246 114.325 89.3846C112.566 90.0872 112.659 92.6612 114.418 93.3627C128.893 99.1354 137.29 109.36 141.965 120.739C142.699 122.527 145.45 122.579 146.2 120.798C150.957 109.498 157.358 100.675 168.016 94.5633C169.517 93.7022 169.476 91.3774 167.953 90.5542Z",
] as const;

const CENTER = 100;
const RADIUS = 100;
const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const mix = (from: number, to: number, progress: number) => from + (to - from) * progress;
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const smooth = (t: number) => t * t * (3 - 2 * t);
export const radians = (degrees: number) => degrees * Math.PI / 180;

export function blinkAt(elapsed: number, duration: number) {
  if (elapsed <= 0 || elapsed >= duration) return 0;
  const progress = elapsed / duration;
  return smooth(progress < 0.32 ? progress / 0.32 : (1 - progress) / 0.68);
}

export function idleAt(seconds: number, directed: number) {
  const amplitude = radians(2.5) * mix(1, 0.35, directed);
  return {
    yaw: Math.sin(seconds * 0.83) * Math.sin(seconds * 0.31) * amplitude * 0.45,
    pitch: Math.sin(seconds * 1.37) * amplitude,
  };
}

function distanceToSegment(point: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared ? clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared) : 0;
  return Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy);
}

function flattenCubic(a: Point, b: Point, c: Point, d: Point, out: Point[]) {
  if (Math.hypot(d.x - a.x, d.y - a.y) <= 1
    && Math.max(distanceToSegment(b, a, d), distanceToSegment(c, a, d)) <= 0.025) {
    out.push(d);
    return;
  }
  const ab = midpoint(a, b);
  const bc = midpoint(b, c);
  const cd = midpoint(c, d);
  const abc = midpoint(ab, bc);
  const bcd = midpoint(bc, cd);
  const center = midpoint(abc, bcd);
  flattenCubic(a, ab, abc, center, out);
  flattenCubic(center, bcd, cd, d, out);
}

function readContour(path: string) {
  const [[x, y], ...segments] = path.slice(1, -1).split("C")
    .map((part) => part.trim().split(/\s+/).map(Number));
  const points = [{ x, y }];
  for (const [bx, by, cx, cy, dx, dy] of segments) {
    flattenCubic(points[points.length - 1], { x: bx, y: by }, { x: cx, y: cy }, { x: dx, y: dy }, points);
  }
  points.pop(); // The final cubic ends at the starting point.
  return points;
}

const contours = NEUTRAL_EYES.map(readContour);
const bounds = contours.map((points) => {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
  return {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2,
    halfWidth: (maxX - minX) / 2,
    halfHeight: (maxY - minY) / 2,
  };
});

function strokeOutline(line: Point[], radius: number) {
  const normals = line.slice(1).map((point, index) => {
    const dx = point.x - line[index].x;
    const dy = point.y - line[index].y;
    const length = Math.hypot(dx, dy);
    return { x: dy / length, y: -dx / length };
  });
  const offsets = line.map((_, index) => {
    const a = normals[Math.max(0, index - 1)];
    const b = normals[Math.min(normals.length - 1, index)];
    const factor = radius / (1 + a.x * b.x + a.y * b.y);
    return { x: (a.x + b.x) * factor, y: (a.y + b.y) * factor };
  });
  const outline = line.map((point, index) => ({
    x: point.x + offsets[index].x,
    y: point.y + offsets[index].y,
  }));

  function addCap(center: Point, normal: Point, steps: number) {
    const angle = Math.atan2(normal.y, normal.x);
    for (let step = 1; step <= steps; step++) {
      const phase = angle + Math.PI * step / 32;
      outline.push({ x: center.x + radius * Math.cos(phase), y: center.y + radius * Math.sin(phase) });
    }
  }

  addCap(line[line.length - 1], normals[normals.length - 1], 32);
  for (let index = line.length - 2; index >= 0; index--) {
    outline.push({ x: line[index].x - offsets[index].x, y: line[index].y - offsets[index].y });
  }
  addCap(line[0], { x: -normals[0].x, y: -normals[0].y }, 31);
  return outline;
}

function contourDistances(points: Point[]) {
  const distances = [0];
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    distances.push(distances[index] + Math.hypot(next.x - point.x, next.y - point.y));
  });
  return distances;
}

// Pair each eye vertex with the same perimeter fraction of the expression.
function matchContour(outline: Point[], source: Point[]) {
  const from = contourDistances(source);
  const to = contourDistances(outline);
  let edge = 0;
  return source.map((_, index) => {
    const distance = from[index] / from[source.length] * to[outline.length];
    while (edge < outline.length - 1 && to[edge + 1] < distance) edge++;
    const progress = (distance - to[edge]) / (to[edge + 1] - to[edge]);
    const a = outline[edge];
    const b = outline[(edge + 1) % outline.length];
    return { x: mix(a.x, b.x, progress), y: mix(a.y, b.y, progress) };
  });
}

function emotionContour(points: Point[], index: number, agree: boolean) {
  const eye = bounds[index];
  const radius = 8.93 / 2 / (agree ? 1 : 0.9);
  const halfLength = (agree ? eye.halfWidth * 1.05 : eye.halfHeight) - radius;
  const line = agree
    ? Array.from({ length: 65 }, (_, step) => {
      const u = step / 32 - 1;
      return { x: halfLength * u, y: -1.82 - 1.4 * (1 - u * u) };
    })
    : [
      { x: -eye.halfWidth * 0.65, y: -halfLength },
      { x: eye.halfWidth * 0.65, y: 0 },
      { x: -eye.halfWidth * 0.65, y: halfLength },
    ];
  const outline = strokeOutline(line, radius);
  const anchor = agree
    ? outline.reduce((leftmost, point, i) => point.x < outline[leftmost].x ? i : leftmost, 0)
    : outline.findIndex((point) => Math.abs(point.y) < 1e-5 && point.x < eye.halfWidth * 0.65);
  const ordered = [...outline.slice(anchor), ...outline.slice(0, anchor)].map((point) => ({
    x: eye.x + point.x * (index === 0 ? 1 : -1),
    y: eye.y + point.y,
  }));
  return matchContour(ordered, points);
}

const roundedAgree = contours.map((points, index) => emotionContour(points, index, true));
const roundedDisagree = contours.map((points, index) => emotionContour(points, index, false));

function blinkPoint(point: Point, blink: number, eyeIndex: Eye, index: number, rounding: number): Point {
  const eye = bounds[eyeIndex];
  const rounded = roundedAgree[eyeIndex][index];
  const u = clamp((point.x - eye.x) / eye.halfWidth, -1, 1);
  const sharpY = (point.y < eye.y ? -5 : 0.2) * (1 - u * u);
  const capY = mix(sharpY, rounded.y - eye.y, rounding);
  const morph = smooth(blink);
  const compressedY = (point.y - eye.y) * (1 - 0.6 * blink);
  const dx = point.x - eye.x;
  return {
    x: point.x + dx * 0.05 * blink + (rounded.x - eye.x - dx * 1.05) * rounding * morph,
    y: eye.y + mix(compressedY, capY, morph),
  };
}

function squeezePoint(point: Point, squeeze: number, eyeIndex: Eye, index: number, rounding: number): Point {
  const eye = bounds[eyeIndex];
  const rounded = roundedDisagree[eyeIndex][index];
  const v = clamp((point.y - eye.y) / eye.halfHeight, -1, 1);
  const direction = eyeIndex === 0 ? 1 : -1;
  const fold = (Math.hypot(v, 0.08) - 0.08) / (Math.hypot(1, 0.08) - 0.08);
  const sharpX = eye.x + direction * eye.halfWidth * (0.65 - 1.3 * fold) + 0.25 * (point.x - eye.x);
  const morph = smooth(squeeze);
  const scale = mix(1, 0.9, morph);
  return {
    x: eye.x + (mix(point.x, mix(sharpX, rounded.x, rounding), morph) - eye.x) * scale,
    y: eye.y + (mix(point.y, rounded.y, rounding * morph) - eye.y) * scale,
  };
}

function projectPoint(point: Point, cosYaw: number, sinYaw: number, cosPitch: number, sinPitch: number): ProjectedPoint {
  const x = point.x - CENTER;
  const y = point.y - CENTER;
  const z = Math.sqrt(Math.max(0, RADIUS ** 2 - x ** 2 - y ** 2));
  const turnedZ = -x * sinYaw + z * cosYaw;
  return {
    x: CENTER + x * cosYaw + z * sinYaw,
    y: CENTER + y * cosPitch + turnedZ * sinPitch,
    z: -y * sinPitch + turnedZ * cosPitch,
  };
}

function horizon(a: ProjectedPoint, b: ProjectedPoint): Point {
  const t = a.z / (a.z - b.z);
  const x = mix(a.x, b.x, t) - CENTER;
  const y = mix(a.y, b.y, t) - CENTER;
  const scale = RADIUS / Math.hypot(x, y);
  return { x: CENTER + x * scale, y: CENTER + y * scale };
}

const coordinates = ({ x, y }: Point) => `${x.toFixed(4)} ${y.toFixed(4)}`;

function horizonArc(from: Point, to: Point) {
  const cross = (from.x - CENTER) * (to.y - CENTER) - (from.y - CENTER) * (to.x - CENTER);
  return `A${RADIUS} ${RADIUS} 0 0 ${cross >= 0 ? 1 : 0} ${coordinates(to)}`;
}

export type EyePose = {
  yaw: number; // radians
  pitch: number; // radians
  blink: number;
  squeeze: number;
  rounding: number;
};

export function projectEye(eye: Eye, { yaw, pitch, blink, squeeze, rounding }: EyePose) {
  if (!yaw && !pitch && !blink && !squeeze) return NEUTRAL_EYES[eye];

  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);
  const amount = clamp(blink);
  const squint = clamp(squeeze);
  const softened = clamp(rounding);
  const points = contours[eye].map((point, index) => {
    const expression = squint ? squeezePoint(point, squint, eye, index, softened) : point;
    return projectPoint(
      amount ? blinkPoint(expression, amount, eye, index, softened) : expression,
      cosYaw, sinYaw, cosPitch, sinPitch,
    );
  });

  // Join edges visible on the front hemisphere along the sphere's silhouette.
  const start = points.findIndex((point) => point.z >= 0);
  if (start < 0) return "";
  let path = `M${coordinates(points[start])}`;
  let exit: Point | undefined;
  for (let offset = 0; offset < points.length; offset++) {
    const a = points[(start + offset) % points.length];
    const b = points[(start + offset + 1) % points.length];
    if (b.z >= 0) {
      if (exit) path += horizonArc(exit, horizon(a, b));
      path += `L${coordinates(b)}`;
      exit = undefined;
    } else if (a.z >= 0) {
      exit = horizon(a, b);
      path += `L${coordinates(exit)}`;
    }
  }
  return `${path}Z`;
}
