import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, type Ref } from "react";
import * as THREE from "three";
import { asset } from "@/lib/basePath";
import { crackMap } from "../ice/crack";
import { makeMaterials, waterMaterial } from "./materials";
import {
  awardHits,
  compassFractions,
  compassCenter,
  cupChips,
  cupOrb,
  firstHandle,
  tilt,
  createIce,
  makeCupPicker,
  type Contact,
  type Award,
} from "./geometry";
import { Compass } from "./Compass";
import { vertex, splinter } from "../ice-3d/materials";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { makeSplits } from "./splits";
import { makeThaw } from "./thaw";
import { makeRunoff, dropCapacity } from "./runoff";
import { cupEntry, cupZoom, entryDuration } from "./entry";
import { debrisCapacity, debrisCounts, release, rotate } from "../ice-3d/physics";

const compassDebris = [48, 84, 104, 132, 160];
const textures = (kind: Award, small: boolean) => [
  asset("/ice-awards/" + kind + ".webp"),
  asset("/ice-3d/frost.webp"),
  asset("/ice-3d/structure.webp"),
  asset("/assets/welcome/person-" + (small ? "small" : "large") + "-desktop.webp"),
];
export function preload(fromLarge: boolean) {
  useTexture.preload(textures(fromLarge ? "cup" : "compass", fromLarge));
}
export type Pick = Contact | THREE.Vector2 | "orb";
export type Controls = {
  pick: (cursor?: THREE.Vector2) => Pick | null;
  warm: (target: Pick | null, start?: boolean) => void;
  turn: (x: number, y: number) => void;
  spin: (x: number, y: number) => void;
  tap: (target: Pick) => void;
  reset: () => void;
};
export type LoadEvents = { onReady: () => void; onFailure: () => void };
type WorldProps = LoadEvents & {
  ref: Ref<Controls>;
  kind: Award;
  melting: boolean;
  onSettled: () => void;
  small: boolean;
  onHit: (count: number) => void;
  onDone: () => void;
  onContinue: () => void;
};

const identity = new THREE.Quaternion();
const zero = new THREE.Vector3();
const finishCenter = new THREE.Vector3(0, -71, 0);
const smooth = THREE.MathUtils.smoothstep;
export function World({
  ref,
  kind,
  small,
  melting,
  onReady,
  onFailure,
  onHit,
  onDone,
  onContinue,
  onSettled,
}: WorldProps) {
  const total = awardHits(kind);
  const maps = useTexture(textures(kind, small));
  const [reference, frost, structure, portrait] = maps;
  const ice = useMemo(() => createIce(kind, melting), [kind, melting]);
  const splits = useMemo(() => (kind === "cup" && !melting ? makeSplits() : null), [kind, melting]);
  const thaw = useMemo(() => (melting ? makeThaw(ice.cells, cupOrb, firstHandle) : null), [ice, melting]);
  const runoff = useMemo(() => (thaw ? makeRunoff(ice.paths, thaw) : null), [ice, thaw]);
  const picker = useMemo(
    () => (kind === "cup" ? makeCupPicker(ice, thaw?.recession) : null),
    [ice, kind, thaw],
  );
  const materials = useMemo(() => {
    for (const map of [frost, structure]) {
      if (map.wrapS !== THREE.MirroredRepeatWrapping) {
        map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
        map.needsUpdate = true;
      }
    }
    const m = makeMaterials(
      kind,
      ice.launches,
      [reference, frost, structure, portrait],
      melting ? null : crackMap(),
      small,
      splits,
      thaw,
      runoff?.map,
    );
    const debris = melting
      ? waterMaterial()
      : new THREE.ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: splinter,
          uniforms: { ...m.shell.uniforms, power: { value: 0.3 }, isSmall: { value: Number(small) } },
          defines: { FLYING: 1 },
          transparent: true,
        });
    return { ...m, debris };
  }, [ice, kind, small, reference, frost, structure, portrait, splits, thaw, runoff, melting]);
  useEffect(
    () => () => {
      ice.geometry.dispose();
      ice.launches.dispose();
      splits?.atlas.dispose();
      thaw?.map.dispose();
      runoff?.map.dispose();
    },
    [ice, splits, thaw, runoff],
  );
  useEffect(
    () => () => {
      materials.shell.uniforms.fissures.value?.dispose();
      for (const m of Object.values(materials)) m?.dispose();
    },
    [materials],
  );
  const assembly = useRef<THREE.Group>(null!);
  const shell = useRef<THREE.Group>(null!);
  const skin = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>>(null!);
  const core = useRef<THREE.Group>(null!);
  const needle = useRef<THREE.Group>(null!);
  const rose = useRef<THREE.Group>(null!);
  const debris = useRef<THREE.InstancedMesh>(null!);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const state = useRef({
    rotation: new THREE.Quaternion(),
    velocity: new THREE.Vector2(),
    basis: new THREE.Matrix4(),
    flying: [] as ReturnType<typeof release>[],
    began: 0,
    last: 0,
    settled: false,
    introPending: kind === "compass",
    done: false,
    ready: false,
    hits: 0,
    impact: new THREE.Vector3(),
    struck: 0,
    reduced: false,
  });
  useLayoutEffect(() => {
    Object.assign(camera, {
      zoom:
        kind === "cup"
          ? cupZoom(size.width, size.height)
          : Math.min(size.width * 0.96, size.height * (size.width <= size.height ? 0.68 : 0.72)) / 930,
    });
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, size, kind]);
  useEffect(() => {
    const el = gl.domElement;
    el.addEventListener("webglcontextlost", onFailure);
    return () => el.removeEventListener("webglcontextlost", onFailure);
  }, [gl, onFailure]);

  // Coordinates use the actual stage bounds. Undo the whole entrance
  // transform before intersecting the turned surface, even mid-flight.
  function pick(cursor?: THREE.Vector2): Pick | null {
    const s = state.current;
    if (!picker) return cursor ?? new THREE.Vector2();
    if (s.hits === total && !s.done) return null;
    const { position, scale } = assembly.current;
    const orb = (!cursor && thaw ? thaw.keyboardPoint() : cupOrb.center.clone()).applyQuaternion(s.rotation);
    const x = cursor ? (cursor.x * size.width) / (2 * camera.zoom * scale.x) : orb.x;
    const y = cursor ? ((cursor.y * size.height) / (2 * camera.zoom) - position.y) / scale.y : orb.y;
    if (s.done) return !cursor || Math.hypot(x, y) <= cupOrb.finalRadius ? "orb" : null;
    return picker(s.rotation, x, y);
  }
  function fracture(now: number, target?: Pick) {
    const s = state.current;
    const opening = target === undefined;
    s.reduced = reducedMotion();
    let available = ice.cells.filter((c) => !c.gone && c.opening === opening);
    if (!available.length || target === "orb") return;
    if (opening) s.impact.set(80, 61, 126);
    else {
      const next = s.hits + 1;
      if (target instanceof THREE.Vector2) {
        const x = (target.x * size.width) / (2 * camera.zoom);
        const y = (target.y * size.height) / (2 * camera.zoom);
        s.impact.copy(ice.impactPoint(available, s.rotation, x, y));
      } else {
        s.impact.copy(target.point);
        available = cupChips(available, target, next);
        if (!available.length) return;
        if (next < total) {
          materials.shell.uniforms.strikes.value[s.hits].copy(s.impact);
          splits?.paint(s.hits, target, s.rotation, now / 1000 - (s.reduced ? 1 : 0));
        }
      }
      s.hits = next;
      if (kind === "compass" && s.hits < total) {
        const rank = (c: (typeof available)[number]) =>
          c.center.distanceToSquared(s.impact) * (1 + 0.12 * Math.sin(c.id * 57));
        available.sort((a, b) => rank(a) - rank(b));
        const fraction = compassFractions[s.hits - 1];
        available.length = Math.ceil(available.length * fraction);
      }
      if (!s.reduced) {
        const { x, y } = s.impact.clone().applyQuaternion(s.rotation);
        s.velocity.set(0.16 + x / 660, -0.13 - y / 720);
        if (kind === "cup") s.velocity.multiplyScalar(0.55);
      }
      onHit(s.hits);
    }
    ice.detach(available, s.rotation, now / 1000, s.impact, s.reduced);
    if (ice.suspended.length && !opening && s.hits === 1) {
      ice.detach(ice.suspended, s.rotation, now / 1000, s.impact, s.reduced);
    }
    s.struck = s.last = now;
    if (!s.reduced) {
      const count = opening ? 42 : (kind === "cup" ? debrisCounts : compassDebris)[s.hits - 1];
      const hit = { rotation: s.rotation, time: now, local: s.impact, cells: [] };
      for (let i = 0; i < count; i++) {
        const p = available[Math.floor((i * available.length) / count)].center.clone().divideScalar(280);
        s.flying.push(release(p, s.flying.length, hit));
      }
    }
    invalidate();
  }
  useImperativeHandle(ref, () => ({
    pick,
    warm(target, start) {
      if (!thaw || state.current.hits === total) return;
      const contact = target && target !== "orb" && !(target instanceof THREE.Vector2) ? target : null;
      thaw.touch(contact, start);
      if (start) state.current.last = performance.now();
      invalidate();
    },
    turn(x, y) {
      rotate(state.current.rotation, x, y);
      invalidate();
    },
    spin(x, y) {
      const s = state.current;
      s.velocity.set(x, y).clampLength(0, reducedMotion() ? 0 : 6);
      s.last = performance.now();
      invalidate();
    },
    reset() {
      const s = state.current;
      s.rotation.identity();
      s.velocity.set(0, 0);
      s.introPending = kind === "compass";
      s.done = s.settled = false;
      thaw?.reset();
      runoff?.reset();
      s.hits = s.struck = s.began = 0;
      s.flying.length = 0;
      ice.reset();
      invalidate();
    },
    tap(target) {
      const s = state.current;
      if (s.done) {
        onContinue();
        return;
      }
      if (s.hits === total) return;
      const now = performance.now();
      if (s.introPending) {
        s.introPending = false;
        fracture(now);
      }
      fracture(now, target);
    },
  }));
  useFrame(({ scene }) => {
    const s = state.current,
      now = performance.now();
    if (!s.began) {
      s.began = s.last = now;
      s.reduced = reducedMotion();
    }
    const age = (now - s.began) / 1000;
    if (s.introPending && (s.reduced || age > 0.18)) {
      s.introPending = false;
      fracture(now);
    }
    if (kind === "cup") {
      const entry = cupEntry(s.reduced ? entryDuration : age, size.height / camera.zoom);
      assembly.current.position.y = entry.y;
      assembly.current.scale.setScalar(entry.scale);
      if (entry.scale > 1) invalidate();
      else if (!s.settled) {
        s.settled = true;
        if (!s.reduced) onSettled();
      }
    }
    const dt = THREE.MathUtils.clamp((now - s.last) / 1000, 0, 0.08);
    s.last = now;
    if (thaw && s.hits < total && thaw.advance(dt, s.reduced)) {
      if (thaw.freed) {
        thaw.touch(null);
        s.hits = total;
        s.struck = now;
        onHit(total);
      }
      invalidate();
    }
    const final = s.hits === total;
    const elapsed = s.struck && !s.reduced ? (now - s.struck) / 1000 : 3;
    const finish = final ? smooth(elapsed, 0.24, 1.1) : 0;
    const reveal = final ? smooth(elapsed, 0.58, 1.22) : 0;
    if (s.velocity.lengthSq() > 0.0004 && !final) {
      const friction = Math.exp(-4.2 * dt);
      rotate(s.rotation, (s.velocity.x * (1 - friction)) / 4.2, (s.velocity.y * (1 - friction)) / 4.2);
      s.velocity.multiplyScalar(friction);
      invalidate();
    }
    const u = skin.current.material.uniforms;
    u.turn.value.setFromMatrix4(s.basis.makeRotationFromQuaternion(s.rotation));
    u.time.value = now / 1000;
    u.arrival.value = s.reduced || s.hits ? 1 : 1 - Math.pow(1 - smooth(age, 0.18, 1.08), 2);
    u.reveal.value = reveal;
    u.impact.value.copy(s.impact);
    u.progress.value = s.struck ? smooth(elapsed, 0, 0.26) : 0;
    u.strikeCount.value = Math.min(s.hits, total - 1);
    u.damage.value = thaw ? 1 : s.hits ? (s.hits - 1 + u.progress.value) / total : 0;
    u.flash.value = thaw || s.reduced ? 0 : Math.max(0, 1 - 4 * elapsed);
    const group = core.current;
    group.quaternion.copy(s.rotation);
    if (kind === "compass") {
      group.position.copy(compassCenter).applyQuaternion(s.rotation).lerp(finishCenter, finish);
      group.quaternion.multiply(tilt).slerp(identity, finish);
      group.scale.setScalar(1 + finish * 0.035);
      const wobble = s.reduced ? 0 : Math.exp(-elapsed * 3.4) * Math.sin(elapsed * 13) * (final ? 3.7 : 1.04);
      needle.current.rotation.z = -1.026 + wobble;
      u.angle.value = needle.current.rotation.z;
      rose.current.scale.setScalar(Math.max(0.001, 1 - reveal));
      rose.current.visible = reveal < 1;
    } else {
      group.position.copy(cupOrb.center).applyQuaternion(s.rotation).lerp(zero, finish);
      if (thaw) {
        // As the sphere leaves the bowl, its refracted image leaves too.
        u.extraction.value = final ? smooth(elapsed, 0, 0.32) : 0;
        group.position.z += 370 * u.extraction.value;
        shell.current.position.y = final
          ? -(size.height / (2 * camera.zoom) + 440) * smooth(elapsed, 0.12, 1.04)
          : 0;
      }
      group.quaternion.slerp(identity, finish);
      group.scale.setScalar(THREE.MathUtils.lerp(1, cupOrb.finalRadius / cupOrb.radius, finish));
    }
    const batch = debris.current;
    batch.count = 0;
    if (runoff) {
      if (!s.reduced && !s.done && runoff.advance(batch, dt, camera.zoom)) invalidate();
    } else if (elapsed < 1.2) {
      for (const piece of s.flying) piece(batch, now);
      batch.instanceMatrix.needsUpdate = true;
    } else s.flying.length = 0;
    if (s.introPending || elapsed < 1.3) invalidate();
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
    <group ref={assembly}>
      <group ref={core}>
        {kind === "cup" ? (
          <mesh material={materials.jewel}>
            <sphereGeometry args={[cupOrb.radius, 96, 64]} />
          </mesh>
        ) : (
          <Compass materials={materials} needle={needle} rose={rose} />
        )}
      </group>
      <group ref={shell}>
        {materials.depth && (
          <mesh geometry={ice.geometry} material={materials.depth} renderOrder={1} frustumCulled={false} />
        )}
        <mesh
          ref={skin}
          geometry={ice.geometry}
          material={materials.shell}
          renderOrder={melting ? 2 : 0}
          frustumCulled={false}
        />
        <instancedMesh
          ref={debris}
          renderOrder={melting ? 3 : 0}
          args={[undefined, materials.debris, melting ? dropCapacity : debrisCapacity + 42]}
          scale={melting ? 1 : 280}
          frustumCulled={false}
        >
          {melting ? <sphereGeometry args={[1, 16, 12]} /> : <icosahedronGeometry args={[1, 0]} />}
        </instancedMesh>
      </group>
    </group>
  );
}
