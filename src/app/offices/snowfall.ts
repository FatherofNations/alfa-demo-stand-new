import * as T from "three";
import { attach, plane, surface, type Frame } from "./studio";
import { backdrop, deskView, rooms } from "./path";
import { seeded } from "./lamps";

export function snowField(count: number) {
  const field = new Float32Array(count * 6),
    rand = seeded(261202);
  for (let i = 0; i < count; i++) {
    const behind = i >= 14900;
    field.set(
      [
        behind ? 840 + (i % 2 === 0 ? -1 : 1) * (930 + rand() * 1190) : -1270 + rand() * 4220,
        rand() * 2780,
        behind ? -1460 * rand() : 12 + rand() * 2070,
        rand(),
        rand() * 6.283,
        rand(),
      ],
      i * 6,
    );
  }
  return field;
}

// A flake keeps its own position in the street. The camera can fly through
// the field in either direction without reversing gravity or moving the air
// inside the bank. All the flakes use one indexed draw call.
export function snowfall(street: T.Group, frame: Frame) {
  const count = 18800;
  const centers = new Float32Array(count * 12);
  const seeds = new Float32Array(count * 12);
  const uvs = new Float32Array(count * 8);
  const index = new Uint32Array(count * 6);
  const field = snowField(count);
  for (let i = 0; i < count; i++) {
    const offset = i * 6;
    for (let j = 0; j < 4; j++) {
      const n = i * 4 + j;
      for (let k = 0; k < 3; k++) {
        centers[3 * n + k] = field[offset + k];
        seeds[3 * n + k] = field[offset + 3 + k];
      }
      uvs.set([j % 2, j >> 1], n * 2);
    }
    const a = 4 * i;
    index.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], i * 6);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(centers, 3));
  geo.setAttribute("finish", new T.BufferAttribute(seeds, 3));
  geo.setAttribute("uv", new T.BufferAttribute(uvs, 2));
  geo.setIndex(new T.BufferAttribute(index, 1));
  const common = /* glsl */ `
    varying vec2 local;
    varying vec4 light;
    varying float blur;
  `;
  const material = new T.ShaderMaterial({
    uniforms: { seconds: frame.seconds },
    vertexShader:
      common +
      /* glsl */ `
      attribute vec3 finish;
      uniform float seconds;
      void main(){
        float phase=finish.y;
        float size=finish.x*finish.x;
        float speed=35.+finish.z*54.+size*12.;
        vec3 p=position;
        p.y=mod(p.y-seconds*speed,2780.);
        float gust=sin(.61*seconds+p.z*.004+phase*.14);
        float spin=phase+seconds*(.86+.25*size);
        p.x+=sin(spin)*8.+sin(phase+.54*seconds)*14.+gust*13.;
        p.z+=cos(spin*.92)*7.;
        vec4 eye=viewMatrix*vec4(p,1.);
        float d=max(1.,-eye.z);
        local=uv*2.-1.;
        // The circle of confusion grows in front of the focal plane.
        // Soft out-of-focus flakes transmit more of the background.
        blur=1.-smoothstep(80.,745.,d);
        float r=.44+size*2.71;
        float radius=max(r, .00135*d)+2.16*blur;
        float twinkle=.84+.16*cos(spin*2.7);
        float alpha=(.42+.59*finish.z)*twinkle*(.71+.29*size);
        alpha*=smoothstep(55.,265.,d)*(1.-smoothstep(1930.,4200.,d)*.65);
        alpha*=smoothstep(0.,18.,p.y)*(1.-.53*blur);
        alpha*=1.-smoothstep(2320.,2760.,p.y);
        float footing=mix(0.,294.,step(abs(p.x-840.),178.)*step(p.z,93.));
        alpha*=smoothstep(footing,footing+9.,p.y);
        // Amber pools from the shop windows and red spill from the
        // parapet tint the snow immediately in front of those lights.
        float amber=exp(-abs(p.y-311.)*.0026)*exp(-abs(p.z)*.0015);
        float red=exp(-length((p-vec3(760.,1074.,47.))*vec3(.39,1.,1.))*.008);
        vec3 tint=mix(vec3(.81,.90,1.),vec3(1.,.925,.765),amber);
        light=vec4(mix(tint,vec3(1.,.68,.64),red*.63),alpha);
        vec2 stretch=vec2(radius, radius+speed*.0117);
        vec2 corner=local*stretch;
        corner.x-=local.y*(.19*gust+.16*cos(spin));
        eye.xy+=corner;
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader:
      common +
      /* glsl */ `
      void main(){
        float d2=dot(local,local);
        float core=exp(-d2*3.6);
        float disk=1.-smoothstep(.15,.95,d2);
        float a=mix(core,disk,blur*.64);
        gl_FragColor=vec4(light.rgb,light.a*a);
      }
    `,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  });
  const mesh = attach(street, geo, material);
  mesh.name = "snowfall";
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  return mesh;
}

// Light snow beyond the far wall of the boardroom. The window openings
// are measured in pixels of the boardroom plate, excluding the mullions,
// the ceiling, the potted plant and the armchairs. Real geometry nearer
// the lens masks the snow via the main depth buffer.
export function windowSnow(group: T.Group, frame: Frame) {
  const z = backdrop.rear + 1;
  const m = (deskView.z - z) * backdrop.field;
  const [u, v] = backdrop.large;
  const glass = surface(
    /* glsl */ `
    uniform float seconds;
    float flakes(vec2 p,float width,float speed,float offset){
      vec2 uv=(p-vec2(sin(seconds*.51+offset)*11.,seconds*speed))/width+offset;
      vec3 seed=texture2D(grain,(floor(uv)+.5)/256.,-7.).rgb;
      vec2 d=(fract(uv)-(.16+seed.xy*.68))*width;
      d.x+=.66*sin(seconds*1.25+seed.x*11.)+.115*d.y;
      float radius=1.6+seed.z*2.7;
      return exp(-dot(d,d)/(radius*radius))*(.21+.77*seed.z);
    }
    void main(){
      vec2 p=vec2(210.+322.*st.x,375.-355.*st.y);
      bool pane=(p.x>215.&&p.x<285.)||(p.x>318.&&p.x<438.)||p.x>467.;
      if(!pane||p.y<213.-p.x*.333||length((p-vec2(130.,256.))/vec2(136.,96.))<1.)discard;
      vec2 drift=normalize(cameraPosition-world).xy;
      float a=flakes(p+drift*90.,29.,39.,13.)*.39;
      a+=flakes(p+drift*163.,47.,62.,41.)*.56;
      a+=flakes(p+drift*290.,72.,82.,84.)*.69;
      a*=smoothstep(27.,69.,p.y)*(1.-smoothstep(329.,375.,p.y));
      gl_FragColor=vec4(.8,.912,1.,a*.49);
    }`,
    frame,
    { transparent: true, depthWrite: false, forceSinglePass: true },
  );
  const snow = attach(
    group,
    plane((322 * m) / 941, (355 * m) / 941),
    glass,
    rooms.large.x + (((1140 + 371) / 1672 - u) * m * 16) / 9,
    rooms.large.floor + deskView.eye + (1 - (136 + 197.5) / 941 - v) * m,
    z,
  );
  snow.name = "window-snow";
  snow.renderOrder = 10;
  return snow;
}
