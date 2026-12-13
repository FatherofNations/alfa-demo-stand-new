import * as T from "three";
import { Garland, seeded } from "./lamps";
import { attach, PI, radial, surface, V, type Frame, type Textures } from "./studio";

// Trees at two setbacks frame the street. Branches fork upwards, with
// snow sitting on their sky-facing sides. Keep the centre bays free.
export function boulevard(group: T.Group, maps: Textures, frame: Frame) {
  const rand = seeded(1812024);
  const position: number[] = [],
    normals: number[] = [],
    indices: number[] = [],
    uv: number[] = [];
  const bulbs = new Garland();
  const axis = new V(0, 1, 0),
    temp = new V();
  function branch(
    base: T.Vector3,
    direction: T.Vector3,
    length: number,
    thickness: number,
    depth: number,
    strung: boolean,
  ) {
    const steps = depth === 0 ? 2 : depth > 1 ? 6 : 4;
    const sides = depth > 2 ? 8 : depth === 0 ? 3 : 5;
    const up = direction.clone().normalize();
    const right = new V().crossVectors(up, new V(0.12, 0, 0.98)).normalize();
    const across = new V().crossVectors(right, up);
    const path = [base];
    const start = position.length / 3;
    let angle = rand() * 6.28;
    const bend = (rand() - 0.5) * 0.24;
    let wireStep = rand() * 11;
    const phase = rand() * PI * 2;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const r = thickness * (1 - u * (depth > 3 ? 0.47 : 0.79));
      if (i) {
        const amount = depth > 3 ? 0.086 : depth === 0 ? 0.37 : 0.25;
        const tangent = up
          .clone()
          .addScaledVector(right, (rand() - 0.5) * amount + bend * u)
          .addScaledVector(across, (rand() - 0.5) * amount)
          .addScaledVector(axis, (depth === 4 ? 0 : 0.46) * u)
          .normalize();
        path.push(path[i - 1].clone().addScaledVector(tangent, length / steps));
      }
      const point = path[i];
      for (let j = 0; j < sides; j++) {
        const a = (j * PI * 2) / sides;
        const n = temp.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a));
        const snow = Math.max(0, n.y) * Math.min(1.86, 0.62 + 0.6 * r);
        const size = r * (1 + rand() * 0.082) + snow;
        position.push(point.x + n.x * size, point.y + n.y * size, point.z + n.z * size);
        normals.push(n.x, n.y, n.z);
        uv.push(phase + r * 0.066, u * length * 0.014);
        if (i > 0) {
          const a0 = start + i * sides + j,
            b0 = start + i * sides + ((j + 1) % sides);
          indices.push(a0 - sides, a0, b0 - sides, b0 - sides, a0, b0);
        }
      }
      if (i && strung) {
        const distance = length * u;
        while (wireStep < distance) {
          const f = 1 - ((distance - wireStep) * steps) / length;
          const c = path[i - 1].clone().lerp(point, f);
          angle += 0.7 + rand() * 1.14;
          c.addScaledVector(right, (r + 0.95) * Math.cos(angle)).addScaledVector(
            across,
            (r + 0.95) * Math.sin(angle),
          );
          if (c.y > 49 && rand() > 0.09)
            bulbs.add(c, 9.3 + rand() * 10.7, 0.74 + rand() * 1.17, rand() * 0.55);
          wireStep += 6.7 + rand() * 6.4;
        }
      }
    }
    if (!depth) return;
    const count =
      depth === 4
        ? 8
        : depth === 3
          ? 5
          : depth === 2
            ? 3 + Math.floor(rand() * 2)
            : 2 + Math.floor(rand() * 2);
    const spin = rand() * 2 * PI;
    for (let i = 0; i < count; i++) {
      const t = (depth === 4 ? 0.57 : 0.19) + ((depth === 4 ? 0.43 : 0.81) * (i + 1)) / count;
      const p = Math.min(steps - 1, Math.floor(t * steps));
      const origin = path[p].clone().lerp(path[p + 1], steps * t - p);
      const phi = spin + i * 2.39 + (rand() - 0.5) * 1.5;
      const end = i === count - 1;
      const spread = end ? 0.24 : depth === 4 ? 0.53 + 0.8 * rand() : 0.39 + rand() * 0.73;
      const child = up
        .clone()
        .multiplyScalar(0.91)
        .addScaledVector(right, Math.cos(phi) * spread)
        .addScaledVector(across, Math.sin(phi) * spread)
        .addScaledVector(axis, depth === 4 ? 0.03 : 0.24);
      child.y = Math.max(0.035, child.y);
      child.normalize();
      const nextLength = depth === 4 ? length * (0.562 + 0.32 * rand()) : length * (0.294 + rand() * 0.31);
      const nextWidth = depth === 4 ? thickness * (0.32 + 0.19 * rand()) : thickness * (0.32 + rand() * 0.29);
      branch(
        origin,
        child,
        nextLength,
        Math.max(0.44, nextWidth),
        depth - 1,
        strung && depth > 1 && (end || rand() < 0.77),
      );
    }
  }
  for (const [x, z, height, tilt] of [
    [-98, 101, 261, -0.034],
    [1788, 91, 254, 0.042],
    [-409, 299, 321, 0.038],
    [2122, 273, 334, -0.057],
  ]) {
    const base = new V(x, -4, z);
    branch(base, new V(tilt, 1, (rand() - 0.5) * 0.087), height, height * 0.038, 4, true);
    radial(group, x, 0.4, z, 124, 80, 0x0d1523, 0.82, true);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  const bark = surface(
    /* glsl */ `
    uniform sampler2D wood,powder;
    void main(){
      vec2 p=vec2(world.x+.52*world.z,world.y);
      float drift=texture2D(powder,p*.025).r;
      float bark=texture2D(wood,p*vec2(.017,.0049)).r;
      vec3 n=normalize(normalW);
      float snow=smoothstep(.058,.395,n.y+drift*.392-.218);
      vec3 col=vec3(.165,.102,.069)*(.43+1.12*bark);
      float key=.59+.53*max(0.,dot(n,normalize(vec3(-.72,.24,.21))));
      col=mix(col,vec3(.635,.694,.842)*(.69+.46*drift),snow);
      float lamp=exp(-abs(world.y-298.)*.003);
      col*=key;
      col+=vec3(.247,.144,.069)*lamp*max(0.,n.x*sign(840.-world.x));
      col*=.327+.673*smoothstep(-1.,46.,world.y);
      gl_FragColor=vec4(col,1.);
    }`,
    { ...frame, wood: { value: maps["walnut-color"] }, powder: { value: maps["powder-color"] } },
  );
  attach(group, geo, bark).name = "snow-covered-trees";
  bulbs.mount(group);
}
