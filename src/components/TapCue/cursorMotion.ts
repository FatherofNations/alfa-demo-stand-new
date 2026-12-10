import { CURSOR } from "./cursorConfig";

/**
 * Путь курсора между двумя точками — дуга (квадратичная кривая Безье), а не прямая: при переезде
 * снизу вверх и наоборот курсор плавно огибает, выгибаясь к центру экрана. Скорость вдоль дуги —
 * та же кривая подлёта CURSOR.flightEase; WAAPI получает готовые кадры с линейной интерполяцией.
 */

/** Значение cubic-bezier(x1, y1, x2, y2) в момент t ∈ [0, 1] */
function cubicBezier([x1, y1, x2, y2]: readonly number[], t: number) {
  const axis = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  // ищем параметр s, при котором x(s) = t (бисекция — монотонна при x1, x2 ∈ [0, 1])
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (axis(x1, x2, mid) < t) lo = mid;
    else hi = mid;
  }
  return axis(y1, y2, (lo + hi) / 2);
}

/**
 * Кадры transform от сдвига (fx, fy) к (0, 0) по дуге.
 * toward — куда выгибать (обычно направление на центр страницы от середины пути), в тех же единицах.
 */
export function arcFrames(
  fx: number,
  fy: number,
  toward: { x: number; y: number },
  unit: "px" | "rem",
): Keyframe[] {
  const length = Math.hypot(fx, fy);
  // перпендикуляр к прямой, повёрнутый в сторону toward
  let nx = length ? -fy / length : 0;
  let ny = length ? fx / length : 0;
  const mx = fx / 2;
  const my = fy / 2;
  if (nx * (toward.x - mx) + ny * (toward.y - my) < 0) {
    nx = -nx;
    ny = -ny;
  }
  const bulge = Math.min(length * CURSOR.arc.bend, CURSOR.arc.max * (unit === "px" ? remPx() : 1));
  const cx = mx + nx * bulge;
  const cy = my + ny * bulge;
  const steps = CURSOR.arc.samples;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const s = cubicBezier(CURSOR.flightEase, i / steps);
    const u = 1 - s;
    // B(s) = u²·from + 2us·control + s²·0
    const x = u * u * fx + 2 * u * s * cx;
    const y = u * u * fy + 2 * u * s * cy;
    return { transform: `translate(${x}${unit}, ${y}${unit})` };
  });
}

const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
