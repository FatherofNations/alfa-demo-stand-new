import { CanvasTexture } from "three";

type Point = { x: number; y: number };
type Context = CanvasRenderingContext2D;

// Replaying a hit must preserve each of its branches, including on resize.
function randomSource(seed: number) {
  let n = seed;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

function light(ctx: Context, { x, y }: Point, radius: number, strength: number) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(255,255,255,${strength})`);
  gradient.addColorStop(0.28, `rgba(255,190,195,${strength * 0.55})`);
  gradient.addColorStop(1, "transparent");
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function crack(ctx: Context, origin: Point, index: number) {
  const random = randomSource(1541 + index * 7919);

  function branch(start: Point, angle: number, length: number, width: number, split: boolean) {
    let { x, y } = start;
    const steps = Math.ceil(length / 14);
    for (let i = 0; i < steps; i++) {
      const direction = angle + (random() - 0.5) * 1.15;
      const distance = 7 + random() * 14;
      const dx = Math.cos(direction) * distance;
      const dy = Math.sin(direction) * distance;
      const w = width * (1 - i / steps) ** 0.6 * (0.5 + random());
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.strokeStyle = "rgba(10,24,44,.48)";
      ctx.lineWidth = w * 2.2;
      ctx.stroke();
      ctx.lineWidth = w;
      ctx.strokeStyle = `rgba(227,247,255,${0.42 + random() * 0.58})`;
      ctx.stroke();
      // Wedge of reflected light on one lip of the fracture.
      ctx.lineTo(x - dy * w * 0.17, y + dx * w * 0.17);
      ctx.fillStyle = `rgba(208,236,255,${random() * 0.47})`;
      ctx.fill();
      x += dx;
      y += dy;
      if (split && random() < 0.24) {
        branch({ x, y }, direction + (random() > 0.5 ? 1 : -1) * 0.85, 25 + random() * 82, w * 0.54, false);
      }
    }
  }

  light(ctx, origin, 65, 0.56);
  for (let ray = 0; ray < 11; ray++) {
    const angle = ((ray + random() * 0.8) * Math.PI * 2) / 11;
    branch(origin, angle, (100 + 65 * index) * (0.5 + random()), 2.2 + random() * 2.6, true);
  }
  for (let i = 0; i < 80; i++) {
    const r = random() ** 2 * 62;
    ctx.fillStyle = `rgba(235,249,255,${random()})`;
    ctx.fillRect(origin.x + r * Math.cos(i), origin.y + r * Math.sin(i), random() * 5, random() * 3);
  }
}

export function crackMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(512, 512);
  ctx.scale(1.3, 1.3);
  crack(ctx, { x: 0, y: 0 }, 3);
  return new CanvasTexture(canvas);
}
