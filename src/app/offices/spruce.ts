import * as T from "three";
import { Garland, seeded } from "./lamps";
import { V, Solids, PI, attach, drum, hoop, radial, metal, stone, surface, type Frame } from "./studio";

// A potted spruce beside the lounge. Curled fans of needles run along
// separate drooping branches. The lighter growing tips face the ceiling.
export function spruce(group: T.Group, set: Solids, deskX: number, frame: Frame) {
  const x = deskX + 117,
    z = -701;
  const rand = seeded(28160);
  const position: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const bulbs = new Garland();
  const top = 182;
  set.add(drum(1.35, top - 5, 3.8, 12), x, top / 2, z, 0x41332b);
  set.add(drum(24, 33, 19, 44), x, 16.5, z, 0x453636, stone);
  set.add(hoop(23.8, 0.78, 48), x, 33, z, 0x845d43, metal);
  set.add(hoop(19.2, 0.89, 48), x, 1.3, z, 0x845d43, metal);
  set.add(drum(23.8, 1, 23.8, 44), x, 32.6, z, 0x17100b);
  radial(group, x, 0.3, z, 155, 128, 0x110806, 0.94, true);
  radial(group, x, 102, z - 66, 288, 280, 0x009550, 0.39);
  radial(group, x + 12, 0.5, z + 29, 165, 113, 0x092e22, 0.48, true);
  function shoot(a: T.Vector3, b: T.Vector3, across: T.Vector3, value: number, light: number) {
    const base = position.length / 3,
      variation = rand();
    const nx = value,
      ny = light,
      nz = variation;
    for (let i = 0; i < 4; i++) {
      const end = i >= 2;
      const p = end ? b : a;
      const s = (i % 2 === 0 ? -1 : 1) * (end ? 0.73 : 1);
      position.push(p.x + s * across.x, p.y + s * across.y, p.z + s * across.z);
      uv.push(i % 2, i >> 1);
      normals.push(nx, ny, nz);
    }
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  for (let i = 0; i < 26; i++) {
    const layer = i / 26,
      h = 54 + layer * 126;
    const spread = 46 * (1 - layer) ** 0.92 + 2;
    const arms = 9 - Math.floor(layer * 4.85);
    for (let j = 0; j < arms; j++) {
      const theta = ((j + rand() * 0.41) * PI * 2) / arms + i * 2.39;
      const length = spread * (0.79 + 0.33 * rand());
      const axis = new V(Math.cos(theta), 0, Math.sin(theta));
      const side = new V(-axis.z, 0, axis.x);
      const start = new V(x, h + rand() * 4, z);
      const point = (u: number) => {
        const drop = length * u * (0.48 - 0.19 * u - 0.12 * layer);
        return start
          .clone()
          .addScaledVector(axis, length * u)
          .addScaledVector(side, length * 0.041 * Math.sin(6 * u))
          .setY(start.y - drop);
      };
      const count = Math.floor(7 + length * 0.4);
      const lit = 0.47 + rand() * 0.58;
      for (let k = 0; k < count; k++) {
        const u = (k + rand()) / count;
        const sign = k % 2 ? 1 : -1;
        const a = point(u);
        const b = point(Math.min(1.07, u + 0.09));
        const l = (2 + rand() * 6.2) * (0.48 + length * 0.013);
        b.addScaledVector(side, sign * l * (1.1 - 0.53 * u));
        b.addScaledVector(axis, 3 + rand() * 2.9);
        b.y += (rand() - 0.34) * 4.5;
        const normal = new V().subVectors(b, a).normalize();
        const width = 1.47 + rand() * 1.23;
        const tint = lit * (0.3 + 0.59 * u + 0.25 * rand());
        const bright = rand() > 0.968 ? 1 : 0.22 * rand();
        const across = new V(-normal.z, 0.41, normal.x).multiplyScalar(width);
        shoot(a, b, across, tint, bright);
        shoot(a, b, new V(0, width, 0), tint * 0.81, bright);
        const tip = b.clone().addScaledVector(axis, 2.1);
        tip.y += 2.65;
        shoot(a.clone().lerp(b, 0.62), tip, across.multiplyScalar(0.64), tint * 1.13, bright);
        if (k > count * 0.76 && rand() < 0.51)
          bulbs.add(b, 3.3 + rand() * 3.84, 0.85 + rand() * 0.94, rand() * 0.86);
      }
      if (rand() < 0.4) {
        const p = point(0.96);
        const size = 1.3 + rand() * 1.84;
        set.add(
          new T.SphereGeometry(size, 10, 8),
          p.x,
          p.y - size,
          p.z,
          rand() < 0.53 ? 0xa1070f : 0xce944e,
          metal,
        );
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  const needles = surface(
    /* glsl */ `
    varying vec3 branch;
    void main(){
      float t=st.y;
      float w=abs(st.x*2.-1.);
      float tooth=fract(t*10.4-1.6*w+branch.z);
      float silhouette=(.47+.28*sin(t*3.)+.25*tooth)*(1.-smoothstep(.75,1.,t));
      if(w>silhouette)discard;
      float light=.27+.81*branch.x;
      float vein=smoothstep(.04,.31,w);
      vec3 c=mix(vec3(.073,.092,.032),vec3(.042,.218,.153),vein);
      c*=light*light*(.63+.52*tooth+.37*t);
      c+=vec3(.23,.222,.111)*(.09+.45*branch.z)*t*light;
      c+=vec3(.327,.169,.049)*branch.y;
      c+=vec3(.042,.114,.072)*pow(t,3.);
      gl_FragColor=vec4(c,1.);
    }`,
    frame,
    {
      vertexShader: /* glsl */ `
        varying vec3 branch;
        varying vec2 st;
        void main(){
          st=uv; branch=normal;
          gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);
        }`,
    },
  );
  const mesh = attach(group, geo, needles);
  mesh.name = "lounge-spruce";
  bulbs.mount(group);
}
