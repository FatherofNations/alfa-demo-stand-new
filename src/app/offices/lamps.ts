import * as T from "three";
import { attach } from "./studio";

// A continuous light string, with a much dimmer bloom around each bulb.
// Sprites face the lens, but their centres are fixed to branches in 3D.
// A bulb on the far side of the tree can disappear behind the foliage.
export class Garland {
  private positions: number[] = [];
  private lights: number[] = [];
  private uvs: number[] = [];
  private faces: number[] = [];

  add(at: T.Vector3, radius: number, intensity: number, warmth: number) {
    const start = this.positions.length / 3;
    for (let i = 0; i < 4; i++) {
      this.positions.push(at.x, at.y, at.z);
      this.lights.push(radius, intensity, warmth);
      this.uvs.push(i % 2, i >> 1);
    }
    this.faces.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
  }

  mount(group: T.Group) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("finish", new T.Float32BufferAttribute(this.lights, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uvs, 2));
    g.setIndex(this.faces);
    const mat = new T.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute vec3 finish;
        varying vec2 local;
        varying vec3 colour;
        varying float intensity;
        void main(){
          vec4 eye=viewMatrix*modelMatrix*vec4(position,1.);
          float distanceToLens=max(0.,-eye.z);
          float extent=max(finish.x,.0036*distanceToLens);
          float resolution=min(1.,finish.x/extent);
          local=uv*2.-1.;
          eye.xy+=local*extent;
          colour=mix(vec3(1.,.51,.158),vec3(1.,.79,.488),finish.z);
          intensity=finish.y*resolution*resolution;
          gl_Position=projectionMatrix*eye;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 local;
        varying vec3 colour;
        varying float intensity;
        void main(){
          float r=dot(local,local);
          float core=exp(-174.*r);
          float bloom=.68*exp(-49.*r)+.19*exp(-8.*r);
          vec3 c=colour*bloom+mix(colour,vec3(1.),.43)*core*1.52;
          gl_FragColor=vec4(c*intensity,1.);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const bulbs = attach(group, g, mat);
    bulbs.name = "warm-lights";
    bulbs.renderOrder = 2;
    return bulbs;
  }
}

// Reproducible planting, so the recorded tour and live one have the
// same silhouettes, and reversing the flight never regenerates the trees.
export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
