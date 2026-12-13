import * as T from "three";
import { asset } from "@/lib/basePath";
import { buildCity, elevationCamera } from "./city";
import { createLens, hasAmbient } from "./lens";
import { flight, type Control, type Events } from "./flight";
import { placeCamera, type Stop } from "./path";
import { buildRoom } from "./rooms";
import { noiseMap, sources, type Textures } from "./studio";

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
        if (name.includes("-")) tex.wrapS = tex.wrapT = T.RepeatWrapping;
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
  const frame = { grain: { value: noiseMap() }, seconds: { value: 0 } };
  let renderer: T.WebGLRenderer | undefined;
  let lens: ReturnType<typeof createLens> | undefined;
  let released = false;
  const reflection = new T.WebGLRenderTarget(768, 532, {
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  });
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
    reflection.dispose();
    lens?.dispose();
    renderer?.dispose();
  }
  try {
    const gl = new T.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: false,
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
    const { block, street, snow, farSnow, elevation } = buildCity(maps, frame);
    scene.add(block);
    const small = buildRoom("small", maps, frame);
    scene.add(small);
    const large = buildRoom("large", maps, frame);
    scene.add(large);
    const view = createLens(gl, camera, scene, snow, farSnow, small, large, frame);
    lens = view;

    // Warm both interiors and the city before the first window crossing.
    // The timeout can still release the context during parallel compilation.
    signal.addEventListener("abort", dispose, { once: true });
    try {
      for (const texture of Object.values(maps)) gl.initTexture(texture);
      await Promise.all([gl.compileAsync(scene, camera), gl.compileAsync(view.screen, camera)]);
    } finally {
      signal.removeEventListener("abort", dispose);
    }
    if (signal.aborted) return;

    street.visible = false;
    gl.setRenderTarget(reflection);
    gl.render(scene, elevationCamera());
    gl.setRenderTarget(null);
    elevation.value = reflection.texture;
    return flight(canvas, initial, events, {
      ambient: (t) => hasAmbient(t, camera.aspect),
      draw(t, x, y, seconds, shutter) {
        frame.seconds.value = seconds;
        placeCamera(camera, t, x, y);
        // Both occupied rooms stay in the model right out to the street.
        // Cull the opposite floor only once it is outside the camera view.
        block.visible = camera.position.z >= -18;
        street.visible = camera.position.z > 0;
        small.visible = t < 0.8;
        large.visible = t > 0.2;
        view.render(t, shutter);
      },
      resize() {
        const w = Math.max(1, canvas.clientWidth),
          h = Math.max(1, canvas.clientHeight);
        camera.aspect = w / h;
        const density = Math.min(window.devicePixelRatio || 1, 2.25, Math.sqrt(3150000 / (w * h)));
        gl.setPixelRatio(density);
        gl.setSize(w, h, false);
        view.resize();
      },
      dispose,
    });
  } catch (error) {
    dispose();
    throw error;
  }
}
