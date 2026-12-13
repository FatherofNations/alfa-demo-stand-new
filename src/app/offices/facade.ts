import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { bay, building, outside } from "./path";
import { attach, box, plane, radial, surface, type Frame, type Textures } from "./studio";

const { levels, opening, width, border, height } = building;
const [ground, middle, high] = levels;

// Atlas coordinates below are the stone, the existing sign, the glass doors
// and the window furnishings in the supplied Alfa reference. The three
// alternative storefronts never appear as complete elevations.
function structure(group: T.Group, maps: Textures, frame: Frame) {
  const parts: T.BufferGeometry[] = [];
  const stone = 0,
    steel = 1,
    edge = 2,
    enamel = 3,
    lamp = 4,
    sign = 5,
    door = 6,
    redLine = 7,
    fluted = 8;
  function panel(
    x: number,
    y: number,
    right: number,
    top: number,
    front: number,
    depth: number,
    material: number,
  ) {
    const g = box(right - x, top - y, depth);
    g.translate((right + x) / 2, (top + y) / 2, front - depth / 2);
    const m = new Float32Array(g.attributes.position.count).fill(material);
    g.setAttribute("finish", new T.BufferAttribute(m, 1));
    parts.push(g);
  }
  // Full-height corner piers, aligned spandrels, metal reveals and coping.
  for (const x of [0, width - border]) {
    panel(x, 0, x + border, height - 8, 20, 590, stone);
    panel(x + 4, 0, x + 6, high + opening, 21, 4, edge);
    panel(x + border - 6, 0, x + border - 4, high + opening, 21, 4, edge);
    for (const y of levels) {
      panel(x + border / 2 - 9, y + 125, x + border / 2 + 9, y + 149, 26, 8, steel);
      for (const a of [y + 124, y + 149])
        panel(x + border / 2 - 6, a, x + border / 2 + 6, a + 1.5, 26, 7, lamp);
    }
  }
  panel(0, 0, width, ground - 1, 26, 520, steel);
  for (const y of levels) {
    const lintel = y + opening;
    panel(border, y - 6, width - border, y - 0.6, 13, 35, edge);
    panel(border, lintel + 0.7, width - border, lintel + 43, 17, 580, steel);
    panel(border, lintel + 4, width - border, lintel + 7, 19, 10, edge);
    panel(border, lintel + 36, width - border, lintel + 40, 19, 10, edge);
    panel(border, lintel - 2, width - border, lintel + 2, 4, 3, lamp);
    for (let i = 0; i <= 10; i++) {
      if ((i === 3 && y === ground) || (i === 7 && y === high) || (i === 5 && y === ground)) continue;
      const x = bay(i),
        post = i % 2 === 0;
      const r = post ? 9 : 2.5;
      panel(x - r, y, x + r, lintel, post ? 13 : 5, post ? 44 : 15, steel);
      panel(x - r, y, x - r + 1.3, lintel, post ? 14 : 6, 3, edge);
      if (post) panel(x + r - 1.6, y, x + r, lintel, 14, 4, edge);
    }
  }
  for (const i of [2, 4, 6, 8]) {
    const x = bay(i);
    panel(x - 12, middle - 36, x + 12, high + opening + 5, 23, 31, fluted);
    panel(x - 12, middle - 36, x - 10, high + opening + 5, 24, 3, edge);
  }
  // One continuous parapet, with a single sign centred over the entrance.
  const crown = high + opening + 28;
  panel(-6, crown, width + 6, height, 28, 680, sign);
  panel(-9, height - 10, width + 9, height, 34, 694, steel);
  panel(-8, height - 11, width + 8, height - 9, 34, 5, edge);
  panel(-5, crown, width + 5, crown + 4, 31, 42, redLine);
  panel(-9, crown - 5, width + 9, crown, 34, 69, steel);
  // A single, deep street-level portal. The doors sit inside the jambs,
  // underneath a slim projecting canopy with a warm recessed light strip.
  const left = bay(4),
    right = bay(6);
  panel(left, ground, right, ground + opening, -45, 24, door);
  for (const x of [left, right - 39]) panel(x, 0, x + 39, ground + opening, 18, 66, enamel);
  panel(left, ground + opening - 33, right, ground + opening, 18, 66, enamel);
  panel(left - 22, ground + opening - 20, right + 22, ground + opening - 10, 91, 108, steel);
  panel(left - 22, ground + opening - 22, right + 22, ground + opening - 20, 90, 4, edge);
  panel(left - 8, ground + opening - 23, right + 8, ground + opening - 21, 72, 8, lamp);
  for (const x of [left + 40, right - 42]) panel(x, ground, x + 2, ground + opening - 36, -28, 3, lamp);
  for (let i = 0; i < 3; i++) {
    panel(left - 46 + i * 17, i * 6, right + 46 - i * 17, i * 6 + 5.9, 100 - i * 23, 154 - i * 23, stone);
  }
  // The door has its own recessed frame, gasket, paired pull handles
  // and a second glazed screen behind the line of the main curtain wall.
  for (const x of [725, 761, 840, 919, 955]) {
    const r = x === 840 ? 1.9 : 3.2;
    panel(x - r, 18, x + r, 270, -39, 8, steel);
    panel(x - r, 18, x - r + 0.99, 270, -38, 3, edge);
  }
  for (const y of [20, 230, 266]) panel(725, y, 955, y + 5, -39, 8, steel);
  for (const dir of [-1, 1]) {
    const x = 840 + dir * 11.4;
    for (const y of [84, 152]) panel(x - 1.6, y - 2, x + 1.6, y + 2, -25, 16, steel);
    panel(x - 1.36, 78, x + 1.36, 159, -24, 3, edge);
    panel(x - 0.59, 79, x + 0.41, 158, -23, 2, lamp);
  }
  for (const x of [737, 800, 880, 943]) panel(x - 4, 274, x + 4, 276, 6, 9, lamp);
  const combined = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  const mat = surface(
    /* glsl */ `
    uniform sampler2D ref;
    uniform sampler2D street;
    varying float finishId;
    vec3 sampleAt(vec2 xy){return texture2D(ref,vec2(xy.x,1254.-xy.y)/1254.).rgb;}
    float seam(float axis,float spacing){return 1.-smoothstep(.0,1.35,abs(fract(axis/spacing+.5)-.5)*spacing);}
    void main(){
      vec3 n=normalize(normalW),v=normalize(cameraPosition-world);
      float facing=max(.0,dot(n,v));
      float side=1.-abs(n.z);
      float glancing=pow(1.-clamp(facing,.0,1.),3.);
      vec2 p=world.xy;
      float fromEdge=min(p.x,1680.-p.x);
      float id=finishId;
      vec2 reflection=vec2(.13+.12*sin(p.x*.0037-v.x*2.7),.24+.56*clamp(p.y/1164.-.37*v.y,.0,1.));
      vec3 light=texture2D(street,reflection,.93).rgb;
      vec2 uv=vec2(dot(world,vec3(1.,.0,.37)),world.y+world.z*.41);
      float noise=texture2D(grain,uv*.024).r-.5;
      float brush=texture2D(grain,uv*vec2(.00045,.016)).g-.5;
      vec2 folded=abs(fract(uv*vec2(1./392.,1./156.))*2.-1.);
      vec3 rock=sampleAt(vec2(875.,436.)+folded*vec2(235.,73.));
      vec3 col=rock*vec3(.82,.87,.94)+noise*.036;
      float dist=mod(p.y-18.,334.)-137.;
      float r=abs(fromEdge-30.);
      float uplight=exp(-abs(dist)*.019)*smoothstep(8.,14.,abs(dist));
      uplight*=exp(-pow(r/(5.+abs(dist)*.26),2.));
      vec3 gold=vec3(1.,.63,.32);
      float city=.42+.31*sin(.021*p.x)+.16*cos(p.y*.022+p.x*.018)+.12*sin(.062*p.x+.016*p.y);
      if(id<.5){
        col*=1.-.4*seam(p.y-18.,167.);
        col+=light*vec3(.21,.247,.283);
        col+=gold*uplight*.86*step(fromEdge,61.);
        if(fromEdge>64.){
          float lip=exp(-abs(mod(p.y,6.)-5.7)*1.8);
          col+=vec3(.29,.226,.173)*(.54+noise*.32)*abs(n.y);
          col+=vec3(.16,.033,.01)*exp(-abs(abs(p.x-840.)-133.)*.019);
          col+=vec3(.39,.306,.231)*lip;
          col*=.89+.31*exp(-abs(p.x-840.)*.009);
        }
      }else if(id<1.5){
        float falloff=smoothstep(.04,.25,abs(v.y));
        col=vec3(.045,.054,.072)+vec3(.095,.12,.17)*city;
        col+=noise*.013+brush*.031;
        col+=light*vec3(.21,.235,.287)*(.42+.66*city);
        col+=gold*(.065+.055*falloff)*smoothstep(4.,14.,mod(p.y,334.))*step(.5,abs(n.y));
        col*=1.-.34*seam(p.x-60.,156.);
      }else if(id<2.5){
        col=vec3(.33,.31,.29)*(.71+city*.66+brush*.42);
        col+=vec3(.18,.24,.31)*max(.0,n.y);
        col+=light*.38+gold*.24*exp(-abs(mod(p.y-18.,334.)-281.)*.036);
      }else if(id<3.5){
        float bevel=smoothstep(0.,27.,min(abs(p.x-840.)-115.,151.-abs(p.x-840.)));
        col=vec3(.71,.017,.041)*(.71+.34*city+.12*brush+.11*bevel);
        col+=vec3(.33,.06,.021)*pow(max(0.,n.x*sign(840.-p.x)),2.);
        col+=light*vec3(.42,.159,.112);
        col+=gold*.33*exp(-abs(p.y-271.)*.026);
      }else if(id<4.5){
        col=vec3(1.,.845,.62);
      }else if(id<5.5){
        col=rock*vec3(.63,.67,.74)+.044*city+noise*.018;
        col*=1.-.43*seam(p.x-684.,312.);
        col+=vec3(.28,.016,.028)*exp(-abs(p.y-1006.)*.07);
        vec2 s=(p-vec2(840.,1080.))*vec2(1.,-1.)/1.48+vec2(321.,475.);
        vec3 mark=sampleAt(clamp(s,vec2(131.,429.),vec2(512.,524.)));
        float ink=max(mark.r-.23,max(mark.b,mark.g)-.19);
        float mask=1.-smoothstep(.90,1.,max(abs(s.x-321.)/190.,abs(s.y-475.)/49.));
        col=mix(col,mark,mask*smoothstep(.0,.31,ink));
      }else if(id<6.5){
        vec2 t=(p-vec2(723.,18.))/vec2(234.,257.);
        col=sampleAt(vec2(587.+206.*t.x,794.-278.*t.y));
        col+=vec3(.067,.098,.132)*light.g+light*.193;
        float badge=abs(p.y-130.);
        col+=vec3(.56,.51,.36)*(1.-smoothstep(.0,1.8,badge))*step(.6,fract(p.x/6.));
      }else if(id<7.5){
        col=vec3(1.,.023,.041);
      }else{
        col=vec3(.12,.111,.117)+rock*.31+.040*city;
        col+=gold*(.14+.09*brush)*exp(-abs(mod(p.y-18.,334.)-284.)*.011);
        col*=.92+.08*cos(p.x*1.57);
      }
      if(id<3.5||id>7.5)col+=vec3(.16,.18,.21)*glancing*.63;
      float lintel=exp(-abs(mod(p.y-18.,334.)-288.)*.053);
      float sideLight=exp(-abs(fromEdge-53.)*.046)*exp(-abs(dist)*.016);
      if(id<3.5||id>7.5)col+=gold*(lintel*.17+sideLight*.22);
      col*=1.-side*.39;
      gl_FragColor=vec4(col,1.);
    }`,
    { ...frame, ref: { value: maps.facade }, street: { value: maps.street } },
    {
      vertexShader: `
      attribute float finish;
      varying float finishId;
      varying vec3 world,normalW;
      varying vec2 st;
      void main(){
        finishId=finish;
        world=(modelMatrix*vec4(position,1.)).xyz;
        normalW=normalize(mat3(modelMatrix)*normal);
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    },
  );
  attach(group, combined, mat);
  radial(group, outside.x - 224, 1080, 34, 275, 204, 0xff1523, 0.24);
  radial(group, outside.x + 70, 1080, 34, 622, 140, 0xffefdd, 0.077);
  radial(group, outside.x, ground + opening - 30, 97, 486, 75, 0xff6929, 0.12);
}

// The two occupied suites are open all the way to their desks. The six
// adjoining zones have separately recessed interiors behind the same glass.
function neighbours(group: T.Group, maps: Textures, frame: Frame) {
  function suite(
    y: number,
    first: number,
    last: number,
    source: T.Texture,
    [x0, y0, x1, y1]: [number, number, number, number],
    brightness: number,
  ) {
    const [w, h] = source === maps.facade ? [1254, 1254] : [1672, 941];
    const left = bay(first),
      right = bay(last);
    const mat = surface(
      /* glsl */ `
        uniform sampler2D room;
        uniform vec2 crop,span;
        uniform float intensity;
        void main(){
          vec3 ray=normalize(cameraPosition-world);
          vec2 shift=ray.xy*vec2(.082,.10);
          vec2 uv=st*.93+.035-shift;
          uv=1.-abs(1.-abs(uv));
          vec3 c=texture2D(room,crop+uv*span).rgb;
          float d=min(st.x,1.-st.x);
          float reveal=smoothstep(.00,.065,d);
          c*=.77+.23*reveal;
          c*=.74+.26*smoothstep(.0,.11,min(st.y,1.-st.y));
          gl_FragColor=vec4(c*intensity,1.);
        }`,
      {
        ...frame,
        room: { value: source },
        crop: { value: new T.Vector2(x0 / w, 1 - y1 / h) },
        span: { value: new T.Vector2((x1 - x0) / w, (y1 - y0) / h) },
        intensity: { value: brightness },
      },
    );
    attach(group, plane(right - left + 10, opening + 10), mat, (left + right) * 0.5, y + opening * 0.5, -7);
  }
  suite(ground, 6, 10, maps.facade, [746, 960, 1236, 1236], 0.97);
  suite(middle, 0, 4, maps.facade, [106, 539, 513, 791], 0.92);
  suite(middle, 4, 8, maps.boardroom, [517, 168, 1671, 739], 0.96);
  suite(middle, 8, 10, maps.facade, [50, 150, 392, 393], 0.83);
  suite(high, 0, 4, maps.facade, [72, 967, 530, 1231], 0.81);
  suite(high, 4, 6, maps.facade, [878, 540, 1148, 790], 0.89);
}

function glass(group: T.Group, maps: Textures, frame: Frame) {
  const mat = surface(
    /* glsl */ `
      uniform sampler2D city,crust;
      float garland(vec2 p,float width){
        float line=451.+.00077*pow(abs(mod(p.x+380.,760.)-380.),2.);
        float d=length(vec2(mod(p.x,17.)-8.5,p.y-line));
        return exp(-d*d/(3.8+width*width))*.85+exp(-d*d*.012)*.193;
      }
      void main(){
        vec3 ray=normalize(cameraPosition-world);
        vec2 p=world.xy;
        // Reflections move independently of the furniture, with a second
        // faint return from the inner face of the sealed glass unit.
        float distanceZ=abs(cameraPosition.z);
        vec2 across=p-660.*ray.xy/max(.14,ray.z);
        float lane=floor((p.x-60.)/156.);
        float wave=sin(lane*13.)*.004+.0023*sin(p.y*.025+lane);
        vec2 q=vec2(.50+(across.x-840.)*.000427,.26+across.y*.00061);
        float tower=.012+.218*clamp(q.x+wave,.0,1.);
        float level=.031+abs(fract((q.y-.03)/1.92+.5)*2.-1.)*.96;
        vec2 uv=vec2(mix(tower,.764+tower,step(840.,p.x)),level);
        vec3 lights=texture2D(city,uv,.51).rgb*.83;
        lights+=texture2D(city,uv+vec2(.0029,.0019),1.04).rgb*.22;
        vec3 glow=texture2D(city,uv,3.8).rgb;
        vec3 frost=texture2D(crust,p*.0098).rgb;
        float passing=1.-smoothstep(15.,162.,distanceZ);
        float fresnel=pow(1.-clamp(abs(ray.z),0.,1.),3.);
        vec3 cool=vec3(.39,.65,1.);
        float sweep=exp(-abs(ray.x+.18*ray.y+.42-passing)*10.)*passing;
        float seam=abs(fract((p.x-60.)/156.+.5)-.5)*156.;
        float sill=mod(p.y-18.,334.);
        float edge=min(seam,min(sill,290.-sill));
        float mist=exp(-max(.0,edge)*.068)*(.51+.57*frost.r);
        float ice=exp(-sill*.112)*smoothstep(.25,.68,frost.b)*.67;
        vec3 c=vec3(.02,.047,.094)+lights*vec3(.89,1.,1.24)+cool*sweep;
        c+=max(glow-.16,.0)*.26;
        float suspended=garland(across,clamp(fwidth(across.x),.24,2.1));
        suspended*=1.-smoothstep(40.,418.,seam*4.2);
        c+=vec3(.73,.446,.173)*suspended;
        float lamp=exp(-length((across-vec2(855.,574.))*vec2(.012,.009)));
        c+=vec3(.79,.544,.224)*lamp;
        vec3 warm=vec3(1.,.693,.321);
        c+=warm*(.36*exp(-abs(sill-286.)*.082)+.157*exp(-abs(sill-5.)*.096));
        c+=cool*(.14*mist+.24*exp(-seam*1.1));
        c=mix(c,vec3(.804,.87,.96)*(.75+.31*frost.b),ice);
        float alpha=.189+.24*fresnel+.123*lights.g+.184*sweep+.072*mist+.13*ice;
        alpha*=smoothstep(4.,62.,distanceZ);
        gl_FragColor=vec4(c,alpha);
      }`,
    { ...frame, city: { value: maps.street }, crust: { value: maps["powder-color"] } },
    { transparent: true, depthWrite: false, forceSinglePass: true },
  );
  for (const [left, y, right] of [
    [bay(0), ground, bay(4)],
    [bay(6), ground, bay(10)],
    [bay(0), middle, bay(10)],
    [bay(0), high, bay(10)],
  ]) {
    const mesh = attach(group, plane(right - left, opening), mat, (left + right) / 2, y + opening / 2, 0);
    mesh.renderOrder = 5;
  }
}

export function facade(group: T.Group, maps: Textures, frame: Frame) {
  structure(group, maps, frame);
  neighbours(group, maps, frame);
  glass(group, maps, frame);
}
