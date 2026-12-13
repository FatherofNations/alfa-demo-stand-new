import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import {
  Suspense,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type Ref,
} from "react";
import * as THREE from "three";
import { asset } from "@/lib/basePath";
import { GameFrame, type GameProps, segments, show } from "../ice/IceDemo";
import { crackMap } from "../ice/crack";
import * as shaders from "./materials";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { iceSound } from "./audio";
import {
  createShell,
  debrisCapacity,
  debrisCounts,
  detach,
  release,
  initialRotation,
  rotate,
  sphereHits,
  type Strike,
} from "./physics";
import styles from "./game.module.css";

const model = asset("/ice-3d/model.glb?v=round-1");

// Keep positions and negative time offsets stable across hits and restarts.
// CSS runs this background independently of the demand-rendered WebGL scene.
const snowflakes = Array.from({ length: 84 }, (_, i) => {
  const phase = (Math.abs(Math.sin((i + 1) * 12.9898)) * 43758.5453) % 1;
  const depth = ((i + 1) * 0.414214) % 1;
  const seconds = 32 - depth * 17;
  return (
    <i
      key={i}
      style={{
        left: `${((i * 37.7123) % 106) - 3}%`,
        width: `${1.5 + 6 * depth ** 3}px`,
        opacity: 0.16 + 0.34 * ((i * 0.754877) % 1),
        animationDuration: `${seconds}s`,
        animationDelay: `-${phase * seconds}s`,
      }}
    />
  );
});
const textures = [
  asset("/ice-3d/structure.webp"),
  asset("/ice-3d/frost.webp"),
  asset("/ice-3d/rime.webp"),
  asset("/assets/welcome/person-large-desktop.webp"),
  asset("/assets/welcome/person-small-desktop.webp"),
];
export function preload() {
  useGLTF.preload(model, false);
  useTexture.preload(textures);
}

function configureMaps([structure, frost, rime]: THREE.Texture[]) {
  for (const map of [structure, frost, rime]) {
    if (map.wrapS === THREE.MirroredRepeatWrapping) continue;
    map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
    map.anisotropy = 4;
    map.needsUpdate = true;
  }
}

type Controls = {
  turn: (x: number, y: number) => void;
  spin: (x: number, y: number) => void;
  tap: (cursor: THREE.Vector2) => void;
  reset: () => void;
};
type LoadEvents = { onReady: () => void; onFailure: () => void };
type WorldProps = LoadEvents & {
  ref: Ref<Controls>;
  small: boolean;
  onHit: (count: number) => void;
  onDone: () => void;
  onContinue: () => void;
};

function World({ ref, small, onReady, onFailure, onHit, onDone, onContinue }: WorldProps) {
  const { nodes } = useGLTF(model, false);
  const [structure, frost, rime, largePortrait, smallPortrait] = useTexture(textures, configureMaps);
  const fissures = useMemo(() => crackMap(), []);
  useEffect(() => () => fissures.dispose(), [fissures]);
  const ice = useMemo(() => createShell((nodes.Shell as THREE.Mesh).geometry), [nodes]);
  useEffect(() => () => ice.dispose(), [ice]);
  const shell = useRef<THREE.Mesh>(null!);
  const loose = useRef<THREE.Mesh>(null!);
  const debris = useRef<THREE.InstancedMesh>(null!);
  const orb = useRef<THREE.Mesh>(null!);
  const state = useRef({
    basis: new THREE.Matrix4(),
    rotation: initialRotation.clone(),
    velocity: new THREE.Vector2(),
    hits: [] as Strike[],
    flying: [] as ReturnType<typeof release>[],
    ready: false,
    done: false,
    lastFrame: 0,
    reduced: false,
  });
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);

  useLayoutEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      const halfHeight = Math.tan((29 * Math.PI) / 360) * Math.max(1, 0.77 / aspect);
      camera.setFocalLength(camera.getFilmHeight() / (2 * halfHeight));
    }
    invalidate();
  }, [aspect, camera, invalidate]);

  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onFailure);
    return () => canvas.removeEventListener("webglcontextlost", onFailure);
  }, [gl, onFailure]);

  const materials = useMemo(() => {
    const uniforms = {
      frost: { value: frost },
      rime: { value: rime },
      structure: { value: structure },
      fissures: { value: fissures },
      strikes: { value: Array.from({ length: sphereHits - 1 }, () => new THREE.Vector3()) },
      portrait: { value: small ? smallPortrait : largePortrait },
      isSmall: { value: Number(small) },
      orientation: { value: new THREE.Matrix3() },
      impact: { value: new THREE.Vector3() },
      time: { value: 0 },
      flash: { value: 0 },
      power: { value: 0 },
      advance: { value: 0 },
      launches: { value: ice.launches },
      seconds: { value: 0 },
    };
    const build = (fragmentShader: string) =>
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: shaders.vertex,
        fragmentShader,
      });
    const shard = build(shaders.splinter);
    shard.defines = { FLYING: 1 };
    shard.transparent = true;
    const flakes = build(shaders.splinter);
    flakes.defines = { FLAKE: 1 };
    flakes.transparent = true;
    const shellMaterial = build(shaders.ice);
    shellMaterial.defines = { SHELL: 1, STRIKE_COUNT: sphereHits - 1 };
    return { ice: shellMaterial, sphere: build(shaders.sphere), shard, flakes };
  }, [frost, rime, structure, small, smallPortrait, largePortrait, fissures, ice]);
  useLayoutEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);

  useImperativeHandle(
    ref,
    () => ({
      turn(x, y) {
        rotate(state.current.rotation, x, y);
        invalidate();
      },
      spin(x, y) {
        const s = state.current;
        s.velocity.set(x, y).clampLength(0, reducedMotion() ? 0 : 6);
        s.lastFrame = performance.now();
        invalidate();
      },
      reset() {
        const s = state.current;
        s.rotation.copy(initialRotation);
        s.velocity.set(0, 0);
        s.hits = [];
        s.flying.length = 0;
        ice.update(s.hits);
        s.done = false;
        invalidate();
      },
      tap(cursor) {
        const s = state.current;
        const ray = new THREE.Raycaster();
        ray.setFromCamera(cursor, camera);
        if (s.done) {
          if (ray.intersectObject(orb.current).length) onContinue();
          return;
        }
        if (s.hits.length === sphereHits) return;
        const target = ray.intersectObjects([shell.current, orb.current], false)[0];
        if (!target) return;
        const local = shell.current.worldToLocal(target.point.clone());
        const cells = detach(ice.cells, s.hits, local);
        const time = performance.now();
        const hit = {
          time,
          local,
          rotation: s.rotation.clone(),
          cells,
        };
        s.hits.push(hit);
        ice.update(s.hits);
        s.reduced = reducedMotion();
        s.lastFrame = hit.time;
        if (!s.reduced) {
          const count = debrisCounts[s.hits.length - 1];
          for (let i = 0; i < count; i++) {
            const id = cells[Math.floor((i * cells.length) / count)];
            s.flying.push(release(ice.chipOrigin(i) ?? ice.cells[id].center, s.flying.length, hit));
          }
          s.velocity.set(0.13 + target.point.x * 0.73, -0.1 - target.point.y * 0.69);
        }
        invalidate();
        onHit(s.hits.length);
      },
    }),
    [camera, invalidate, ice, onContinue, onHit],
  );

  // One render pass. Once motion settles, leave the last frame on the GPU.
  useFrame(({ scene, clock }) => {
    const s = state.current;
    const now = performance.now();
    const last = s.hits.at(-1);
    const elapsed = last && !s.reduced ? (now - last.time) / 1000 : 2;
    const final = s.hits.length === sphereHits;
    const dt = Math.min(0.08, (now - s.lastFrame) / 1000);
    s.lastFrame = now;
    if (s.velocity.lengthSq() > 0.0004 && !final) {
      const friction = Math.exp(-4.2 * dt);
      rotate(s.rotation, (s.velocity.x * (1 - friction)) / 4.2, (s.velocity.y * (1 - friction)) / 4.2);
      s.velocity.multiplyScalar(friction);
      invalidate();
    }

    const u = (orb.current.material as THREE.ShaderMaterial).uniforms;
    u.time.value = s.reduced ? 0 : clock.elapsedTime;
    u.orientation.value.setFromMatrix4(s.basis.makeRotationFromQuaternion(s.rotation));
    u.power.value = s.hits.length / sphereHits;
    u.advance.value = THREE.MathUtils.smoothstep(elapsed, 0, 0.26);
    u.seconds.value = now / 1000;
    u.flash.value = Math.max(0, 1 - elapsed * 4);
    if (last) u.impact.value.copy(last.local);
    if (!final) s.hits.forEach((hit, i) => u.strikes.value[i].copy(hit.local));
    const wide = aspect <= 1 ? 8.19 : 7.95;
    camera.position.setZ(
      THREE.MathUtils.lerp(wide, 5.1, final ? THREE.MathUtils.smoothstep(elapsed, 0.24, 1.1) : 0),
    );
    const batch = debris.current;
    batch.count = 0;
    shell.current.quaternion.copy(s.rotation);
    loose.current.visible = !!last && !s.reduced && elapsed < 0.95;
    if (!s.reduced) s.flying.forEach((flight) => flight(batch, now));
    batch.visible = batch.count > 0;
    if (batch.visible) batch.instanceMatrix.needsUpdate = true;
    if (last && elapsed < (final ? 1.3 : 0.95)) invalidate();
    gl.render(scene, camera);
    if (!s.ready) {
      s.ready = true;
      if (!ice.cells.length || gl.getContext().isContextLost()) return onFailure();
      onReady();
    }
    if (final && elapsed >= 1.3 && !s.done) {
      s.done = true;
      onDone();
    }
  }, 1);

  return (
    <>
      <mesh ref={orb} material={materials.sphere}>
        <sphereGeometry args={[0.7, 96, 64]} />
      </mesh>
      <instancedMesh ref={debris} args={[undefined, materials.shard, debrisCapacity]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} />
      </instancedMesh>
      <mesh ref={shell} geometry={ice.parts[0]} material={materials.ice} />
      <mesh ref={loose} geometry={ice.parts[1]} material={materials.flakes} frustumCulled={false} />
    </>
  );
}

type Drag = {
  pointer: number;
  x: number;
  y: number;
  time: number;
  moved: boolean;
  vx: number;
  vy: number;
};

export default function Game({ from, onReady, onFailure, onPreviewNext }: GameProps & LoadEvents) {
  const [count, setCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [muted, setMuted] = useState(false);
  const controls = useRef<Controls>(null);
  const drag = useRef<Drag | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const next = segments[from === "small" ? "large" : "small"];
  const locked = count === sphereHits && !revealed;
  function stopSound() {
    void audio.current?.close();
    audio.current = null;
  }
  useEffect(() => stopSound, []);
  function start(e: PointerEvent<HTMLButtonElement>) {
    if (locked || !e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    controls.current?.spin(0, 0);
    drag.current = {
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
      moved: false,
      vx: 0,
      vy: 0,
    };
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId || revealed) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    const speed = Math.PI / e.currentTarget.clientHeight;
    const dt = Math.max(0.008, (e.timeStamp - d.time) / 1000);
    controls.current?.turn(dx * speed, dy * speed);
    Object.assign(d, {
      moved: true,
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
      vx: (dx * speed) / dt,
      vy: (dy * speed) / dt,
    });
  }
  function end(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    if (d.moved || Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 6) {
      if (e.timeStamp - d.time < 90) controls.current?.spin(d.vx, d.vy);
    } else {
      controls.current?.tap(
        new THREE.Vector2((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight),
      );
    }
  }
  return (
    <GameFrame
      onPreviewNext={onPreviewNext}
      from={from}
      count={count}
      total={sphereHits}
      revealed={revealed}
      hint="Вращайте лёд и нажимайте на него, чтобы освободить шар"
      reset={() => {
        drag.current = null;
        stopSound();
        controls.current?.reset();
        setCount(0);
        setRevealed(false);
      }}
    >
      <button
        type="button"
        className={styles.sound}
        aria-label="Звук"
        aria-pressed={!muted}
        onClick={() => {
          stopSound();
          setMuted(!muted);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/svg/onboarding/sound.svg")} alt="" />
      </button>
      <div className={styles.stage} data-person={next.id}>
        <div className={styles.snow} data-snow aria-hidden="true">
          {snowflakes}
        </div>
        <Canvas
          onCreated={({ gl }) => {
            gl.debug.onShaderError = onFailure;
          }}
          frameloop="demand"
          camera={{ fov: 29, position: [0, 0, 7.95] }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true }}
        >
          <Suspense fallback={null}>
            <World
              ref={controls}
              small={next.id === "small"}
              onReady={() => {
                onReady();
                setLoaded(true);
              }}
              onFailure={onFailure}
              onHit={(value) => {
                setCount(value);
                if (!muted && window.AudioContext) {
                  audio.current ??= new AudioContext();
                  iceSound(audio.current, value === sphereHits);
                }
              }}
              onDone={() => setRevealed(true)}
              onContinue={() => (onPreviewNext ?? show)(next.id)}
            />
          </Suspense>
        </Canvas>
        {loaded ? (
          <button
            className={styles.target}
            data-orb={revealed}
            aria-disabled={locked}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
            onClick={(e) => {
              if (!e.detail && !locked) controls.current?.tap(new THREE.Vector2());
            }}
            onKeyDown={(e) => {
              if (count === sphereHits) return;
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                controls.current?.turn(e.key === "ArrowLeft" ? -0.22 : 0.22, 0);
              }
            }}
            aria-label={revealed ? "Перейти в " + next.title : "Ударить по льду"}
          />
        ) : (
          <p className={styles.loading} role="status">
            Загружаем лёд…
          </p>
        )}
      </div>
    </GameFrame>
  );
}
