import { useEffect, useMemo, type Ref } from "react";
import * as T from "three";
import { tau } from "./geometry";
import type { Materials } from "./materials";

// Four sloped faces catch light independently as the needle settles.
function Lance({
  length,
  width,
  height,
  material,
}: {
  length: number;
  width: number;
  height: number;
  material: T.Material;
}) {
  const blade = useMemo(() => {
    const a = [-width, 0, 0],
      b = [width, 0, 0],
      tip = [0, length, 0],
      base = [0, -14, 0],
      ridge = [0, 5, height];
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [...a, ...ridge, ...tip, ...ridge, ...b, ...tip, ...base, ...ridge, ...a, ...b, ...ridge, ...base],
        3,
      ),
    );
    geometry.computeVertexNormals();
    return geometry;
  }, [length, width, height]);
  useEffect(() => () => blade.dispose(), [blade]);
  return <mesh geometry={blade} material={material} />;
}
export function Compass({
  materials: m,
  needle,
  rose,
}: {
  materials: Materials;
  needle: Ref<T.Group>;
  rose: Ref<T.Group>;
}) {
  return (
    <>
      <mesh rotation-x={Math.PI / 2} material={m.dark}>
        <cylinderGeometry args={[278, 278, 194, 128]} />
      </mesh>
      {[
        [-99, 261, 15],
        [-80, 275, 6],
        [66, 275, 7],
        [86, 270, 11],
        [103, 258, 12],
        [113, 245, 4],
        [119, 249, 2],
        [119, 262, 2],
      ].map(([z, r, w]) => (
        <mesh key={r + "-" + z} position-z={z} material={m.brass}>
          <torusGeometry args={[r, w, 16, 128]} />
        </mesh>
      ))}
      <mesh position-z={-99} rotation-y={Math.PI} material={m.brass}>
        <circleGeometry args={[257, 128]} />
      </mesh>
      <mesh position-y={411} material={m.brass}>
        <torusGeometry args={[79, 11, 20, 96]} />
      </mesh>
      <mesh position-y={287} material={m.dark}>
        <cylinderGeometry args={[34, 46, 52, 64]} />
      </mesh>
      <mesh position-y={287} rotation-x={Math.PI / 2} material={m.brass}>
        <torusGeometry args={[40, 4, 12, 72]} />
      </mesh>
      <mesh position-y={335} material={m.brass}>
        <cylinderGeometry args={[54, 50, 56, 80]} />
      </mesh>
      {[310, 354, 362].map((y) => (
        <mesh key={y} position-y={y} rotation-x={Math.PI / 2} material={m.brass}>
          <torusGeometry args={[53, 3, 12, 72]} />
        </mesh>
      ))}
      <mesh position-z={105} material={m.dial}>
        <circleGeometry args={[248, 128]} />
      </mesh>
      <group ref={rose} position-z={107}>
        {Array.from({ length: 8 }, (_, i) => (
          <group key={i} rotation-z={(i * tau) / 8 - 0.21}>
            <Lance
              length={i % 2 ? 120 : 180}
              width={i % 2 ? 14 : 20}
              height={i % 2 ? 6 : 11}
              material={m.goldLeaf}
            />
          </group>
        ))}
        <group position-z={15} ref={needle}>
          <Lance length={214} width={29} height={13} material={m.red} />
          <group rotation-z={Math.PI}>
            <Lance length={192} width={29} height={13} material={m.ivory} />
          </group>
        </group>
        <mesh position-z={23} rotation-x={Math.PI / 2} material={m.dark}>
          <cylinderGeometry args={[29, 32, 17, 64]} />
        </mesh>
        {[28, 22, 17].map((r) => (
          <mesh key={r} position-z={35} material={m.brass}>
            <torusGeometry args={[r, 3, 12, 48]} />
          </mesh>
        ))}
        <mesh position-z={34} material={m.brass} scale-z={0.65}>
          <sphereGeometry args={[17, 36, 18]} />
        </mesh>
      </group>
    </>
  );
}
