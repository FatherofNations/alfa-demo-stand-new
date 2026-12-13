import * as T from "three";
import { building } from "./path";
import { attach, surface, type Frame, type Textures } from "./studio";

// Wind-sculpted profiles sit on horizontal surfaces. The bottom of a
// drift extends into the pavement so it stays attached when seen edge on.
export function deposits(group: T.Group, maps: Textures, frame: Frame) {
  const vertices: number[] = [];
  const faces: number[] = [];
  const segments = 12;
  function drift(
    left: number,
    right: number,
    base: number,
    z: number,
    radius: number,
    height: number,
    phase: number,
  ) {
    const start = vertices.length / 3,
      steps = Math.ceil((right - left) / 6);
    const curb = base === 0;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        x = left + u * (right - left);
      const taper = Math.min(1, Math.sqrt(Math.min(u, 1 - u) * (curb ? 8 : 60)));
      const a = x * 0.026 + phase;
      const wind =
        0.77 +
        0.14 * Math.sin(a) +
        0.11 * Math.sin(a * 2.7) +
        0.09 * Math.sin(a * 4.6) +
        0.06 * Math.sin(a * 9.3);
      const center = z + (curb ? 9 : 1) * Math.sin(a * 0.84);
      for (let j = 0; j <= segments; j++) {
        const s = j / segments;
        const t = -Math.cos(s * Math.PI);
        const ridge = Math.sin(s * Math.PI) ** 0.62;
        const uneven =
          0.05 * Math.sin(13 * s + a * 4.1) +
          0.09 * Math.cos(23 * s - a * 3.1) +
          0.045 * Math.sin(s * 42 + a * 7.1);
        const h = height * taper * (wind + uneven) * ridge;
        const width = radius * taper * (0.82 + 0.25 * wind + uneven * 0.62);
        vertices.push(x, base + h - (curb ? 1.9 : 0.65), center + t * width);
        if (i > 0 && j > 0) {
          const d = start + i * (segments + 1) + j,
            b = d - (segments + 1);
          faces.push(b - 1, b, d - 1, d - 1, b, d);
        }
      }
    }
  }
  const w = building.width;
  drift(-8, w + 8, building.height, 7, 30, 17, 1.7);
  for (const floor of building.levels.slice(1)) {
    drift(50, w - 50, floor - 1, 15, 8.5, 6.1, floor);
  }
  drift(661, 1019, 298, 67, 26, 10.5, 12);
  for (const [left, right] of [
    [-176, 662],
    [1018, w + 201],
  ]) {
    drift(left, right, 0, 20, 30, 19, left);
    drift(left - 124, right + 32, 0, 114, 52, 30, right);
    drift(left + 59, right - 108, 0, 144, 26, 13, right * 0.17);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mat = surface(
    /* glsl */ `
    uniform sampler2D powder;
    uniform sampler2D relief;
    void main(){
      vec2 uv=world.xz*.013;
      vec2 front=world.xy*.013+vec2(.12,.06);
      float facing=smoothstep(.32,.85,normalW.y);
      vec3 tex=mix(texture2D(powder,front).rgb,texture2D(powder,uv).rgb,facing);
      vec3 detail=mix(texture2D(relief,front).rgb,texture2D(relief,uv).rgb,facing);
      float salt=texture2D(grain,world.xz*.0033+world.xy*.0024).g;
      vec3 n=normalize(normalW+vec3(detail.x-.5,.0,detail.y-.5)*.49);
      vec3 v=normalize(cameraPosition-world);
      float loose=smoothstep(.22,.96,tex.g);
      float skyLight=.54+.41*max(0.,dot(n,normalize(vec3(-.25,.84,.21))));
      float glitter=pow(max(0.,dot(n,normalize(v+vec3(.17,.95,-.75)))),36.);
      float m=abs(world.x-840.);
      float level=step(64.,world.y);
      float foot=mix(smoothstep(-1.,15.,world.y),1.,level);
      float ambient=.67+.33*foot;
      float lamp=exp(-abs(m-810.)*.013);
      float windowLight=(.31+.15*cos(world.x*.019))*(1.-level)*exp(-world.z*.0046);
      float portico=exp(-abs(m-135.)*.022)*exp(-world.y*.014);
      vec3 radiance=mix(vec3(.622,.705,.852),vec3(.795,.843,.931),loose);
      radiance+=vec3(.59,.327,.15)*(lamp*.74+windowLight);
      radiance+=vec3(.39,.028,.024)*portico;
      radiance=mix(radiance,vec3(.325,.314,.349),.37*(1.-level)*(1.-loose));
      float tracked=(1.-level)*(1.-smoothstep(-3.,17.,world.y+salt*6.));
      radiance=mix(radiance,vec3(.198,.179,.172),tracked*(.19+.57*salt));
      radiance*=ambient*skyLight*(.926+.116*salt);
      radiance+=vec3(.25,.28,.31)*glitter*(1.-.44*detail.b);
      gl_FragColor=vec4(radiance,1.);
    }`,
    { ...frame, powder: { value: maps["powder-color"] }, relief: { value: maps["powder-surface"] } },
  );
  attach(group, geometry, mat).name = "snowbanks";
}
