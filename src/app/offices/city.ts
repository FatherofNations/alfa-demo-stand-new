import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { attach, box, plane, radial, surface, up, type Frame, type Textures } from "./studio";
import { outside } from "./path";

// Stage the side streets and roof skyline at separate depths. The central
// building in the lighting plate is excluded by the wings of the set.
function environment(group: T.Group, maps: Textures, frame: Frame) {
  const uniforms = {
    ...frame,
    city: { value: maps.street },
    origin: { value: new T.Vector3(outside.x, outside.y, outside.z) },
  };
  const mat = surface(
    /* glsl */ `
   uniform sampler2D city;
   uniform vec3 origin;
   float fold(float x){return abs(fract(x*.5+.5)*2.-1.);}
   void main(){
    vec2 p=(world.xy-origin.xy)*origin.z/max(1.,origin.z-world.z);
    vec2 uv=vec2(836.,470.5)+p*vec2(.558,.558);
    float side=sign(p.x);
    float outwards=abs(p.x)-627.;
    float offset=mix(382.,395.,step(0.,p.x));
    float wing=abs(outwards)*.558;
    uv.x=836.+side*(offset+wing);
    if(p.y>608.){
     float top=(p.y-627.)*.558;
     vec2 roof=vec2(836.+p.x*.615,820.+abs(top));
     uv=mix(roof,uv,smoothstep(-3.,8.,outwards));
     uv.y=821.+118.*fold((uv.y-821.)/118.);
    }else{
     uv.y=clamp(uv.y,119.,935.);
    }
    uv.x=1672.*fold(uv.x/1672.);
    vec3 c=texture2D(city,uv/vec2(1672.,941.)).rgb;
    // The upper extension is only visible on tall portrait displays.
    float falloff=smoothstep(761.,977.,p.y);
    c=mix(c,vec3(.014,.028,.060),falloff);
    float periphery=smoothstep(665.,1680.,abs(p.x));
    c*=1.-.19*periphery;
    gl_FragColor=vec4(c,1.);
   }`,
    uniforms,
  );
  // Vertical street walls recede from the pavement towards the towers.
  const shape = new T.Shape();
  shape.moveTo(-7500, 0);
  shape.lineTo(-1780, 0);
  shape.lineTo(-1320, -290);
  shape.lineTo(-700, -1550);
  shape.lineTo(1954, -1550);
  shape.lineTo(2574, -290);
  shape.lineTo(3034, 0);
  shape.lineTo(8754, 0);
  const outline = shape.getPoints();
  for (let i = 1; i < outline.length; i++) {
    const a = outline[i - 1],
      b = outline[i];
    const mesh = attach(group, plane(a.distanceTo(b), 8900), mat, (a.x + b.x) / 2, 3000, (a.y + b.y) / 2);
    mesh.rotation.y = -Math.atan2(b.y - a.y, b.x - a.x);
  }
  // Actual horizontal pavement with reflected light stretching away from
  // the building. Reflections follow world coordinates as the lens passes.
  const ground = surface(
    /* glsl */ `
   uniform sampler2D city,front;
   uniform vec3 origin;
   void main(){
     vec2 q=(world.xy-origin.xy)*origin.z/max(1.,origin.z-world.z);
     vec2 tex=vec2(836.,470.5)+q*vec2(.558,.558);
     tex.x+=sign(q.x)*mix(32.,45.,step(0.,q.x))*smoothstep(430.,627.,abs(q.x));
     vec2 g=world.xz;
     vec3 ripple=texture2D(grain,g*vec2(.001,.012)).rgb-.5;
     float noise=texture2D(grain,g*.056).r-.5;
     tex.x+=ripple.x*(1.+smoothstep(5.,230.,g.y)*5.);
     tex.y+=ripple.y*4.;
     tex.x=abs(fract(tex.x/3344.+.5)*2.-1.)*1672.;
     float under=clamp(-tex.y,0.,1600.);
     tex.y=clamp(tex.y,1.,460.)+65.*abs(fract(under/130.+.5)*2.-1.);
     vec3 road=texture2D(city,tex/vec2(1672.,941.)).rgb;
     vec2 image=vec2((g.x+ripple.y*9.)/1254.,(g.y+ripple.z*120.)*.00083);
     vec3 bounce=texture2D(front,clamp(image,0.,1.),4.).rgb;
     float inFront=1.-smoothstep(570.,693.,abs(g.x-627.));
     vec3 wet=mix(road,bounce,.29*inFront);
     wet=mix(wet,wet*.26+vec3(.012,.017,.031),smoothstep(231.,1010.,g.y));
     wet*=.91+ripple.r*.18+noise*.20;
     gl_FragColor=vec4(wet,1.);
   }`,
    { ...uniforms, front: { value: maps.facade } },
  );
  attach(group, plane(10000, 5000), ground, 627, -2, 0).rotation.x = -Math.PI * 0.5;
}
function glassFront(group: T.Group, maps: Textures, frame: Frame) {
  const mat = surface(
    /* glsl */ `
   uniform sampler2D front, city;
   void main(){
     vec3 ray=normalize(cameraPosition-world);
     vec2 elev=world.xy/1254.;
     float d=abs(cameraPosition.z);
     float office=mix(460.,927.,step(800.,world.y));
     float lateral=max(0.,abs(world.x-office)-108.);
     float wide=smoothstep(319.,993.,d+lateral*.69);
     // Keep the glass in focus as we cross it. Resolve details of the
     // distant shopfront only once the furnished room has left focus.
     float detail=smoothstep(.35,.91,wide);
     vec3 shop=texture2D(front,elev,3.55*(1.-detail)).rgb;
     vec2 uv=vec2(.73+ray.x*.48+elev.x*.11,.48+ray.y*.54+elev.y*.12);
     uv.x=abs(fract(uv.x*.5+.5)*2.-1.);
     vec3 lights=texture2D(city,uv,1.3).rgb;
     float side=pow(1.-abs(ray.z),3.);
     float reflection=.12+.33*side;
     float stripe=exp(-abs(fract((uv.x+.14*uv.y)*11.)-.17)*67.);
     vec3 reflections=lights*lights*vec3(.47,.8,1.1)+stripe*vec3(.14,.28,.59);
     float passing=1.-smoothstep(12.,173.,d);
     float fog=smoothstep(3.,46.,d);
     float streak=exp(-abs(ray.x+.18*ray.y+.42-passing)*10.)*passing;
     vec3 tint=vec3(.07,.105,.15)+reflections*(1.9+passing)+vec3(.61,.8,1.)*streak;
     vec3 c=mix(tint,shop,smoothstep(.08,.38,wide))+reflections*.19*wide;
     float a=mix(reflection+.18*streak,1.,smoothstep(.24,.67,wide))*fog;
     if(!gl_FrontFacing)a*=.67;
     gl_FragColor=vec4(c,a);
   }`,
    { ...frame, front: { value: maps.facade }, city: { value: maps.street } },
    { transparent: true, depthWrite: false, forceSinglePass: true },
  );
  for (const [x1, y1, x2, y2] of [
    [4, 957, 1250, 1241],
    [47, 143, 1236, 399],
  ]) {
    const mesh = attach(group, plane(x2 - x1, y2 - y1), mat, (x1 + x2) / 2, up((y1 + y2) / 2), 0);
    mesh.renderOrder = 5;
  }
}
export function buildCity(maps: Textures, frame: Frame) {
  const block = new T.Group();
  const street = new T.Group();
  block.add(street);
  environment(street, maps, frame);
  // The source is an elevation, not a backdrop. Split the masonry, recessed
  // glass doors, cladding, cantilevers, fascia and channels at real depths.
  const parts: T.BufferGeometry[] = [];
  function panel(x: number, y: number, right: number, bottom: number, z: number, thick: number) {
    const w = right - x,
      h = bottom - y;
    const shape = new T.BoxGeometry(w, h, thick, Math.ceil(w / 40), Math.ceil(h / 40), Math.ceil(thick / 80));
    parts.push(shape.translate((x + right) / 2, up((y + bottom) / 2), z - thick / 2));
  }
  // Upper storey, including the rounded corner of the illuminated sign.
  panel(0, 0, 1092, 27, 6, 630);
  panel(0, 25, 1092, 146, 11, 410);
  panel(0, 141, 48, 403, 4, 315);
  const corner: T.Vector2[] = [];
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 0.5;
    corner.push(new T.Vector2(1091 + 159 * Math.sin(a), 148 - 159 * Math.cos(a)));
  }
  corner.push(new T.Vector2(1250, 364), new T.Vector2(1091, 364));
  const arch = new T.ExtrudeGeometry(new T.Shape(corner), { depth: 123, bevelEnabled: false });
  arch.rotateX(-Math.PI * 0.5).translate(0, up(148), 0);
  parts.push(arch);
  parts.push(
    arch
      .clone()
      .scale(1, 27 / 123, 1)
      .translate(0, up(27) - (up(148) * 27) / 123, -6),
  );
  panel(1234, 140, 1254, 404, 2, 350);
  panel(45, 142, 1236, 149, 10, 14);
  // The third-floor sill ends just below the floor finish at Y = 859.
  panel(0, 396, 1254, 422, 13, 420);
  for (const x of [49, 147, 271, 405, 584, 715, 852, 1002, 1138, 1168, 1205, 1237]) {
    const w = x === 584 || x === 405 ? 9 : 5;
    panel(x - w / 2, 143, x + w / 2, 400, 4, 14);
  }
  panel(407, 193, 584, 202, 3, 9);
  for (const x of [489, 503, 556]) panel(x - 1.6, 200, x + 1.6, 397, 3, 9);

  // Dark stone and recessed entrance.
  panel(0, 419, 1254, 532, 5, 280);
  panel(0, 531, 103, 808, 6, 350);
  panel(514, 531, 554, 808, 6, 200);
  panel(835, 531, 875, 808, 6, 200);
  panel(1157, 531, 1254, 808, 6, 350);
  panel(102, 531, 515, 799, -6, 9);
  panel(874, 531, 1158, 799, -6, 9);
  panel(550, 489, 838, 517, 9, 65);
  panel(551, 514, 588, 806, 5, 54);
  panel(788, 514, 836, 806, 5, 54);
  panel(588, 516, 788, 806, -25, 220);
  for (const x of [108, 220, 323, 413, 509, 878, 971, 1061, 1150]) panel(x - 2.7, 532, x + 2.7, 800, 3, 15);
  for (const x of [615, 684, 701, 780]) panel(x - 4, 588, x + 4, 796, -18, 13);
  panel(0, 794, 1254, 831, 11, 350);
  panel(0, 824, 1254, 837, 21, 250);
  // White canopy over the ground floor.
  const canopy = box(1254, 122, 55).translate(627, up(897), -5.5);
  const front = canopy.attributes.position;
  for (let i = 0; i < front.count; i++) {
    const x = front.getX(i),
      cut = Math.max(0, (up(883) - front.getY(i)) / 75);
    front.setX(i, x + cut * (72 - (x * 137) / 1254));
  }
  canopy.computeVertexNormals();
  parts.push(canopy);
  panel(0, 837, 1254, 959, -31, 410);
  panel(0, 953, 1254, 962, 6, 92);
  panel(0, 1237, 1254, 1254, 7, 790);
  for (const x of [6, 114, 221, 381, 544, 639, 735, 885, 1024, 1132, 1245]) {
    const w = x === 544 || x === 735 ? 10 : 5;
    panel(x - w / 2, 958, x + w / 2, 1240, 4, 13);
  }
  panel(545, 1006, 737, 1016, 4, 12);
  for (const x of [561, 622, 650, 721]) panel(x - 1.7, 1014, x + 1.7, 1238, 2, 12);
  const mat = surface(
    /* glsl */ `
  uniform sampler2D front;
  void main(){
    vec2 uv=world.xy/1254.;
    vec3 n=normalize(normalW);
    vec3 v=normalize(cameraPosition-world);
    vec3 photo=texture2D(front,clamp(uv,.001,.999)).rgb;
    float side=1.-abs(n.z);
    float noise=texture2D(grain,world.xz*.006+world.y*.014).x;
    float edge=pow(1.-clamp(abs(dot(n,v)),0.,1.),3.);
    vec3 bevel=vec3(.047,.054,.072)+vec3(.11,.122,.153)*(edge+noise*.17);
    bool edgeRed=world.y>1105. && world.x>475. && world.y<1225.;
    if(edgeRed)bevel+=vec3(.34,.004,.018);
    vec3 c=mix(photo,bevel,side*.88);
    c+=vec3(.19,.097,.045)*edge*.42;
    gl_FragColor=vec4(c,1.);
  }`,
    { ...frame, front: { value: maps.facade } },
  );
  const combined = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  attach(block, combined, mat);
  glassFront(block, maps, frame);
  for (const [x, y, w, h, hex, intensity] of [
    [376, 79, 286, 187, 0xff1523, 0.19],
    [595, 82, 635, 116, 0xff4942, 0.13],
    [170, 478, 162, 165, 0xff131d, 0.22],
    [643, 893, 640, 154, 0xff3627, 0.079],
    [51, 614, 123, 246, 0xffad5f, 0.14],
    [1207, 615, 123, 221, 0xffa45a, 0.16],
  ])
    radial(street, x, up(y), 30, w, h, hex, intensity);
  return { block, street };
}
