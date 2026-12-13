import * as T from "three";
import { practicals } from "./lighting";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Photographic plates retain their original framing. The repeatable PBR
// maps store colour and tangent-space normal X/Y plus roughness in blue.
export const sources = [
  "street",
  "facade",
  "lobby",
  "boardroom",
  "small",
  "large",
  "moscow",
  "walnut-color",
  "walnut-surface",
  "marble-color",
  "marble-surface",
  "powder-color",
  "powder-surface",
  "asphalt-color",
  "asphalt-surface",
] as const;
export type Textures = Record<(typeof sources)[number], T.Texture>;
export type Frame = { grain: { value: T.Texture }; seconds: { value: number } };
export const V = T.Vector3;
export const PI = Math.PI;
export const plane = (w: number, h: number, step = 100) =>
  new T.PlaneGeometry(w, h, Math.ceil(w / step), Math.ceil(h / step));
const cornerSegments = 2;
export const box = (w: number, h: number, d: number, r = 0) =>
  r
    ? new RoundedBoxGeometry(w, h, d, cornerSegments, r)
    : new T.BoxGeometry(w, h, d, Math.ceil(w / 100), Math.ceil(h / 100), Math.ceil(d / 100));
export const drum = (r: number, h: number, bottom = r, n = 44) => new T.CylinderGeometry(r, bottom, h, n);
export const bulb = (r: number) => new T.SphereGeometry(r, 28, 20);
export const hoop = (r: number, width: number, n = 76) =>
  new T.TorusGeometry(r, width, 10, n).rotateX(PI / 2);
export const vert = /* glsl */ `
  varying vec3 world, normalW;
  varying vec2 st;
  varying vec4 clipPosition;
  void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    normalW=normalize(mat3(modelMatrix)*normal);
    st=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    clipPosition=gl_Position;
  }`;
export const vars = /* glsl */ `
  varying vec3 world,normalW;
  varying vec2 st;
  varying vec4 clipPosition;
  uniform sampler2D grain;
`;
export function surface(
  fragment: string,
  uniforms: T.ShaderMaterialParameters["uniforms"],
  options: T.ShaderMaterialParameters = {},
) {
  return new T.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: vars + fragment,
    uniforms,
    side: T.DoubleSide,
    ...options,
  });
}
export function attach(group: T.Object3D, g: T.BufferGeometry, material: T.Material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(g, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}
// Stable grain and two independent bands of noise. Mipmaps also serve as a
// filtered roughness source for distant objects.
export function noiseMap() {
  let seed = 21741;
  const data = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const tex = new T.DataTexture(data, 256, 256, T.RGBAFormat);
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function finishes(images: Textures) {
  return {
    walnut: { value: images["walnut-color"] },
    timberDetail: { value: images["walnut-surface"] },
    limestone: { value: images["marble-color"] },
    marbleDetail: { value: images["marble-surface"] },
  };
}

export const materialMaps = /* glsl */ `
  uniform sampler2D walnut, timberDetail, limestone, marbleDetail;
`;

// Repeated solids share a single draw call per room. The per-vertex finish
// selects oak, brass, leather or a light source, in display-referred colors.
export const matte = 0,
  metal = 1,
  oak = 2,
  fabric = 3,
  lit = 4,
  stone = 5,
  leaf = 6,
  aluminium = 7,
  porcelain = 8,
  coffee = 9;
const solidsVert = /* glsl */ `
 attribute vec4 finish;
 varying vec3 world,norm,p;
 varying vec4 paint;
 void main(){
   paint=finish;
   world=(modelMatrix*vec4(position,1.)).xyz;
   norm=normalize(mat3(modelMatrix)*normal);
   p=position;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`;
const solidsFrag =
  practicals +
  materialMaps +
  /* glsl */ `
 varying vec3 world,norm,p;
 varying vec4 paint;
 uniform sampler2D grain;
 uniform sampler2D environment;
 uniform vec3 desk;
 uniform float cooler;
 void main(){
  vec3 n=normalize(norm);
  if(!gl_FrontFacing)n=-n;
  vec3 v=normalize(cameraPosition-world);
  vec3 refl=reflect(-v,n);
  float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
  vec3 c=paint.rgb;
  float k=paint.w;
  vec2 tex=abs(n.z)>.65?p.xy:(abs(n.y)>.65?p.xz:p.zy);
  float noise=texture2D(grain,tex*.0091).r-.5;
  float key=clamp(dot(n,normalize(vec3(-.57,.79,.51))),0.,1.);
  float rim=max(0.,dot(n,normalize(vec3(.77,.37,-.91))));
  float reflection=pow(max(0.,dot(refl,normalize(vec3(-.58,.65,-.4)))),18.);
  vec3 color=c*vec3(1.,.945,.907)*(.60+.55*key+.21*rim+.17*max(n.y,0.));
  color+=vec3(.85,.68,.49)*(.04*edge+.055*reflection);
  color+=mix(vec3(.99,.31,.16),vec3(.16,.36,.91),cooler)*rim*.065;
  if(k>.5 && k<1.5){
    float slope=refl.x+.24*refl.z;
    float band=exp(-abs(slope+.36)*11.)+exp(-abs(slope-.69)*17.);
    float tile=pow(.5+.5*cos(refl.y*13.+refl.z*4.3),7.);
    color=c*(.53+.47*key+.31*rim+.54*edge+.44*tile)+vec3(1.,.86,.68)*(.62*band+.31*reflection+.17*edge);
    color+=vec3(.24,.50,.92)*cooler*exp(-abs(refl.x+.83)*11.)*.5;
    color+=noise*.04;
  }
  if(k>1.5 && k<2.5){
    vec2 uv=tex/154.;
    vec3 inlay=texture2D(walnut,uv).rgb;
    vec3 grainW=texture2D(timberDetail,uv).rgb;
    color*=mix(vec3(1.),inlay*vec3(2.07,2.77,3.54),.68);
    color+=vec3(.73,.56,.45)*(grainW.b*.012+max(.0,grainW.x-.5)*.24);
    float lines=texture2D(grain,vec2(tex.x*.0012,tex.y*.019+sin(tex.x*.034)*.003)).g;
    float bands=texture2D(grain,tex*vec2(.00016,.0062)).b;
    color*=.92+lines*.10+bands*.11+noise*.048;
    color+=vec3(.94,.73,.60)*edge*.14;
  }
  if(k>2.5&&k<3.5)color=color*(1.+noise*.086)+edge*vec3(.09,.065,.044);
  if(k>3.5&&k<4.5){gl_FragColor=vec4(c,1.);return;}
  if(k>4.5&&k<5.5){
    float striation=texture2D(grain,tex*vec2(.00063,.0022)).b;
    float pores=texture2D(grain,tex*.033).r;
    vec2 uv=tex/351.;
    color*=.55+.44*texture2D(limestone,uv).g+striation*.083+pores*.055+noise*.083;
    color+=vec3(.3,.27,.25)*abs(texture2D(marbleDetail,uv).r-.5);
    color+=vec3(.94,.75,.49)*edge*.26;
  }
  if(k>5.5&&k<6.5){
    float gloss=pow(max(0.,dot(refl,normalize(vec3(.44,.8,.42)))),12.);
    color*=.65+.37*max(n.y,0.)+.13*noise;
    color+=vec3(.97,.81,.45)*(.075*edge+.32*gloss);
  }
  if(k>6.5){
    vec2 uv=vec2(.5,.46)+refl.xy*vec2(.45,.44);
    vec3 studio=relight(texture2D(environment,uv,2.7).rgb,uv,cooler);
    float glint=pow(max(.0,dot(refl,normalize(vec3(-.84,.4,.25)))),28.)
      +pow(max(.0,dot(refl,normalize(vec3(.58,.69,-.42)))),41.);
    float panel=pow(max(0.,1.-abs(refl.x+.17*refl.y+.46)),26.);
    if(k<7.5){
      // Satin laptop lid with a brushed finish and a softbox reflection.
      float sweep=smoothstep(-.86,.42,refl.x+refl.y*.76);
      float satin=texture2D(grain,tex*vec2(.0006,.17)).b;
      // Only the rounded bevel catches a hard strip of light. Using the
      // vertical normal here keeps both flat faces satin at every yaw.
      float lip=smoothstep(.22,.62,abs(n.y))*(1.-smoothstep(.88,1.,abs(n.y)));
      color=c*(.445+.48*sweep+.27*edge+.053*satin)+noise*.017;
      vec3 source=mix(leftTint(cooler),rightTint(cooler),cooler);
      float streak=exp(-abs(refl.x+refl.y*.46-mix(.75,-.72,cooler))*8.);
      color+=source*(.129*streak+.10*lip);
      color+=studio*vec3(.17,.14,.12)+.25*lip*(.5+studio)+panel*.09;
      color+=mix(vec3(.94,.56,.44),vec3(.27,.39,.55),cooler)*exp(-abs(refl.x+.22)*6.)*.36;
      color+=vec3(.32,.276,.23)*pow(max(.0,refl.z),10.);
    }else if(k<8.5){
      float reflectionWeight=.049+.346*edge;
      float height=p.y-desk.y;
      float occlusion=.65+.35*smoothstep(.84,3.8,height);
      float litSide=max(0.,dot(n,normalize(vec3(-.7,.26,.4))));
      color=c*vec3(1.,.945,.89)*(.48+.25*litSide+.24*key+.14*rim+.27*n.y);
      color*=occlusion;
      color+=studio*reflectionWeight+vec3(1.,.91,.76)*(.53*glint+.35*panel);
      color+=.26*pow(max(0.,n.y),5.)*smoothstep(6.7,7.8,height);
      if(height<1.){
        float rad=length(vec2(p.x-desk.x-mix(43.,-43.,cooler),p.z+414.));
        float bottom=.32+.68*smoothstep(2.94,5.75,rad);
        color*=bottom*(.53+.47*smoothstep(.15,.83,height));
        color+=vec3(.89,.75,.66)*.34*smoothstep(6.6,7.23,rad)*smoothstep(.76,.92,height);
      }
    }else{
      // Meniscus, interrupted crema and soft ceiling reflections.
      vec2 uv0=vec2(p.x-desk.x-mix(43.,-43.,cooler),p.z+414.);
      float rad=length(uv0);
      vec2 eddy=texture2D(grain,uv0*.0032).rg-.5;
      vec2 swirl=uv0+eddy*.41;
      float bubbles=texture2D(grain,swirl*.042).r;
      float ring=smoothstep(2.84,3.57,rad+eddy.x*.82+bubbles*.23);
      float crema=ring*(.67+.31*eddy.y)+.65*smoothstep(.57,.98,bubbles)*smoothstep(2.51,3.51,rad);
      vec3 coffee=vec3(.092,.042,.026)*(.83+.38*bubbles);
      color=mix(coffee,vec3(.75,.444,.229),min(1.,crema));
      float ripple=uv0.x+.31*uv0.y+eddy.g*.24;
      float strip=exp(-abs(ripple+1.85)*4.3)+.46*exp(-abs(ripple+1.06)*11.);
      color+=studio*.29+vec3(.72,.74,.81)*strip*.35;
      color+=vec3(.56,.42,.29)*exp(-abs(rad-3.68)*11.);
      color*=1.-.33*smoothstep(3.5,3.79,rad);

    }
  }
  if(desk.y>0.){
    float ground=.64+.36*smoothstep(-.7,14.,p.y);
    color*=ground;
    vec3 loc=p-desk;
    float gloss=k>8.5?.25:(k>6.5?.69:(k>.5&&k<1.5?.95:.23));
    vec3 glint=bounce(loc,n,refl,cooler,gloss);
    float diffuse=k>2.5&&k<3.5?.59:.88;
    float china=k>7.5?mix(.24,1.,smoothstep(.57,3.81,loc.y)):.91;
    color+=glint*(.392+diffuse*edge+.067*key)*china*(k>8.5?.155:1.);
    float blanket=smoothstep(.15,4.,abs(loc.y));
    float face=1.-smoothstep(.0,31.,length(loc.xz*vec2(.69,1.)));
    color*=1.-(1.-blanket)*face*.43;
    if(k>2.5&&k<3.5&&abs(loc.x)<28.&&loc.z<0.&&loc.z>-42.){
      // Soft shadow from the sitter onto the backrest and upholstered arms.
      float distanceToEdge=abs(loc.x)-22.;
      color*=.48+.52*smoothstep(-1.,7.,distanceToEdge);
      color+=mix(leftTint(cooler),rightTint(cooler),step(0.,loc.x))*.15*pow(abs(n.x),3.);
    }
    color*=1.-.41*(1.-smoothstep(0.,60.,length(vec3(loc.x*.34,loc.y,loc.z*.65))))*step(loc.y,-1.);
  }
  gl_FragColor=vec4(color,1.);
 }`;

// RoundedBoxGeometry expands a BoxGeometry grid into triangle soup for its
// per-face UVs. These solid finishes use world coordinates instead. Reuse
// the original face grid without welding edges or changing the normals.
const gridSize = 2 * cornerSegments + 1;
const roundedGrid = new T.BoxGeometry(1, 1, 1, gridSize, gridSize, gridSize);
const gridIndex = roundedGrid.index!;
const corners = new Uint16Array(roundedGrid.attributes.position.count);
for (let i = 0; i < gridIndex.count; i++) corners[gridIndex.getX(i)] = i;
function indexSolid(part: T.BufferGeometry) {
  part.deleteAttribute("uv");
  if (part.index) return;
  const count = part.attributes.position.count;
  if (part instanceof RoundedBoxGeometry && count === gridIndex.count) {
    for (const name of ["position", "normal"]) {
      const expanded = part.getAttribute(name);
      const packed = new T.BufferAttribute(new Float32Array(corners.length * 3), 3);
      for (let i = 0; i < corners.length; i++) {
        const j = corners[i];
        packed.setXYZ(i, expanded.getX(j), expanded.getY(j), expanded.getZ(j));
      }
      part.setAttribute(name, packed);
    }
    part.setIndex(gridIndex);
  } else {
    part.setIndex(Array.from({ length: count }, (_, i) => i));
  }
}

export class Solids {
  private parts: T.BufferGeometry[] = [];
  add(part: T.BufferGeometry, x: number, y: number, z: number, hex: number, finish = matte) {
    indexSolid(part);
    part.translate(x, y, z);
    const color = new T.Color(hex).convertLinearToSRGB();
    const count = part.getAttribute("position").count;
    const attr = new T.BufferAttribute(new Float32Array(count * 4), 4);
    for (let i = 0; i < count; i++) attr.setXYZW(i, color.r, color.g, color.b, finish);
    part.setAttribute("finish", attr);
    this.parts.push(part);
  }
  finish(group: T.Object3D, frame: Frame, images: Textures, desk: T.Vector3, cool: boolean) {
    if (!this.parts.length) return;
    const geometry = mergeGeometries(this.parts);
    this.parts.length = 0;
    const material = new T.ShaderMaterial({
      uniforms: {
        ...frame,
        ...finishes(images),
        environment: { value: cool ? images.boardroom : images.lobby },
        desk: { value: desk },
        cooler: { value: +cool },
      },
      vertexShader: solidsVert,
      fragmentShader: solidsFrag,
      side: T.DoubleSide,
    });
    attach(group, geometry, material);
  }
}

export function radial(
  group: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  hex: number,
  strength: number,
  flat = false,
) {
  const mat = surface(
    /* glsl */ `
  uniform vec3 tint;
  uniform float strength;
  void main(){
    float r=length(st-.5)*2.;
    float light=exp(-5.*r*r)*.64+.36*exp(-20.*r*r);
    gl_FragColor=vec4(tint,light*strength);
  }`,
    { tint: { value: new T.Color(hex).convertLinearToSRGB() }, strength: { value: strength } },
    {
      transparent: true,
      blending: flat ? T.NormalBlending : T.AdditiveBlending,
      depthWrite: false,
      forceSinglePass: true,
    },
  );
  const mesh = attach(group, plane(w, h), mat, x, y, z);
  if (flat) mesh.rotation.x = -PI / 2;
  mesh.renderOrder = flat ? 1 : 2;
  return mesh;
}
