import * as T from "three";

// Reflection above a horizontal surface. Reflect world Y, then reverse
// local Y to retain a right-handed camera and front-facing normals.
// The near clip plane is the mirror, so the underside cannot be visible.
export function reflectCamera(view: T.PerspectiveCamera, y: number, mirror: T.PerspectiveCamera) {
  mirror.matrix.copy(view.matrixWorld);
  const a = mirror.matrix.elements;
  for (const i of [1, 5, 9, 13]) a[i] *= -1;
  a[13] += 2 * y;
  for (let i = 4; i < 8; i++) a[i] *= -1;
  mirror.matrixAutoUpdate = false;
  mirror.matrix.decompose(mirror.position, mirror.quaternion, mirror.scale);
  mirror.updateMatrixWorld(true);
  mirror.projectionMatrix.copy(view.projectionMatrix);
  const m = mirror.projectionMatrix.elements;
  m[9] *= -1;
  // Oblique near-plane clipping, as in the Three.js Reflector example.
  const plane = new T.Vector4(0, 1, 0, -y).applyMatrix4(mirror.matrixWorld.clone().transpose());
  const corner = new T.Vector4(
    (Math.sign(plane.x) + m[8]) / m[0],
    (Math.sign(plane.y) + m[9]) / m[5],
    -1,
    (1 + m[10]) / m[14],
  );
  plane.multiplyScalar(2 / plane.dot(corner));
  m[2] = plane.x;
  m[6] = plane.y;
  m[10] = plane.z + 1;
  m[14] = plane.w;
  mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
  return mirror;
}

export function strengths(z: number) {
  const { smoothstep } = T.MathUtils;
  return [1 - smoothstep(z, -241, 42), smoothstep(z, -300, -193) * (1 - smoothstep(z, 87, 492))];
}

export function suite(empty: T.Texture) {
  return Object.assign(new T.Group(), {
    reflections: {
      desktop: { value: empty },
      tiles: { value: empty },
      strength: { value: new T.Vector2() },
    },
  });
}

export type Suite = ReturnType<typeof suite>;

// Only the nearer room can need these two small buffers. A rough floor
// reflection does not need the resolution of the glossy work surface.
export function roomMirrors(
  gl: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  small: Suite,
  large: Suite,
  table: number,
) {
  const targets = [0.44, 0.285].map((scale) => ({
    scale,
    target: new T.WebGLRenderTarget(1, 1, {
      minFilter: T.LinearMipmapLinearFilter,
      generateMipmaps: true,
    }),
  }));
  const mirror = new T.PerspectiveCamera();
  const empty = small.reflections.tiles.value;
  const size = new T.Vector2();
  return {
    resize() {
      gl.getDrawingBufferSize(size);
      for (const { target, scale } of targets)
        target.setSize(Math.ceil(size.x * scale), Math.ceil(size.y * scale));
    },
    render(t: number) {
      small.reflections.strength.value.set(0, 0);
      large.reflections.strength.value.set(0, 0);
      if (camera.position.z >= 492) return;
      const room = t < 0.5 ? small : large;
      const y = room.position.y;
      const uniforms = room.reflections;
      const [desk, floor] = strengths(camera.position.z);
      uniforms.tiles.value = uniforms.desktop.value = empty;
      for (let i = 0; i < 2; i++) {
        if ((i ? floor : desk) <= 0) continue;
        reflectCamera(camera, y + (i ? 0.035 : table + 0.065), mirror);
        gl.setRenderTarget(targets[i].target);
        gl.render(room, mirror);
      }
      if (desk > 0) uniforms.desktop.value = targets[0].target.texture;
      if (floor > 0) uniforms.tiles.value = targets[1].target.texture;
      uniforms.strength.value.set(desk, floor);
    },
    dispose() {
      for (const { target } of targets) target.dispose();
    },
  };
}
