import * as T from "three";
import { deskView, rooms } from "./path";
import { plane, surface, type Frame } from "./studio";

// Cup and vapour use the same local origin, including the drink's surface.
export const coffeeZ = -414;
export const coffeeLevel = 6.9;
export const cupX = (kind: keyof typeof rooms) => rooms[kind].x + (kind === "small" ? 43 : -43);

// Sample a shallow volume over the hot drink. The curl travels upwards
// with the warm air, widening and becoming transparent as the air cools.
// Only this small rectangle is shaded when the desk camera is stationary.
export function coffeeSteam(frame: Frame, kind: keyof typeof rooms) {
  const centre = new T.Vector3(cupX(kind), rooms[kind].floor + deskView.table + coffeeLevel, coffeeZ);
  const material = surface(
    /* glsl */ `
      uniform vec3 centre,tint;
      uniform float seconds;
      float plume(vec3 p,float time){
        float h=p.y;
        float age=h*.083;
        float t=time-age;
        vec2 drift=vec2(sin(t*1.91)+.61*sin(t*3.04),cos(t*2.19));
        vec2 eddy=texture2D(grain,vec2(h*.00165-t*.0032,p.z*.003+time*.0009)).rg-.5;
        vec2 q=p.xz-drift*(.31+.087*h)-eddy*(.64+.145*h);
        vec2 uv=vec2(q.x+.34*q.y,h-time*10.1);
        vec2 fold=texture2D(grain,uv*vec2(.0031,.00122)+eddy*.002).rg-.5;
        float noise=texture2D(grain,uv*vec2(.006,.0025)+fold*.008).g;
        float thread=q.x+fold.r*(1.9+.11*h)+.38*sin(t*3.+q.y*.37);
        float r=.63+.08*h;
        float filament=exp(-thread*thread/(r*r));
        float body=exp(-dot(q,q)/(4.3+.63*h));
        float opacity=(.31+.69*noise)*(.23+.77*filament)*body;
        return opacity*smoothstep(-.4,2.1,h)*(1.-smoothstep(3.,21.+fold.g*5.,h));
      }
      void main(){
        vec3 ray=world-cameraPosition;
        vec3 local=world-centre;
        float fade=1.-smoothstep(128.,286.,-ray.z);
        if(fade<.001) discard;
        ray/=max(1.,-ray.z);
        float vapour=0.;
        float time=seconds+centre.x*.023;
        for(int i=0;i<6;i++){
          vapour+=plume(local+ray*(float(i)*1.6-4.),time);
        }
        float edge=1.-smoothstep(.76,1.,abs(2.*st.x-1.));
        gl_FragColor=vec4(tint,vapour*.064*fade*edge);
      }`,
    {
      ...frame,
      centre: { value: centre },
      tint: { value: kind === "small" ? new T.Vector3(1, 0.933, 0.818) : new T.Vector3(0.779, 0.898, 1) },
    },
    { transparent: true, depthWrite: false, forceSinglePass: true },
  );
  const vapour = new T.Mesh(plane(22, 27), material);
  vapour.name = "coffee-" + kind;
  vapour.position.copy(centre);
  vapour.position.y += 13.5;
  vapour.renderOrder = 11;
  return vapour;
}
