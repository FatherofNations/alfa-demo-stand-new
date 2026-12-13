import * as T from "three";
import { asset } from "@/lib/basePath";
import { buildCity } from "./city";
import { flight, type Control, type Events } from "./flight";
import { placeCamera, type Stop } from "./path";
import { buildRoom } from "./rooms";
import { noiseMap, type Textures } from "./studio";

const sources = ["street", "facade", "lobby", "boardroom", "small", "large"] as const;

async function loadImages(signal: AbortSignal) {
  const loader = new T.TextureLoader();
  const images = {} as Textures;
  let failed = false;
  try {
    await Promise.all(
      sources.map(async (name) => {
        const url = asset("/offices/" + name + (name === "facade" ? ".jpg" : ".webp"));
        const tex = await loader.loadAsync(url);
        if (signal.aborted || failed) {
          tex.dispose();
          return;
        }
        tex.anisotropy = 4;
        images[name] = tex;
      }),
    );
  } catch (e) {
    failed = true;
    throw e;
  } finally {
    if (signal.aborted || failed) Object.values(images).forEach((t) => t.dispose());
  }
  return images;
}

export async function createScene(
  canvas: HTMLCanvasElement,
  initial: Stop,
  events: Events,
  signal: AbortSignal,
): Promise<Control | undefined> {
  if (signal.aborted) return;
  const maps = await loadImages(signal);
  if (signal.aborted) return;
  const camera = new T.PerspectiveCamera(42, 1, 3, 12000);
  const scene = new T.Scene();
  scene.background = new T.Color(0x0d1523);
  const frame = { grain: { value: noiseMap() } };
  let renderer: T.WebGLRenderer | undefined;
  let released = false;
  function dispose() {
    if (released) return;
    released = true;
    canvas.removeEventListener("webglcontextlost", events.onError);
    const mats = new Set<T.Material>();
    scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m: T.Material) => mats.add(m));
        else mats.add(o.material);
      }
    });
    mats.forEach((m) => m.dispose());
    frame.grain.value.dispose();
    Object.values(maps).forEach((t) => t.dispose());
    renderer?.dispose();
  }
  try {
    const gl = new T.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer = gl;
    gl.debug.onShaderError = (ctx, program, v, f) => {
      console.error(
        "Office material",
        ctx.getProgramInfoLog(program),
        ctx.getShaderInfoLog(v),
        ctx.getShaderInfoLog(f),
      );
      queueMicrotask(events.onError);
    };
    canvas.addEventListener("webglcontextlost", events.onError);
    const { block, street } = buildCity(maps, frame);
    scene.add(block);
    const small = buildRoom("small", maps, frame);
    scene.add(small);
    const large = buildRoom("large", maps, frame);
    scene.add(large);

    // Warm both interiors and the city before the first window crossing.
    // The timeout can still release the context during parallel compilation.
    signal.addEventListener("abort", dispose, { once: true });
    try {
      for (const texture of Object.values(maps)) gl.initTexture(texture);
      await gl.compileAsync(scene, camera);
    } finally {
      signal.removeEventListener("abort", dispose);
    }
    if (signal.aborted) return;

    return flight(canvas, initial, events, {
      draw(t, x, y) {
        placeCamera(camera, t, x, y);
        // The distant glazing fully covers the rooms. Inside, the front
        // elevation is behind the lens and can be dropped entirely.
        const near = camera.position.z < 1000;
        block.visible = camera.position.z >= -18;
        street.visible = camera.position.z > 0;
        small.visible = near && t < 0.69;
        large.visible = near && t > 0.31;
        gl.render(scene, camera);
      },
      resize() {
        const w = Math.max(1, canvas.clientWidth),
          h = Math.max(1, canvas.clientHeight);
        camera.aspect = w / h;
        const density = Math.min(window.devicePixelRatio || 1, 2.25, Math.sqrt(3150000 / (w * h)));
        gl.setPixelRatio(density);
        gl.setSize(w, h, false);
      },
      dispose,
    });
  } catch (error) {
    dispose();
    throw error;
  }
}
