import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { placeRecording, recordingHeight } from "./path";
import { snowField } from "./snowfall";

// The recording contains only the architecture. Move a lighter version
// of the same field on a transparent 2D canvas using the decoded frame's
// camera. Seeking backwards therefore never makes snow fall upwards.
export function filmSnow(canvas: HTMLCanvasElement, portrait: boolean) {
  const ctx = canvas.getContext?.("2d");
  if (!ctx) return;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 32;
  const brush = sprite.getContext("2d");
  if (!brush) return;
  const glow = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, "#fff");
  glow.addColorStop(0.42, "rgba(226,237,255,.62)");
  glow.addColorStop(1, "rgba(197,218,252,0)");
  brush.fillStyle = glow;
  brush.fillRect(0, 0, 32, 32);
  const flakes = snowField(11500);
  const view = new PerspectiveCamera(42, 1, 3, 12000);
  const eye = new Vector3();
  const smooth = MathUtils.smoothstep;
  let painted = false;
  return (t: number, seconds: number) => {
    placeRecording(view, t, portrait);
    if (view.position.z < 60) {
      if (painted) ctx.clearRect(0, 0, canvas.width, canvas.height);
      painted = false;
      return;
    }
    const ratio = Math.min(1.6, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * ratio),
      h = Math.round(canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    } else ctx.clearRect(0, 0, w, h);
    painted = true;
    const height = recordingHeight(w, h, portrait);
    const matrix = view.projectionMatrix.elements;
    const focal = height * 0.5 * matrix[5];
    const halfY = h * 0.5 + height * 0.5 * matrix[9];
    for (let i = 0; i < flakes.length; i += 6) {
      const size = flakes[i + 3] ** 2,
        phase = flakes[i + 4],
        weight = flakes[i + 5];
      const speed = 35 + weight * 54 + size * 12;
      const spin = phase + seconds * (0.86 + 0.25 * size);
      const z = flakes[i + 2] + 7 * Math.cos(spin * 0.92);
      if (z > view.position.z - 35) continue;
      const y = MathUtils.euclideanModulo(flakes[i + 1] - speed * seconds, 2780);
      const x =
        flakes[i] +
        8 * Math.sin(spin) +
        14 * Math.sin(phase + 0.54 * seconds) +
        13 * Math.sin(0.61 * seconds + z * 0.004 + phase * 0.14);
      if (z < 93 && y < 294 && Math.abs(x - 840) < 178) continue;
      eye.set(x, y, z).applyMatrix4(view.matrixWorldInverse);
      const d = -eye.z;
      if (d < 55) continue;
      const px = w * 0.5 + (focal * eye.x) / d,
        py = halfY - (focal * eye.y) / d;
      if (px < -12 || py < -12 || px > w + 12 || py > h + 12) continue;
      const blur = 1 - smooth(d, 80, 745);
      const r = Math.max(1.25, ((Math.max(0.44 + size * 2.71, 0.00135 * d) + 2.16 * blur) * focal) / d);
      const a = (0.42 + 0.59 * weight) * (0.71 + 0.29 * size) * (0.84 + 0.16 * Math.cos(spin * 2.7));
      ctx.globalAlpha = a * smooth(d, 55, 265) * (1 - 0.53 * blur) * (1 - smooth(y, 2320, 2760));
      const b = r + (focal * speed * 0.0117) / d;
      ctx.drawImage(sprite, px - r, py - b, 2 * r, 2 * b);
    }
  };
}
