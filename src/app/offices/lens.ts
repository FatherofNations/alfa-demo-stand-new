import * as T from "three";
import { coffeeSteam } from "./coffee";
import type { Frame } from "./studio";
import { deskView } from "./path";
import { roomMirrors, type Suite } from "./mirrors";

// Thin-lens approximation. The camera looks at the seated person when
// indoors and focuses through the glass onto the facade as it pulls back.
// The defocus radius is proportional to the projected aperture, so it
// shrinks as the street comes into view on either leg of the trip.
export function optics(camera: T.PerspectiveCamera, lens: T.Vector3) {
  const z = camera.position.z;
  const subject = z - deskView.chairZ;
  const focus = T.MathUtils.lerp(subject, z, T.MathUtils.smoothstep(z, 0, 1540));
  return lens.set(focus, camera.projectionMatrix.elements[5], camera.aspect);
}

export const lensVertex = /* glsl */ `
  varying vec2 coord;
  void main(){
    coord=position.xy*.5+.5;
    gl_Position=vec4(position.xy,0.,1.);
  }
`;

export const lensFragment = /* glsl */ `
  varying vec2 coord;
  uniform sampler2D plate,zBuffer;
  uniform vec3 lens;
  uniform vec2 rangeZ;
  uniform mat4 previousFrame;
  uniform float shutter;
  float distanceAt(float depth){
    return rangeZ.x*rangeZ.y/(rangeZ.y+(rangeZ.x-rangeZ.y)*depth);
  }
  void main(){
    vec2 uv=coord;
    float depth=texture2D(zBuffer,uv).r;
    float d=distanceAt(depth);
    vec3 central=texture2D(plate,uv).rgb;
    float offset=max(0.,abs(d-lens.x)/d-.075);
    float radius=min(.0066,.534*lens.y*offset/lens.x);
    vec3 colour=central;
    // Reproject from this pixel's depth. Near mullions move farther
    // than the building across the street during the same exposure.
    vec2 streak=vec2(0.);
    float span=0.;
    if(shutter>0.){
      vec4 before=previousFrame*vec4(uv*2.-1.,depth*2.-1.,1.);
      if(before.w>.15){
        streak=(before.xy/before.w*.5+.5-uv)*shutter;
        span=length(streak*vec2(lens.z,1.));
        streak*=min(1.,.0085/max(.0001,span));
      }
    }
    if(radius>.00036){
      // A low-discrepancy disk. Exclude samples on a nearer contour to
      // keep backgrounds from smearing over hair, sleeves and fingers.
      vec2 spread=radius*vec2(1./lens.z,1.);
      const mat2 spiral=mat2(-.737368879,.675490294,-.675490294,-.737368879);
      float jitter=fract(52.982*.01+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float phase=jitter*6.2831853;
      vec2 direction=vec2(cos(phase),sin(phase));
      vec3 sum=central*central;
      float weight=1.;
      for(int i=0;i<16;i++){
        float shutterTime=(float(i)+.5)/16.;
        vec2 tap=uv+direction*spread*sqrt(shutterTime)+streak*(shutterTime-.5);
        float z=distanceAt(texture2D(zBuffer,tap).r);
        float mask=smoothstep(.57,.84,z/d);
        vec3 c=texture2D(plate,tap).rgb;
        float brightness=max(c.r,max(c.b,c.g));
        float w=mask*(1.+.42*smoothstep(.75,1.,brightness));
        sum+=w*c*c;
        weight+=w;
        direction=spiral*direction;
      }
      colour=mix(central,sqrt(sum/weight),smoothstep(.00036,.00138,max(radius,span)));
    }else if(span>.00036){
      // Use a short symmetric line in focus. No temporal image history,
      // so quick reversals cannot leave trails from the previous room.
      vec3 sum=central*central;
      for(int i=1;i<=3;i++){
        vec2 shift=streak*(float(i)/7.);
        vec3 a=texture2D(plate,uv+shift).rgb;
        vec3 b=texture2D(plate,uv-shift).rgb;
        sum+=a*a+b*b;
      }
      colour=mix(central,sqrt(sum/7.),smoothstep(.00036,.00138,span));
    }
    vec2 edge=uv-.5;
    float corner=smoothstep(.083,.56,dot(edge,edge));
    colour*=1.-.137*corner;
    gl_FragColor=vec4(colour,1.);
    // The later weather pass needs the same depth as the city, even
    // when the camera is still and no architecture has been redrawn.
    gl_FragDepth=depth;
  }
`;

// Reuse the resolved colour and depth as long as the camera stays put.
// A stationary snowy street then costs one full-screen pass and the flakes.
export function hasAmbient(t: number, aspect: number) {
  return t === 0.5 || ((t === 0 || t === 1) && aspect > 0.665);
}

export function createLens(
  gl: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  scene: T.Scene,
  snow: T.Mesh,
  farSnow: T.Mesh,
  small: Suite,
  large: Suite,
  frame: Frame,
) {
  const mirrors = roomMirrors(gl, camera, small, large, deskView.table);
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  });
  const lens = new T.Vector3();
  const previousFrame = new T.Matrix4(),
    clipFromWorld = new T.Matrix4();
  const shutter = { value: 0 };
  const screen = new T.Scene();
  const geometry = new T.PlaneGeometry(2, 2);
  const material = new T.ShaderMaterial({
    vertexShader: lensVertex,
    fragmentShader: lensFragment,
    uniforms: {
      plate: { value: target.texture },
      zBuffer: { value: target.depthTexture },
      lens: { value: lens },
      shutter,
      previousFrame: { value: previousFrame },
      rangeZ: { value: new T.Vector2(camera.near, camera.far) },
    },
  });
  // Only the distant snow and the vapour at the desk are dynamic.
  // Cache the resolved focal blur when the camera comes to rest.
  const resolved = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const cached = new T.ShaderMaterial({
    vertexShader: lensVertex,
    fragmentShader: /* glsl */ `
      varying vec2 coord;
      uniform sampler2D plate,zBuffer;
      void main(){
        gl_FragColor=texture2D(plate,coord);
        gl_FragDepth=texture2D(zBuffer,coord).r;
      }`,
    uniforms: { plate: { value: resolved.texture }, zBuffer: { value: target.depthTexture } },
  });
  const pass = new T.Mesh(geometry, material);
  pass.frustumCulled = false;
  const warm = coffeeSteam(frame, "small");
  const cool = coffeeSteam(frame, "large");
  screen.add(pass, snow, farSnow, warm, cool);
  const size = new T.Vector2();
  const previous = new T.Matrix4();
  let ready = false;
  return {
    screen,
    resize() {
      mirrors.resize();
      gl.getDrawingBufferSize(size);
      // Avoid a multisampled second framebuffer at high phone densities.
      target.samples = gl.getPixelRatio() < 1.82 ? Math.min(gl.capabilities.maxSamples, 4) : 0;
      target.setSize(size.x, size.y);
      ready = false;
    },
    render(t: number, exposure: number) {
      const matrix = camera.matrixWorld;
      const moved = ready && !matrix.equals(previous);
      shutter.value = moved ? exposure : 0;
      if (!ready || moved) {
        if (shutter.value > 0)
          previousFrame.copy(clipFromWorld).multiply(matrix).multiply(camera.projectionMatrixInverse);
        clipFromWorld.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        mirrors.render(t);
        gl.setRenderTarget(target);
        gl.render(scene, camera);
        gl.setRenderTarget(null);
        previous.copy(matrix);
        optics(camera, lens);
        pass.material = material;
        if (t !== 0.5 && hasAmbient(t, camera.aspect)) {
          resolved.setSize(size.x, size.y);
          snow.visible = farSnow.visible = warm.visible = cool.visible = false;
          gl.setRenderTarget(resolved);
          gl.render(screen, camera);
          gl.setRenderTarget(null);
          pass.material = cached;
        }
        ready = true;
      }
      snow.visible = camera.position.z > 0;
      farSnow.visible = t > 0.8;
      warm.visible = t < 0.14;
      cool.visible = t > 0.86;
      gl.render(screen, camera);
    },
    dispose() {
      mirrors.dispose();
      target.dispose();
      resolved.dispose();
      cached.dispose();
      geometry.dispose();
      material.dispose();
      for (const field of [snow, farSnow, warm, cool]) {
        field.geometry.dispose();
        (field.material as T.Material).dispose();
      }
    },
  };
}
