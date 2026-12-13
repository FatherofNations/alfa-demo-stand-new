import { clamp, stops, tripDuration, type Stop } from "./path";

export type Phase = "idle" | "moving" | "paused";
export type Control = {
  go(target: Stop): void;
  pause(): void;
  seek(position: number): void;
  progress(): number;
  aim(x: number, y: number): void;
  destroy(): void;
};

export type Events = {
  onState(phase: Phase, target: Stop): void;
  onPosition(position: number): void;
  onError(): void;
};

type View = {
  draw(position: number, x: number, y: number, seconds: number, shutter: number): void;
  ambient?(position: number): boolean;
  dispose(): void;
  resize?(): void;
};

// The same transport drives the WebGL camera and, if the GPU is unavailable,
// a pre-render of that very path. Only an animated view needs an idle RAF.
export function flight(surface: HTMLElement, initial: Stop, events: Events, view: View): Control {
  let pos: number = stops[initial];
  let destination = initial;
  let phase: Phase = "idle";
  let disposed = false;
  let last = 0,
    id = 0,
    start: number | null = null,
    from = pos,
    duration = 0;
  let dx = 0,
    dy = 0,
    x = 0,
    y = 0;
  let elapsed = 0,
    lastPaint = -Infinity;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function status(next: Phase) {
    phase = next;
    events.onState(next, destination);
  }

  function invalidate() {
    if (!disposed && !id) id = requestAnimationFrame(tick);
  }

  let stationary = false;
  function draw(frameMs = 0) {
    // Limit the virtual shutter to 1/120 s. Seeking, pausing and coming
    // back from a background tab always give a completely sharp view.
    const shutter =
      phase === "moving" && frameMs > 0 && frameMs < 100 ? Math.min(1, 1000 / (120 * frameMs)) : 0;
    view.draw(pos, x, y, elapsed, shutter);
    events.onPosition(pos);
  }

  function tick(now: number) {
    id = 0;
    if (disposed) return;
    const frameMs = now - last;
    const dt = Math.min(0.09, Math.max(0, frameMs) * 0.001);
    last = now;
    if (phase === "moving") {
      start ??= now;
      const u = motion.matches ? 1 : clamp((now - start) / duration);
      // The path already eases at each end. Only ease into a retarget
      // or a street stop. Keep the two window crossings uninterrupted.
      let mix = u;
      const inRamp = from !== 0 && from !== 1 ? 0.12 : 0;
      const outRamp = destination === "street" ? 0.14 : 0;
      const norm = 1 - (inRamp + outRamp) * 0.5;
      if (u < inRamp) mix = (u * u) / (2 * inRamp * norm);
      else if (1 - u < outRamp) mix = 1 - (1 - u) ** 2 / (2 * outRamp * norm);
      else mix = (u - inRamp * 0.5) / norm;
      pos = from + (stops[destination] - from) * mix;
      if (u === 1) {
        pos = stops[destination];
        status("idle");
      }
    }

    const amount = 1 - Math.exp(-dt * 7);
    x += (dx - x) * amount;
    y += (dy - y) * amount;
    const settling = (x - dx) ** 2 + (y - dy) ** 2 > 0.00002;
    if (!settling) {
      x = dx;
      y = dy;
    }
    const ambient = !motion.matches && phase === "idle" && view.ambient?.(pos);
    if (!motion.matches && phase !== "paused") elapsed += dt;
    const reuse = !!ambient && !settling;
    if (reuse && stationary && now - lastPaint < 1000 / 30 - 1) {
      invalidate();
      return;
    }
    stationary = reuse;
    lastPaint = now;
    try {
      draw(frameMs);
    } catch (error) {
      console.error(error);
      events.onError();
      return;
    }
    if (phase === "moving" || settling || ambient) invalidate();
  }

  function go(target: Stop) {
    if (disposed || (phase === "moving" && destination === target && !motion.matches)) return;
    stationary = false;
    destination = target;
    from = pos;
    start = null;
    duration = Math.max(310, Math.abs(stops[target] - pos) * tripDuration);
    dx = dy = 0;
    if (motion.matches || Math.abs(pos - stops[target]) < 0.0002) {
      pos = stops[target];
      status("idle");
    } else status("moving");
    invalidate();
  }

  function pause() {
    if (disposed) return;
    if (phase === "paused") go(destination);
    else if (phase === "moving") status("paused");
  }

  function seek(t: number) {
    if (disposed || !Number.isFinite(t) || motion.matches) return;
    if (phase === "idle") destination = t >= pos ? "large" : "small";
    if (phase !== "paused") status("paused");
    pos = clamp(t);
    dx = dy = 0;
    invalidate();
  }

  function aim(horizontal: number, vertical: number) {
    if (phase !== "idle" || motion.matches || !view.resize || disposed) return;
    dx = horizontal * 3.1;
    dy = vertical * 1.6;
    invalidate();
  }

  function skip() {
    if (!motion.matches) {
      invalidate();
      return;
    }
    dx = dy = x = y = 0;
    if (phase !== "idle") go(destination);
    invalidate();
  }

  const observer = new ResizeObserver(() => {
    if (!disposed) {
      stationary = false;
      view.resize?.();
      invalidate();
    }
  });

  function destroy() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(id);
    observer.disconnect();
    motion.removeEventListener("change", skip);
    view.dispose();
  }

  view.resize?.();
  draw();
  if (!motion.matches && view.ambient?.(pos)) invalidate();
  observer.observe(surface);
  motion.addEventListener("change", skip);
  return { go, pause, seek, aim, destroy, progress: () => pos };
}

// While a frame is being decoded, retain just the most recent request.
// Continually changing currentTime before seeked can starve video on iOS.
export function playFilm(
  video: HTMLVideoElement,
  initial: Stop,
  events: Events,
  weather?: (t: number, seconds: number) => void,
) {
  let seconds = 0;
  let requested = (stops[initial] * tripDuration) / 1000;
  function show() {
    if (video.seeking) return;
    weather?.(clamp((video.currentTime * 1000) / tripDuration), seconds);
    if (Math.abs(requested - video.currentTime) > 0.012) video.currentTime = requested;
  }
  video.addEventListener("seeked", show);
  return flight(video, initial, events, {
    ambient: weather ? (t) => t === stops.street : undefined,
    draw(t, _x, _y, elapsed) {
      seconds = elapsed;
      requested = (t * tripDuration) / 1000;
      show();
    },
    dispose() {
      video.removeEventListener("seeked", show);
    },
  });
}
