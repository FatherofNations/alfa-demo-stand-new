import { cubicBezier } from "motion";

// Кольцо из первого TapCue (edfcf84, Ellipse 28250). Раньше оно заменяло стрелку.
const appear = cubicBezier(0.22, 1, 0.36, 1);
const press = cubicBezier(0.4, 0, 0.6, 1);
const release = cubicBezier(0.34, 1.56, 0.64, 1);
const converge = cubicBezier(0.32, 0.04, 0.22, 1);
const phase = (t: number, start: number, end: number) => Math.min(1, Math.max(0, (t - start) / (end - start)));

/** Точка отсчёта — касание остриём. Все три кольца идут по часам курсора. */
export function drawClickRings(ctx: CanvasRenderingContext2D, radius: number, t: number) {
  // При штатном радиусе 150 размеры и направление градиента совпадают с SVG 79×79.
  const unit = Math.min(radius / 150, 1.25);
  const enter = appear(phase(t, 0, 0.25));
  const down = press(phase(t, 0.25, 0.395));
  const up = release(phase(t, 0.47, 0.94));
  const scale = 1.45 - 0.45 * enter - 0.22 * down + 0.22 * up;
  const center = 33 * unit * scale;

  function ring(r: number, width: number, alpha: number) {
    if (alpha <= 0) return;
    const edge = r + width / 2;
    const gradient = ctx.createLinearGradient(-edge * 39 / 79, -edge, edge * 37 / 79, edge);
    gradient.addColorStop(0, "#ff2d5b");
    gradient.addColorStop(0.548, "#ff26f1");
    gradient.addColorStop(1, "#ff203a");
    ctx.strokeStyle = gradient;
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Внешние волны догоняют основную с небольшой задержкой и растворяются в ней.
  for (let i = 1; i >= 0; i--) {
    const u = phase(t, i * 0.06, 0.53 + i * 0.18);
    const start = radius * (i ? 0.98 : 0.64);
    const r = start + (33 * unit * 0.78 - start) * converge(u);
    const fade = press(phase(u, 0, 0.2)) * (1 - press(phase(u, 0.38, 0.91)));
    ring(r, unit * (i ? 2 : 3.5), fade * (i ? 0.32 : 0.54));
  }
  ring(center, 13 * unit * scale, 0.82 * enter * (1 - press(phase(t, 0.48, 1))));
}
