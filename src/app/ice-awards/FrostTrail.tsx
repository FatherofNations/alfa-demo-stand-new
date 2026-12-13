import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { asset } from "@/lib/basePath";
import { reducedMotion } from "@/components/motion/reducedMotion";
import styles from "./cup.module.css";

type Stamp = { x: number; y: number; time: number; size: number; angle: number };
export type Brush = { draw: (x: number, y: number, first?: boolean) => void; clear: () => void };
const lifetime = 4300;
const smooth = (t: number) => t * t * (3 - 2 * t);

function square(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c;
}

// A fixed sheet of crystals. Movement reveals the same veins of ice under
// neighbouring brush strokes instead of scaling a photo with each dab.
async function crystals() {
  const size = 1024;
  const tile = square(size);
  const ctx = tile.getContext("2d", { willReadFrequently: true })!;
  const images = await Promise.all(
    ["rime", "frost", "structure"].map(async (name) => {
      const img = new Image();
      img.src = asset("/ice-3d/" + name + ".webp");
      await img.decode();
      return img;
    }),
  );
  const [rime, frost, veins] = images.map((img) => {
    ctx.drawImage(img, 0, 0, size, size);
    return ctx.getImageData(0, 0, size, size);
  });
  const a = rime.data;
  for (let i = 0; i < a.length; i += 4) {
    const edge = a[i] / 255;
    const glint = frost.data[i] + veins.data[i] * 0.62;
    a[i] = 146 + edge * 78 + glint * 0.46;
    a[i + 1] = 193 + edge * 48 + glint * 0.32;
    a[i + 2] = 241 + edge * 20;
    a[i + 3] = 8 + edge * edge * 216 + edge * 20 + glint * 0.95;
  }
  ctx.putImageData(rime, 0, 0);
  // Mirror the tile at its edges so long strokes have no visible seams.
  const sheet = square(size * 2);
  const out = sheet.getContext("2d")!;
  out.translate(size, size);
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      out.save();
      out.scale(x, y);
      out.drawImage(tile, 0, 0);
      out.restore();
    }
  return sheet;
}
let sheet: Promise<HTMLCanvasElement> | undefined;

function plume() {
  const c = square(256);
  const ctx = c.getContext("2d")!;
  ctx.translate(128, 128);
  function cloud(r: number, strength: number) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(200,225,255,${strength})`);
    g.addColorStop(0.52, `rgba(155,205,252,${strength * 0.56})`);
    g.addColorStop(1, "rgba(142,195,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
  }
  cloud(104, 0.72);
  for (let i = 0; i < 13; i++) {
    ctx.rotate(2.4);
    ctx.save();
    ctx.translate(36 + Math.sin(i * 7) * 15, 0);
    ctx.rotate(Math.sin(i * 12) * 0.38);
    ctx.scale(1.3, 0.26 + 0.12 * Math.cos(i * 17));
    cloud(46 + Math.cos(i * 3) * 12, 0.72);
    ctx.restore();
  }
  return c;
}

function brush(canvas: HTMLCanvasElement): Brush {
  const ctx = canvas.getContext("2d")!;
  const mask = plume();
  const strokes: Stamp[] = [];
  let frame = 0,
    dpr = 1,
    radius = 100;
  let grain: CanvasPattern | null = null;
  let simple = false;
  sheet ??= crystals();
  void sheet
    .then((source) => {
      grain = ctx.createPattern(source, "repeat");
      grain?.setTransform(new DOMMatrix().scale(0.52));
    })
    .catch(() => {
      sheet = undefined;
    });

  function paint(now: number) {
    while (strokes.length && now - strokes[0].time > lifetime) strokes.shift();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    frame = 0;
    if (!strokes.length) return;
    ctx.globalCompositeOperation = "source-over";
    for (const s of strokes) {
      const elapsed = Math.max(0, now - s.time);
      const grow = simple ? 1 : 1 - (1 - Math.min(1, elapsed / 680)) ** 3;
      const r = s.size * (0.19 + 0.81 * grow);
      const fade = smooth(Math.max(0, (elapsed - 2400) / (lifetime - 2400)));
      const c = Math.cos(s.angle) * dpr,
        v = Math.sin(s.angle) * dpr;
      ctx.setTransform(c, v, -v, c, s.x * dpr, s.y * dpr);
      ctx.globalAlpha = (grain ? 0.94 : 0.31) * (1 - fade);
      ctx.drawImage(mask, -r, -r, r * 2, r * 2);
    }
    if (grain) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    }
    frame = requestAnimationFrame(paint);
  }
  function draw(x: number, y: number, first = false) {
    if (first || !strokes.length) {
      simple = reducedMotion();
      dpr = Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.sqrt(4200000 / (canvas.clientWidth * canvas.clientHeight)),
      );
      const width = Math.round(canvas.clientWidth * dpr),
        height = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      radius = Math.max(80, Math.min(146, Math.min(canvas.clientWidth, canvas.clientHeight) * 0.19));
    }
    const last = first ? undefined : strokes.at(-1);
    const dx = x - (last?.x ?? x),
      dy = y - (last?.y ?? y);
    const distance = Math.hypot(dx, dy);
    if (last && distance < radius * 0.1) return;
    const pieces = Math.max(1, Math.ceil(distance / (radius * 0.17)));
    const time = performance.now();
    for (let i = 1; i <= pieces; i++) {
      const angle = (time * 0.009 + i * 1.37) % (Math.PI * 2);
      const size = radius * (first ? 1 : 0.67 + 0.14 * Math.sin(angle * 7));
      strokes.push({ x: x - dx * (1 - i / pieces), y: y - dy * (1 - i / pieces), time, size, angle });
    }
    if (strokes.length > 420) strokes.splice(0, strokes.length - 420);
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function clear() {
    cancelAnimationFrame(frame);
    frame = strokes.length = 0;
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  return { draw, clear };
}

export function FrostTrail({ ref }: { ref: Ref<Brush> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const instance = useRef<Brush | null>(null);
  useImperativeHandle(
    ref,
    () => ({
      draw(x, y, first) {
        instance.current ??= brush(canvas.current!);
        instance.current.draw(x, y, first);
      },
      clear() {
        instance.current?.clear();
      },
    }),
    [],
  );
  useEffect(() => {
    const clear = () => instance.current?.clear();
    window.addEventListener("resize", clear);
    return () => {
      window.removeEventListener("resize", clear);
      clear();
    };
  }, []);
  return <canvas ref={canvas} className={styles.overlay} data-frost aria-hidden="true" />;
}
