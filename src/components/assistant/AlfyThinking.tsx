"use client";

/**
 * «Alfy thinking» — анимация логотипа Альфа-Интеллекта, пока он думает (ds-alchemy,
 * experiments/alfy-thinking, вариант «Lottie-луп» по умолчанию: цикл 4 с, толщина 16).
 * Перенесено из исходника страницы: петля из Lottie обходит контур, хвост окрашен градиентом
 * #FF63F9 → #FF0103. Кадры считаются сами, рисуются отрезками с градиентом в обычный SVG.
 */
import { useEffect, useId, useRef } from "react";
import { reducedMotion } from "@/components/motion/reducedMotion";
import styles from "./AlfyThinking.module.css";

type P = { x: number; y: number };

/** Цикл, с; толщина линии, ед. viewBox 256 */
const DURATION = 4;
const STROKE = 16;

const points = (values: number[][]) => values.map(([x, y]) => ({ x, y })),
  shape0 = {
    v: points([
      [63.993, 9.444],
      [-39.61, -33.483],
      [-0.609, -52.483],
      [-35.487, 39.914],
      [37.39, -33.483],
      [-61.11, 8.017],
    ]),
    i: points([
      [-4.126, -41.175],
      [5.947, 34.495],
      [-13.501, -19],
      [-13.73, -30.788],
      [36.541, 38.925],
      [-9.328, -35.826],
    ]),
    o: points([
      [3.695, 36.877],
      [-5, -29],
      [28.117, 39.569],
      [16.56, 37.135],
      [-23, -24.5],
      [10.307, 39.586],
    ]),
  },
  shape1 = {
    v: points([
      [57.131, 37.948],
      [-22.87, -32.045],
      [21.631, -53.053],
      [-46.369, 46.948],
      [65.631, -15.553],
      [-61.869, -20.553],
    ]),
    i: points([
      [47, -45.5],
      [5.947, 34.495],
      [-13.501, -19],
      [41.656, 35.581],
      [-20.518, -49.289],
      [-5.168, 53.398],
    ]),
    o: points([
      [-33.768, 32.691],
      [-5, -29],
      [28.117, 39.569],
      [-48, -41],
      [18.942, 45.5],
      [4.5, -46.5],
    ]),
  },
  LOOP_SHAPE_KEYFRAMES = [
    {
      start: 0,
      end: 120,
      left: shape0,
      right: shape1,
      easing: [0.333, 0, 0.667, 1] as const,
    },
    {
      start: 120,
      end: 240,
      left: shape1,
      right: shape0,
      easing: [0.333, 0, 0.667, 1] as const,
    },
  ],
  LOOP_TIMELINE = { middleFrame: 120, outPoint: 240, offsetDegrees: 610 },
  TRIM_EASING = [0.333, 0, 0.667, 1] as const,
  ROTATION_EASING = [0.167, 0.167, 0.833, 0.833] as const,
  LOOP_LAYER = {
    position: { x: 128.29, y: 128.391 },
    anchor: { x: 67.5, y: 59 },
    groupPosition: { x: 66, y: 66.49 },
  },
  SAMPLES_PER_CURVE = 32,
  EPSILON = 1e-4,
  LOOP_START_RGB = [255, 99, 249],
  LOOP_END_RGB = [255, 1, 3];
function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}
function cubicBezierY(
  progress: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  const target = clamp(progress);
  let t = target;
  for (let index = 0; index < 8; index += 1) {
    const inverse2 = 1 - t,
      x =
        3 * inverse2 * inverse2 * t * x1 +
        3 * inverse2 * t * t * x2 +
        t * t * t,
      derivative =
        3 * inverse2 * inverse2 * x1 +
        6 * inverse2 * t * (x2 - x1) +
        3 * t * t * (1 - x2);
    if (Math.abs(derivative) < 1e-7) break;
    t = clamp(t - (x - target) / derivative);
  }
  const inverse = 1 - t;
  return 3 * inverse * inverse * t * y1 + 3 * inverse * t * t * y2 + t * t * t;
}
function interpolate(left: number, right: number, progress: number) {
  return left + (right - left) * progress;
}
function interpolateShape(frame: number) {
  const boundedFrame = Math.min(
      LOOP_TIMELINE.outPoint - EPSILON,
      Math.max(0, frame),
    ),
    interval =
      boundedFrame < LOOP_TIMELINE.middleFrame
        ? LOOP_SHAPE_KEYFRAMES[0]
        : LOOP_SHAPE_KEYFRAMES[1],
    localProgress =
      (boundedFrame - interval.start) / (interval.end - interval.start),
    easedProgress = cubicBezierY(localProgress, ...interval.easing);
  return {
    v: interval.left.v.map((point, index) => ({
      x: interpolate(point.x, interval.right.v[index].x, easedProgress),
      y: interpolate(point.y, interval.right.v[index].y, easedProgress),
    })),
    i: interval.left.i.map((point, index) => ({
      x: interpolate(point.x, interval.right.i[index].x, easedProgress),
      y: interpolate(point.y, interval.right.i[index].y, easedProgress),
    })),
    o: interval.left.o.map((point, index) => ({
      x: interpolate(point.x, interval.right.o[index].x, easedProgress),
      y: interpolate(point.y, interval.right.o[index].y, easedProgress),
    })),
  };
}
function transformPoint(point: P, rotation: number) {
  const groupPoint = {
      x: point.x + LOOP_LAYER.groupPosition.x,
      y: point.y + LOOP_LAYER.groupPosition.y,
    },
    relative = {
      x: groupPoint.x - LOOP_LAYER.anchor.x,
      y: groupPoint.y - LOOP_LAYER.anchor.y,
    },
    angle = (rotation * Math.PI) / 180;
  return {
    x:
      LOOP_LAYER.position.x +
      relative.x * Math.cos(angle) -
      relative.y * Math.sin(angle),
    y:
      LOOP_LAYER.position.y +
      relative.x * Math.sin(angle) +
      relative.y * Math.cos(angle),
  };
}
function cubicPoint(p0: P, p1: P, p2: P, p3: P, t: number) {
  const inverse = 1 - t;
  return {
    x:
      inverse ** 3 * p0.x +
      3 * inverse ** 2 * t * p1.x +
      3 * inverse * t ** 2 * p2.x +
      t ** 3 * p3.x,
    y:
      inverse ** 3 * p0.y +
      3 * inverse ** 2 * t * p1.y +
      3 * inverse * t ** 2 * p2.y +
      t ** 3 * p3.y,
  };
}
function distance(left: P, right: P) {
  return Math.hypot(right.x - left.x, right.y - left.y);
}
function sourcePath(frame: number, rotation: number) {
  const shape = interpolateShape(frame),
    points2: P[] = [];
  for (let segment = 0; segment < shape.v.length; segment += 1) {
    const next = (segment + 1) % shape.v.length,
      p0 = shape.v[segment],
      p1 = { x: p0.x + shape.o[segment].x, y: p0.y + shape.o[segment].y },
      p2 = {
        x: shape.v[next].x + shape.i[next].x,
        y: shape.v[next].y + shape.i[next].y,
      },
      p3 = shape.v[next];
    for (let sample = 0; sample < SAMPLES_PER_CURVE; sample += 1)
      points2.push(
        transformPoint(
          cubicPoint(p0, p1, p2, p3, sample / SAMPLES_PER_CURVE),
          rotation,
        ),
      );
  }
  return points2;
}
function createMeasuredPath(points2: P[]) {
  const lengths = [0];
  let total = 0;
  for (let index = 1; index <= points2.length; index += 1) {
    total += distance(points2[index - 1], points2[index % points2.length]);
    lengths.push(total);
  }
  return { points: points2, lengths, total };
}
function pointAt2(
  measured: { points: P[]; lengths: number[]; total: number },
  rawDistance: number,
) {
  const target =
    ((rawDistance % measured.total) + measured.total) % measured.total;
  let edge = 0;
  for (
    ;
    edge < measured.points.length - 1 && measured.lengths[edge + 1] < target;
  )
    edge += 1;
  const start = measured.points[edge],
    end = measured.points[(edge + 1) % measured.points.length],
    edgeStart = measured.lengths[edge],
    edgeLength = measured.lengths[edge + 1] - edgeStart,
    progress = edgeLength < EPSILON ? 0 : (target - edgeStart) / edgeLength;
  return {
    x: interpolate(start.x, end.x, progress),
    y: interpolate(start.y, end.y, progress),
  };
}
function colorAt(progress: number) {
  const value = clamp(progress);
  return `#${LOOP_START_RGB.map((channel, index) =>
    Math.round(interpolate(channel, LOOP_END_RGB[index], value)),
  )
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}
function pathData(start: P, end: P) {
  return `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} L ${end.x.toFixed(3)} ${end.y.toFixed(3)}`;
}
export function buildLoopFrame(phase: number) {
  const boundedPhase = ((phase % 1) + 1) % 1,
    frame = boundedPhase * LOOP_TIMELINE.outPoint,
    globalProgress = cubicBezierY(boundedPhase, ...ROTATION_EASING),
    start =
      frame < LOOP_TIMELINE.middleFrame
        ? 0
        : cubicBezierY(
            (frame - LOOP_TIMELINE.middleFrame) / LOOP_TIMELINE.middleFrame,
            ...TRIM_EASING,
          ) * 30,
    end =
      frame < LOOP_TIMELINE.middleFrame
        ? interpolate(
            20,
            50,
            cubicBezierY(frame / LOOP_TIMELINE.middleFrame, ...TRIM_EASING),
          )
        : 50,
    rotation = globalProgress * 360,
    measured = createMeasuredPath(sourcePath(frame, rotation)),
    startDistance =
      ((((start / 100 + (globalProgress * LOOP_TIMELINE.offsetDegrees) / 360) %
        1) +
        1) %
        1) *
      measured.total,
    visibleLength = Math.max(EPSILON, ((end - start) / 100) * measured.total),
    strokes: {
      d: string;
      start: string;
      end: string;
      capStart: boolean;
      capEnd: boolean;
    }[] = [];
  let cursor = 0;
  for (; cursor < visibleLength - EPSILON;) {
    const absolute = (startDistance + cursor) % measured.total,
      edgeEnd =
        measured.lengths.find((length) => length > absolute + EPSILON) ??
        measured.total,
      pieceLength = Math.min(
        visibleLength - cursor,
        Math.max(EPSILON, edgeEnd - absolute),
      ),
      from = pointAt2(measured, absolute),
      to = pointAt2(measured, absolute + pieceLength);
    strokes.push({
      d: pathData(from, to),
      start: colorAt(cursor / visibleLength),
      end: colorAt((cursor + pieceLength) / visibleLength),
      capStart: cursor < EPSILON,
      capEnd: cursor + pieceLength >= visibleLength - EPSILON,
    });
    cursor += pieceLength;
  }
  return { strokes };
}
const LOOP_MAX_STROKES = 6 * SAMPLES_PER_CURVE + 2;

/** Иконка 24×24 (визуально ×1.7, как в ds-alchemy) — петля логотипа «думает» */
export function AlfyThinking({ className }: { className?: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  useEffect(() => {
    const root = svg.current;
    if (!root) return;
    const paths = root.querySelectorAll("[data-loop-path]");
    const gradients = root.querySelectorAll("[data-loop-gradient]");
    const starts = root.querySelectorAll("[data-loop-start]");
    const ends = root.querySelectorAll("[data-loop-end]");
    const render = (phase: number) => {
      const strokes = buildLoopFrame(phase).strokes;
      paths.forEach((path, index) => {
        const stroke = strokes[index];
        if (!stroke) {
          path.setAttribute("d", "");
          path.setAttribute("display", "none");
          return;
        }
        path.removeAttribute("display");
        path.setAttribute("d", stroke.d);
        path.setAttribute(
          "stroke-linecap",
          stroke.capStart || stroke.capEnd ? "round" : "butt",
        );
        const [x1, y1, x2, y2] =
          stroke.d.match(/-?\d+(?:\.\d+)/g)?.map(Number) ?? [];
        if ([x1, y1, x2, y2].every(Number.isFinite)) {
          gradients[index]?.setAttribute("x1", String(x1));
          gradients[index]?.setAttribute("y1", String(y1));
          gradients[index]?.setAttribute("x2", String(x2));
          gradients[index]?.setAttribute("y2", String(y2));
        }
        starts[index]?.setAttribute("stop-color", stroke.start);
        ends[index]?.setAttribute("stop-color", stroke.end);
      });
    };
    if (reducedMotion()) {
      render(0.25);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      render(((now - start) / (DURATION * 1000)) % 1);
      raf = requestAnimationFrame(tick);
    };
    render(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <span
      className={className ? `${styles.slot} ${className}` : styles.slot}
      aria-hidden="true"
    >
      <svg
        ref={svg}
        className={styles.loop}
        width="24"
        height="24"
        viewBox="0 0 256 256"
        fill="none"
      >
        <defs>
          {Array.from({ length: LOOP_MAX_STROKES }, (_, index) => (
            <linearGradient
              key={index}
              id={`${id}-g${index}`}
              data-loop-gradient=""
              gradientUnits="userSpaceOnUse"
            >
              <stop data-loop-start="" offset="0" stopColor="#FF63F9" />
              <stop data-loop-end="" offset="1" stopColor="#FF0103" />
            </linearGradient>
          ))}
        </defs>
        {Array.from({ length: LOOP_MAX_STROKES }, (_, index) => (
          <path
            key={index}
            data-loop-path=""
            stroke={`url(#${id}-g${index})`}
            strokeWidth={STROKE}
            strokeLinejoin="round"
            fill="none"
          />
        ))}
      </svg>
    </span>
  );
}
