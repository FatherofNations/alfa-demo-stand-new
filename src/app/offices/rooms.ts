import * as T from "three";
import { bay, deskView, rooms, backdrop, laptopPlacement } from "./path";
import { portraitGeometry } from "./portrait";
import { coffeeLevel, cupX, coffeeZ } from "./coffee";
import { practicals } from "./lighting";
import { suite, type Suite } from "./mirrors";
import { spruce } from "./spruce";
import {
  attach,
  box,
  bulb,
  drum,
  fabric,
  finishes,
  materialMaps,
  hoop,
  leaf,
  lit,
  matte,
  metal,
  oak,
  PI,
  plane,
  radial,
  Solids,
  stone,
  porcelain,
  coffee,
  aluminium,
  surface,
  V,
  type Frame,
  type Textures,
} from "./studio";

type Room = keyof typeof rooms;
const { table, chairZ } = deskView;

const roomBounds = (id: Room) => (id === "small" ? [bay(0), bay(4)] : [bay(6), bay(10)]);

function interior(group: Suite, kind: Room, images: Textures, frame: Frame) {
  const { x, height, floor } = rooms[kind],
    upper = kind === "large";
  const [left, right] = roomBounds(kind);
  const mid = (left + right) * 0.5;
  const { rear } = backdrop;
  const uniforms = {
    ...frame,
    ...finishes(images),
    ...group.reflections,
    back: { value: upper ? images.boardroom : images.lobby },
    skyline: { value: images.street },
    center: { value: new V(x, floor, rear) },
    upper: { value: +upper },
    eye: { value: new T.Vector2(deskView.eye, deskView.z) },
    projection: { value: new V(...backdrop[kind], backdrop.field) },
  };
  // Continue the photographed interior in perspective along the walls.
  // Project from the original desk view, independent of the moving eye.
  const ambience =
    practicals +
    materialMaps +
    /* glsl */ `
    uniform sampler2D back;
    uniform sampler2D skyline;
    uniform vec3 center;
    uniform vec2 eye;
    uniform vec3 projection;
    uniform float upper;
    vec2 photograph(vec3 room){
      vec2 xy=vec2(room.x*.5625,room.y-eye.x);
      return projection.xy+xy/(max(102.,eye.y-room.z)*projection.z);
    }
    vec3 studio(vec2 uv,float blur){
      vec2 outside=uv-clamp(uv,.0,1.);
      vec2 extended=1.-abs(mod(uv,2.)-1.);
      vec3 color=texture2D(back,extended,blur+smoothstep(.0,.11,length(outside))*3.).rgb;
      return relight(color,extended,upper)*(1.-smoothstep(.0,.13,length(outside))*.76);
    }
  `;
  const wall = surface(
    ambience +
      /* glsl */ `
    void main(){
      vec3 room=world-vec3(center.xy,0.);
      vec2 uv=photograph(room);
      float focus=1.-smoothstep(-295.,36.,cameraPosition.z);
      vec3 color=studio(uv,.29*focus);
      float luma=dot(color,vec3(.22,.62,.16));
      vec3 haze=studio(uv,3.2);
      color+=max(haze-vec3(.56),0.)*(.22+.13*focus);
      color*=.902+.10*smoothstep(.0,.45,luma);
      float shade=smoothstep(.0,42.,room.y)*smoothstep(.0,34.,290.-room.y);
      color*=.83+.17*shade;
      color*=1.-.048*focus;
      color*=mix(vec3(1.,.992,.98),vec3(.895,.956,1.05),upper);
      gl_FragColor=vec4(color,1.);
    }`,
    uniforms,
  );
  attach(group, plane(right - left, height, 40), wall, mid, height * 0.5, rear);
  for (const a of [left, right]) {
    attach(group, plane(-rear - 580, height, 32), wall, a, height * 0.5, (rear - 580) * 0.5).rotation.y =
      PI / 2;
  }
  // Narrow, indirectly lit timber and travertine panels on the side walls.
  // Both bays share one finish, lit from the ceiling and the window reveals.
  const lining = surface(
    ambience +
      /* glsl */ `
    void main(){
      vec2 p=vec2(-world.z,world.y-center.y);
      vec3 v=normalize(cameraPosition-world);
      float band=mod(p.x+8.,97.);
      float edge=min(band,97.-band);
      float oak=step(198.,p.x)*step(p.x,388.);
      float panel=abs(band-48.5);
      vec3 fiber=texture2D(grain,p*vec2(.042,.0009)).rgb-.5;
      float veins=texture2D(grain,p*vec2(.00039,.0051)+fiber.xy*.009).b;
      float pores=texture2D(grain,p*.028).r-.5;
      vec3 marble=mix(vec3(.39,.303,.256),vec3(.241,.204,.188),upper);
      marble*=.48+.65*texture2D(limestone,p/374.).g+veins*.18+.096*pores;
      vec3 wood=mix(vec3(.306,.174,.104),vec3(.241,.132,.096),upper);
      wood*=.476+1.41*texture2D(walnut,p/155.).g+.11*fiber.g+.047*sin(p.x*1.18)+.023*pores;
      vec3 c=mix(marble,wood,oak);
      float falloff=290.-p.y;
      float cone=exp(-falloff*.0095)*exp(-pow(panel/(13.+falloff*.35),2.));
      float top=exp(-abs(falloff-7.)*.048);
      float base=exp(-abs(p.y-8.)*.078);
      vec3 led=vec3(1.,.693,.414);
      c*=.81+.77*cone+.19*top+.27*base;
      c+=led*(.104*cone+.279*top+.134*base);
      c*=.58+.42*smoothstep(.0,1.7,edge);
      c=mix(c,vec3(.12,.106,.091),1.-smoothstep(4.,6.,p.y));
      float fresnel=pow(1.-abs(v.x),3.);
      vec3 bounce=studio(vec2(.54-.45*v.z,.46+.48*v.y),3.7);
      c=mix(c,bounce,.10+.23*fresnel);
      gl_FragColor=vec4(c,1.);
    }`,
    uniforms,
  );
  for (const limit of [left + 5.7, right - 5.7]) {
    attach(group, plane(580, height), lining, limit, height * 0.5, -290).rotation.y = PI / 2;
  }
  // A real floor and ceiling, with the back wall reflected about each plane.
  const finish = surface(
    ambience +
      /* glsl */ `
    uniform sampler2D tiles;
    uniform vec2 strength;
    void main(){
      vec3 room=world-vec3(center.xy,0.);
      vec3 v=normalize(cameraPosition-world);
      vec3 r=reflect(-v,vec3(0.,1.,0.));
      vec2 p=room.xz;
      vec3 grain1=texture2D(grain,p*.005).rgb-.5;
      vec3 grain2=texture2D(grain,p*.037).rgb-.5;
      vec2 tile=fract((p+vec2(8.,0.))/86.);
      vec2 stoneUV=p/344.;
      vec3 stone=texture2D(limestone,stoneUV).rgb;
      vec3 detail=texture2D(marbleDetail,stoneUV).rgb;
      vec2 joint=min(tile,1.-tile);
      float seal=smoothstep(.0,.007,min(joint.x,joint.y));
      float sideLight=exp(-abs(abs(p.x)-203.)*.018);
      float depth=max(.0,(room.z-center.z)/max(.01,-r.z));
      vec3 projected=room+r*depth;
      vec2 reflected=photograph(projected)+grain1.xy*.003+grain2.xy*.0011+(detail.rg-.5)*.069;
      vec3 gloss=studio(reflected,1.14+detail.b*1.9+grain1.g*.55);
      // The window return, fins and desk intercept reflections of the
      // back wall. Fade reflected objects with roughness and distance.
      float rz=max(.041,-r.z);
      float sideDepth=(room.z+562.)/rz;
      vec2 sideHit=room.xy+r.xy*sideDepth;
      float corner=smoothstep(208.,235.,sideHit.x)*smoothstep(.0,24.,sideDepth)*upper;
      vec2 skyUV=vec2(.831+.086*(sideHit.x-296.)/156.,.69+sideHit.y*.00084);
      vec3 night=texture2D(skyline,skyUV+grain1.xy*.006,2.1).rgb;
      gloss=mix(gloss,night*vec3(.69,.78,.89)+vec3(.028,.052,.098),corner);
      float deskDepth=(room.z+367.5)/rz;
      vec2 hit=room.xy+r.xy*deskDepth+grain1.xy*2.7;
      float penumbra=3.+.08*max(0.,deskDepth);
      float mirror=(1.-smoothstep(80.-penumbra,80.+penumbra,abs(hit.x)))*
        (1.-smoothstep(55.-penumbra,55.+penumbra,hit.y))*smoothstep(-2.,1.,deskDepth);
      vec3 legs=mix(vec3(.32,.147,.079),vec3(.142,.088,.061),upper)*(.87+.16*cos(hit.x*1.63));
      gloss=mix(gloss,legs,mirror*.93);
      if(strength.y>.0&&room.y<1.){
        vec2 uv=clipPosition.xy/clipPosition.w*vec2(.5,-.5)+.5;
        uv+=vec2(.79,1.)*((detail.xy-.5)*.021+grain1.xy*.0024);
        vec3 image=textureLod(tiles,uv,.46+detail.b*1.41).rgb;
        gloss=mix(gloss,image,strength.y*.91);
      }
      vec3 skylight=vec3(.29,.32,.4);
      vec3 marble=mix(vec3(.56,.416,.31),vec3(.202,.174,.159),upper);
      float vein=texture2D(grain,p*vec2(.00018,.00045)+grain1.xy*.003).b;
      marble*=vec3(1.43,1.57,1.94)*stone;
      vec3 ground=mix(marble,gloss,.28+.44*pow(1.-abs(v.y),3.));
      ground+=bounce(room-vec3(0.,59.,-445.),vec3(0.,1.,0.),r,upper,.44);
      ground*=.96+.12*grain1.x+.067*grain2.g+.12*vein;
      ground*=.935+.065*seal;
      ground+=vec3(.76,.42,.18)*sideLight*.18;
      ground+=skylight*exp(-abs(p.y)*.006)*.37;
      vec2 deskShadow=(p-vec2(0.,-403.))/vec2(107.,71.);
      vec2 base=max(abs(p-vec2(0.,-398.))-vec2(74.5,28.),.0);
      float occlusion=exp(-length(base)*.189)*.71+.21*exp(-length(base)*.049);
      ground*=1.-.48*exp(-dot(deskShadow,deskShadow)*1.14);
      ground*=1.-occlusion;
      float lightPool=length((p-vec2(-140.,-165.))*vec2(.0078,.0098));
      ground+=vec3(.134,.075,.026)*(1.-upper)*exp(-lightPool*lightPool*1.73);
      vec2 pattern=p*vec2(.004,.0002);
      float line=texture2D(grain,pattern).g;
      vec3 ceiling=mix(vec3(.337,.211,.144),vec3(.165,.144,.139),upper)*(.87+line*.19+grain2.b*.076);
      ceiling*=.48+texture2D(walnut,p/176.).g*1.45;
      vec2 stripes=vec2(mod(p.x+60.,120.)-60.,mod(p.y+96.,142.)-71.);
      ceiling+=vec3(1.,.65,.32)*exp(-length(stripes)*.071)*.68;
      float cornice=exp(-abs(length((p-vec2(0.,-283.))/vec2(1.34,1.))-146.)*.063);
      ceiling+=vec3(.86,.56,.27)*cornice*.6;
      float edge=.74+.26*smoothstep(0.,80.,room.z-center.z);
      vec3 c=mix(ground,ceiling,step(145.,room.y))*edge;
      float jointWeight=1.-smoothstep(.0,238.,room.z-center.z);
      c=mix(c,studio(photograph(room),.34)*.805,jointWeight*(1.-step(145.,room.y)));
      gl_FragColor=vec4(c,1.);
    }`,
    uniforms,
  );
  for (const y of [0, height]) {
    attach(group, plane(right - left, -rear, 32), finish, mid, y, rear * 0.5).rotation.x = -PI * 0.5;
  }
}

function seat(group: T.Group, images: Textures, kind: Room) {
  const { x } = rooms[kind];
  const geo = portraitGeometry(kind, deskView);
  // Keep the entire alpha channel. Nearly transparent edge pixels are
  // blended too, but should not pull the background into focus through
  // tiny compression artefacts in the otherwise transparent WebPs.
  for (const soft of [false, true]) {
    const person = surface(
      /* glsl */ `
        uniform sampler2D face;
        uniform float fringe;
        void main(){
          vec4 photo=texture2D(face,st);
          if(photo.a==.0 || (photo.a<.14)!=(fringe>.5))discard;
          gl_FragColor=photo;
        }`,
      { face: { value: images[kind] }, fringe: { value: +soft } },
      { transparent: true, depthWrite: !soft, forceSinglePass: true },
    );
    const subject = attach(group, geo, person, x, 0, chairZ);
    subject.name = (soft ? "fringe-" : "portrait-") + kind;
    subject.renderOrder = soft ? 4 : 3;
  }
}

// PaintMe outline from public/svg/assistant/hdr-logo-a.svg at 24 × 24.
function emblem() {
  const a = new T.Shape();
  a.moveTo(12.1027, 2.00018);
  a.bezierCurveTo(13.5874, 2.00018, 14.0209, 2.88295, 14.3966, 4.00018);
  for (const [x, y] of [
    [18.2843, 15.5568],
    [15.4084, 15.5568],
    [14.5343, 12.8097],
    [9.32925, 12.8097],
    [8.38687, 15.5568],
    [5.68179, 15.5568],
    [9.76187, 4.00018],
  ])
    a.lineTo(x, y);
  a.bezierCurveTo(10.1576, 2.87943, 10.6182, 2.00029, 12.1027, 2.00018);
  const hole = new T.Path();
  hole.moveTo(10.1134, 10.4885);
  hole.lineTo(13.7785, 10.4885);
  hole.lineTo(12.0314, 5.01092);
  hole.lineTo(11.963, 5.01092);
  a.holes.push(hole);
  const dash = new T.Shape();
  dash.moveTo(18.5929, 22.0002);
  dash.lineTo(5.40738, 22.0002);
  dash.lineTo(5.40738, 19.2697);
  dash.lineTo(18.5929, 19.2697);
  return new T.ShapeGeometry([a, dash]).translate(-12, -12, 0).scale(0.245, -0.245, 1);
}

// A horizontal worktop receives the arm reflection and the contact shadows
// of the actual objects, including when the camera pulls back to the window.
function worktop(
  group: Suite,
  kind: Room,
  images: Textures,
  frame: Frame,
  computer: T.Vector3,
  cup: T.Vector2,
  diary: T.Vector2,
) {
  const upper = kind === "large",
    { x, floor } = rooms[kind];
  const material = surface(
    practicals +
      materialMaps +
      /* glsl */ `
    uniform vec3 seat,computer;
    uniform vec2 cup,diary;
    uniform sampler2D environment,desktop;
    uniform vec2 strength;
    uniform float upper;
    float boxShadow(vec2 p,vec2 size,float angle,float softness){
      float a=sin(angle),b=cos(angle);
      vec2 q=abs(mat2(b,-a,a,b)*p)-size;
      return exp(-length(max(q,0.))/softness);
    }
    void main(){
      vec3 v=normalize(cameraPosition-world);
      vec3 r=reflect(-v,vec3(0.,1.,0.));
      vec2 p=world.xz-seat.xz;
      vec3 grains=texture2D(grain,p*vec2(.009,.058)).rgb-.5;
      float pores=texture2D(grain,p*.041).r-.5;
      // A single slab of limestone, or walnut running along the desk.
      vec2 stoneUV=vec2(.488,.953)+p*vec2(.00142,-.00140);
      vec2 woodUV=vec2(.18,.533)+p.yx*vec2(.00605,.00492);
      vec3 stoneColor=texture2D(limestone,stoneUV).rgb*vec3(.976,.953,.964);
      vec3 timber=texture2D(walnut,woodUV).rgb*vec3(.695,.619,.605);
      vec3 relief=mix(texture2D(marbleDetail,stoneUV).rgb,texture2D(timberDetail,woodUV).grb,upper);
      vec2 slope=(relief.rg-.5)*mix(.26,.17,upper)+grains.xy*.0028;
      vec3 n=normalize(vec3(slope.x,1.,slope.y));
      r=reflect(-v,n);
      vec3 color=mix(stoneColor,timber,upper);
      color*=.843+.091*cos(p.x*.047)+.172*smoothstep(0.,96.,p.y)+pores*.026;
      vec2 env=vec2(mix(.544,.452,upper),.53)+r.xy*vec2(.52,.67)+grains.xy*.0038;
      vec3 reflection=relight(texture2D(environment,env,2.6+relief.b*2.15).rgb,env,upper);
      float spec=.072+.235*pow(1.-abs(dot(n,v)),3.);
      color=mix(color,reflection,spec*(1.-strength.x*.86));
      color+=bounce(vec3(p.x,0.,p.y),n,r,upper,.46)*mix(.481,.887,upper);
      // The bottom of each portrait touches the same plane, with the wrists
      // closer to the glass than the back of the chair.
      float z=mix(12.,.0,upper);
      float elbow=max(0.,abs(p.x)-18.);
      float contact=z-(1.-upper)*(.267*abs(p.x)+.049*elbow*elbow);
      float under=exp(-abs(p.y-contact)*.65)*(1.-smoothstep(22.,28.,abs(p.x)));
      float soft=exp(-pow(abs(p.x)*.031,4.)-pow(abs(p.y-contact)*.099,2.));

      vec2 a=world.xz-computer.xy,b=world.xz-cup,d=world.xz-diary;
      float orientation=mix(-1.,1.,upper);
      if(strength.x>.0){
        vec2 screen=clipPosition.xy/clipPosition.w*vec2(.5,-.5)+.5;
        vec2 uv=screen+slope*vec2(.078,.149);
        float blur=.42+1.65*relief.b+1.23*smoothstep(8.,56.,p.y);
        vec3 image=textureLod(desktop,uv,blur).rgb;
        float glossy=(.133+.399*pow(1.-abs(n.y*v.y),3.))*(1.-.26*upper);
        color=mix(color,image,glossy*strength.x);
      }
      float shadows=.39*boxShadow(a,vec2(16.8,10.),-computer.z,2.1);
      shadows+=.23*boxShadow(a+vec2(.0,1.3),vec2(17.,8.),-computer.z,6.);
      shadows+=.57*boxShadow(d,vec2(9.,11.5),-.24*orientation,1.25);
      shadows+=.18*boxShadow(d-vec2(1.,.0),vec2(8.,11.),-.24*orientation,4.);
      shadows+=.50*exp(-max(0.,length(b)-6.4)*.69)+.25*exp(-max(.0,length(b-vec2(2.,1.))-6.)*.193);
      shadows+=.21*exp(-max(.0,length(b-vec2(2.9,1.)) - 3.9)*.13);
      color*=1.-min(.86,shadows+.44*under+.22*soft);
      color+=mix(vec3(.097,.058,.025),vec3(.033,.06,.113),upper)*exp(-abs(p.x-28.)*.081)*smoothstep(8.,80.,p.y);
      gl_FragColor=vec4(color,1.);
    }`,
    {
      ...frame,
      ...finishes(images),
      ...group.reflections,
      seat: { value: new V(x, table + floor, chairZ) },
      computer: { value: computer },
      cup: { value: cup },
      diary: { value: diary },
      upper: { value: +upper },
      environment: { value: upper ? images.boardroom : images.lobby },
    },
  );
  attach(group, plane(188, 95, 16), material, x, table + 0.055, -398).rotation.x = -PI * 0.5;
}

// Props are placed in centimetre-like world units on the same table as
// the subject. Wide highlights and contact patches are bounded to the desk.
function workspace(group: Suite, set: Solids, kind: Room, images: Textures, frame: Frame) {
  const { x } = rooms[kind],
    upper = kind === "large";
  const z = -398,
    side = upper ? 1 : -1;
  const top = upper ? 0x503428 : 0xb19a84;
  const finish = upper ? oak : stone;
  set.add(box(193, 5, 100, 2.45), x, table - 2.5, z, top, finish);

  set.add(box(188, 1.3, 88, 0.58), x, table - 5.25, z, 0x806041, metal);
  set.add(box(161, 49, 61, 7), x, table * 0.5, z, 0x553727, oak);
  for (let i = -19; i <= 19; i++) {
    set.add(box(2.6, 45, 2.8, 0.47), x + i * 3.84, 29, z + 30.2, upper ? 0x3b302b : 0x744829, oak);
  }
  set.add(box(149, 6, 56, 2), x, 3, z, 0x211c1a, metal);
  radial(group, x, 0.12, z, 328, 158, 0x100b09, 0.76, true);
  // Backrest and armrests.
  set.add(box(55, 56, 12, 5.9), x, 65, chairZ - 12, upper ? 0x242529 : 0x6a141c, fabric);
  set.add(box(50, 22, 10, 5), x, 56, chairZ - 6, upper ? 0x10141b : 0x490d10, fabric);
  set.add(box(61, 12, 48, 5), x, 39, chairZ - 3, 0x362625, fabric);
  for (const dir of [-1, 1])
    set.add(box(8, 26, 34, 3.8), x + dir * 31, 41, chairZ - 6, upper ? 0x1e1d23 : 0x931621, fabric);

  // Aluminium laptop with a dark hinge, keyboard and inset enamel mark.
  const device = laptopPlacement(kind);

  function laptop(
    g: T.BufferGeometry,
    dx: number,
    dy: number,
    dz: number,
    color: number,
    surfaceType = metal,
  ) {
    g.translate(dx, dy, dz).rotateY(device.yaw);
    set.add(g, device.x, table, device.z, color, surfaceType);
  }
  laptop(box(34, 0.99, 21, 0.44), 0, 0.55, device.baseZ, upper ? 0x34383d : 0x97928c, aluminium);
  // The keyboard is now visible from the window. Keep the keys in the
  // same room batch as the case, with a wider space bar on the near row.
  laptop(box(28.8, 0.12, 10.55, 0.05), 0, 1.07, -3.48, 0x0b0b0e, matte);
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 15;) {
      const span = row === 5 && col === 5 ? 5 : 1;
      laptop(
        box(1.9 * span - 0.2, 0.15, 1.49),
        (col + span / 2 - 7.5) * 1.9,
        1.19,
        0.82 - row * 1.72,
        0x28282a,
        matte,
      );
      col += span;
    }
  }
  laptop(box(12.1, 0.08, 6.9, 0.03), 0, 1.06, -13.03, upper ? 0x16181d : 0x555556, matte);
  laptop(box(11.9, 0.08, 6.7, 0.03), 0, 1.09, -13.03, upper ? 0x34363b : 0x999995, matte);
  laptop(box(32, 0.82, 1, 0.32), 0, 1.05, 3, 0x252326);
  laptop(box(34, 21, 0.71, 0.34).rotateX(0.16), 0, 11.44, 4.7, upper ? 0x57595e : 0xa6a7a5, aluminium);
  laptop(emblem().rotateX(0.16), 0, 11.36, 5.21, upper ? 0xbec5c8 : 0x362b2c, upper ? metal : matte);
  // Rounded porcelain section with a real internal lip, a recessed drink
  // surface and a shallow foot on the saucer.
  const mx = cupX(kind),
    mz = coffeeZ;
  const china = upper ? 0x343039 : 0xf5ebde;
  function spun(profile: number[][], color: number, finish = porcelain) {
    const curve = new T.SplineCurve(profile.map(([r, y]) => new T.Vector2(r, y)));
    set.add(new T.LatheGeometry(curve.getPoints(42), 72), mx, table, mz, color, finish);
  }
  spun(
    [
      [0.01, 0.14],
      [4.4, 0.15],
      [5.3, 0.17],
      [6.9, 0.56],
      [7.38, 0.83],
      [7.31, 0.94],
      [7.06, 0.94],
      [5.2, 0.53],
      [3.3, 0.43],
      [0.01, 0.43],
    ],
    china,
  );
  spun(
    [
      [0.01, 0.43],
      [2.68, 0.44],
      [3.04, 0.59],
      [3.08, 0.94],
      [3.76, 2.1],
      [4.02, 4.6],
      [4.23, 7.56],
      [4.15, 7.79],
      [4.01, 7.78],
      [3.86, 7.6],
      [3.57, 4.2],
      [3.02, 2.1],
      [0.01, 1.3],
    ],
    china,
  );
  const handle = new T.CatmullRomCurve3(
    [
      [3.92, 6.32],
      [5.8, 6.42],
      [6.55, 5.63],
      [6.1, 3.8],
      [5.06, 2.83],
      [3.55, 2.51],
    ].map(([dx, y]) => new V(-side * dx, y, 0)),
  );
  set.add(new T.TubeGeometry(handle, 35, 0.47, 14), mx, table, mz, china, porcelain);
  set.add(drum(3.83, 0.24, 3.77, 64), mx, table + coffeeLevel - 0.12, mz, 0x401c0b, coffee);
  set.add(hoop(3.76, 0.083), mx, table + coffeeLevel + 0.02, mz, 0xc28944, coffee);
  // Leather notebook, warm page edges and a pen.
  const nx = x - side * 64,
    nz = -398;

  worktop(
    group,
    kind,
    images,
    frame,
    new V(device.contactX, device.contactZ, device.yaw),
    new T.Vector2(mx, mz),
    new T.Vector2(nx, nz),
  );
  function pad(g: T.BufferGeometry, h: number, col: number, d: number, tag = matte) {
    set.add(g.rotateY(0.24 * side), nx, table + h, nz + d, col, tag);
  }
  pad(box(19, 1.78, 24, 0.75), 0.95, upper ? 0x651518 : 0x341e17, 0, fabric);
  pad(box(18.64, 1.24, 23.58, 0.44), 0.95, 0xc0ad8e, 0);
  pad(drum(0.49, 15).rotateZ(PI / 2), 2.29, 0x252120, 3, metal);
  pad(
    drum(0.51, 1.5)
      .rotateZ(PI / 2)
      .translate(5, 0, 0),
    2.29,
    0xb38a5b,
    3,
    metal,
  );
}
function plant(set: Solids, x: number, z: number, r: number) {
  set.add(drum(21 * r, 48 * r, 18 * r), x, 24 * r, z, 0x897566, stone);
  set.add(hoop(20.8 * r, 0.54 * r), x, 48 * r, z, 0x756252, metal);
  set.add(drum(20 * r, 1.3, 20 * r), x, 48 * r, z, 0x2a2119);
  let seed = 127;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  function branch(from: T.Vector3, dir: T.Vector3, length: number, thickness: number) {
    const stem = drum(0.36 * thickness, length, thickness, 6);
    stem.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), dir));
    const center = from.clone().addScaledVector(dir, length / 2);
    set.add(stem, center.x, center.y, center.z, 0x654929);
  }
  // Tapered stems, splayed twigs and independently curved leaf blades.
  for (let i = 0; i < 5; i++) {
    const a = i * 2.41,
      length = (67 + 27 * random()) * r;
    const dir = new V(Math.cos(a) * 0.26, 1, Math.sin(a) * 0.26).normalize();
    const base = new V(x + Math.cos(a) * 5 * r, 45 * r, z + Math.sin(a) * 5 * r);
    branch(base, dir, length, 1.58 * r);
    for (let j = 0; j < 7; j++) {
      const angle = j * 2.39 + i,
        h = length * (0.4 + j * 0.096);
      const twig = base.clone().addScaledVector(dir, h);
      const tilt = 0.32 + random() * 0.72,
        len = (13 + 17 * random()) * r;
      const axis = new V(Math.sin(angle), tilt, Math.cos(angle)).normalize();
      branch(twig, axis, len, 0.54 * r);
      for (let k = 0; k < 10; k++) {
        const origin = twig.clone().addScaledVector(axis, len * (0.14 + 0.093 * k));
        const w = (2.1 + 3.7 * random()) * r,
          l = (5 + 9 * random()) * r;
        const leafGeo = new T.PlaneGeometry(w, l, 2, 4);
        const p = leafGeo.attributes.position;
        for (let m = 0; m < p.count; m++) {
          const t = leafGeo.attributes.uv.getY(m);
          const u = p.getX(m) * Math.sin(t * PI) ** 0.76;
          p.setXYZ(m, u, t * l, -0.41 * t * t * l - Math.abs(u) * 0.37);
        }
        leafGeo.computeVertexNormals();
        leafGeo
          .rotateZ((random() - 0.5) * 0.8)
          .rotateX(-1.81 + random() * 1.56)
          .rotateY(angle + k * 2.12);
        set.add(leafGeo, origin.x, origin.y, origin.z, [0x3e4b25, 0x55652d, 0x374319, 0x233015][k % 4], leaf);
      }
    }
  }
}

function seating(group: T.Group, set: Solids) {
  const px = 194,
    pz = -195;
  const color = 0x9d1520;
  set.add(box(180, 8, 52, 3), px, 7, pz, 0x5b2017);
  set.add(box(178, 2, 49), px, 4, pz, 0xffbf79, lit);
  set.add(box(183, 22, 57, 9.3), px, 18, pz, color, fabric);
  set.add(box(187, 49, 21, 9.7), px, 34, pz - 24, color, fabric);
  for (const dir of [-1, 1]) set.add(box(16, 39, 58, 7.8), px + dir * 86, 28, pz, color, fabric);
  for (const i of [-1, 0, 1]) {
    set.add(box(52, 12, 43, 5.7), px + i * 52, 31, pz + 7, 0xa21c21, fabric);
    set.add(box(52, 28, 12, 5.9).rotateX(-0.205), px + i * 52, 47, pz - 9, 0x95151b, fabric);
  }
  set.add(drum(32, 25, 30), px, 13, pz + 82, 0x997c65, stone);
  set.add(drum(33, 2), px, 26, pz + 82, 0xc3ac93, stone);
  set.add(drum(6, 1), px, 28, pz + 82, 0x71351b, metal);
  set.add(bulb(3.9), px, 31, pz + 82, 0xffbd69, lit);
  const lamp = px + 116;
  set.add(drum(2, 61), lamp, 31, pz, 0x92704b, metal);
  set.add(drum(15, 2), lamp, 1, pz, 0x674831, metal);
  set.add(bulb(13), lamp, 68, pz, 0xffefd1, lit);
  radial(group, lamp, 68, pz + 15, 141, 141, 0xffaa52, 0.67);
  radial(group, px, 6, pz + 37, 270, 24, 0xff9543, 0.45);
  for (const [a, z, w, d] of [
    [px, pz, 351, 153],
    [lamp, pz, 80, 54],
    [px, pz + 82, 152, 127],
  ]) {
    radial(group, a, 0.25, z, w, d, 0x140807, 0.88, true);
  }
}
function meeting(group: T.Group, set: Solids, deskX: number) {
  const x = deskX + 243,
    z = -210;
  // Additional places at the boardroom table and leather chairs.
  set.add(box(154, 4, 91, 1.9), x, 60, z, 0x584033, oak);
  set.add(box(144, 1, 79), x, 57.7, z, 0x9b8062, metal);
  for (const s of [-1, 1]) {
    set.add(drum(16, 58, 18), x + 44 * s, 29, z, 0x392c24, metal);
    for (const dir of [-1, 1]) {
      const px = x + s * 38,
        pz = z + dir * 56;
      set.add(box(54, 9, 47, 4), px, 34, pz, 0x342d2a, fabric);
      set.add(box(55, 51, 10, 5).rotateX(0.1 * dir), px, 57, pz + dir * 22, 0x453731, fabric);
      set.add(drum(3, 31), px, 16, pz, 0x837461, metal);
      set.add(drum(18, 2), px, 2, pz, 0x5e4836, metal);
      radial(group, px, 0.2, pz, 121, 107, 0x110b09, 0.77, true);
    }
  }
  set.add(box(18, 2, 27, 0.9).rotateY(-0.1), x + 42, 63, z, 0x271f1e, fabric);
  set.add(drum(3, 22), x, 72, z, 0xa18b69, metal);
  set.add(bulb(9), x, 86, z, 0xffefd7, lit);
  radial(group, x, 86, z + 12, 141, 129, 0xffb76b, 0.5);
  radial(group, x, 0.25, z, 301, 172, 0x0b0907, 0.65, true);
}

function lounge(group: T.Group, set: Solids, kind: Room, images: Textures) {
  const { x, height } = rooms[kind],
    upper = kind === "large";
  const [left, right] = roomBounds(kind);
  const mid = (left + right) * 0.5;
  for (const limit of [left, right]) {
    const sign = limit > x ? 1 : -1;
    set.add(box(11, height, 8), limit, height / 2, -4, upper ? 0x2d2726 : 0x534031, oak);
    // Floor-to-ceiling fins flank each office and conceal the corners of
    // the projected back wall, leaving the view across the desk unobstructed.
    const inset = x + sign * 226;
    const length = Math.abs(limit - inset);
    const center = (limit + inset) * 0.5;
    set.add(box(length, height, 10), center, height * 0.5, -593, upper ? 0x1d1b1c : 0x372116, oak);
    for (let i = 2; i < length - 3; i += 7.8) {
      set.add(
        box(4.4, height - 4, 9, 0.7),
        inset + sign * i,
        height * 0.5,
        -584,
        upper ? 0x452920 : 0x78492b,
        oak,
      );
    }
    for (const y of [2, height - 3]) {
      set.add(box(length, 1.4, 2), center, y, -578, 0xffcd94, lit);
      radial(group, center, y, -575, length * 1.6, 66, 0xff9f46, 0.33);
    }
  }
  // A dropped beam separates the desk area from the higher lobby ceiling.
  set.add(box(right - left, 14, 33), mid, height - 7, -583, upper ? 0x342926 : 0x623b25, oak);
  set.add(box(right - left - 12, 1.6, 2), mid, height - 13, -565, 0xffdb9c, lit);
  for (const limit of [left + 7, right - 7]) {
    set.add(box(3, 1.2, 572), limit, 6, -290, 0xffd39b, lit);
    set.add(box(3, 1.6, 572), limit, height - 6, -290, 0xffd8a1, lit);
    for (let i = 1; i <= 5; i++) {
      set.add(box(3.2, height - 10, 1.15), limit, height * 0.5, 8 - i * 97, 0x96643c, metal);
    }
  }
  if (upper) {
    const material = surface(
      /* glsl */ `
      uniform sampler2D city,interior;
      void main(){
        vec3 ray=normalize(cameraPosition-world);
        // The distant skyline drifts more slowly than the bronze frames.
        vec2 uv=vec2(.824+.079*st.x,.616+.279*st.y)+ray.xy*vec2(.066,-.076);
        vec3 light=texture2D(city,uv,.68).rgb;
        vec2 seam=abs(fract(st*vec2(3.,1.))-.5);
        float coating=1.-smoothstep(.435,.496,seam.x);
        vec2 ref=vec2(.496-.22*st.x-.25*ray.x,.408+.414*st.y+.24*ray.y);
        vec3 room=texture2D(interior,ref,1.31).rgb;
        vec3 night=light*vec3(.56,.65,.713)+vec3(.026,.05,.106);
        vec3 glass=night*(.78+.22*coating)+room*.298;
        glass*=.65+.35*smoothstep(.0,.13,min(st.y,1.-st.y));
        gl_FragColor=vec4(glass,1.);
      }`,
      { city: { value: images.street }, interior: { value: images.boardroom } },
    );
    attach(group, plane(174, height - 12), material, x + 303, height * 0.5, -562);
    for (let i = 0; i < 4; i++) {
      const left = x + 216 + i * 58;
      set.add(box(i % 3 === 0 ? 8 : 3.6, height - 6, 5, 0.31), left, height / 2, -559, 0x252326, metal);
      set.add(box(0.8, height - 9, 1), left - 1.1, height / 2, -556, 0x8c7963, metal);
    }
    for (const y of [5, height - 6]) {
      set.add(box(179, 12, 13, 0.44), x + 303, y, -558, 0x261e1b, oak);
      set.add(box(178, 1.5, 1.3), x + 303, y + (y < 10 ? 4 : -6), -551, 0xe3aa6b, lit);
    }
    set.add(box(178, 2.4, 6, 0.86), x + 303, 94, -556, 0x655241, metal);
    meeting(group, set, x);
  } else seating(group, set);
  // Ceiling lights are well above the flight path and the portrait.
  for (const dir of [-1, 1]) {
    const a = x + dir * 136,
      b = -276;
    set.add(drum(0.54, height - 176), a, (height + 176) * 0.5, b, 0x393632, metal);
    const shade = new T.SphereGeometry(19, 40, 16, 0, PI * 2, 0, PI * 0.49).scale(1, 0.69, 1);
    set.add(shade, a, 176, b, 0x483a32, metal);
    set.add(drum(18.5, 0.9), a, 176.1, b, 0xffe6bc, lit);
    set.add(hoop(18.6, 0.59), a, 176, b, 0xceab7a, metal);
    radial(group, a, 175, b + 10, 118, 37, 0xffc383, 0.36);
  }
  for (let i = -2; i <= 2; i++) {
    for (const z of [-96, -380, -522]) set.add(drum(3.9, 1.1), mid + i * 120, height - 1, z, 0xffefd1, lit);
  }
  set.add(hoop(146, 2.4, 118).scale(1.34, 0.65, 1), x, height - 3, -283, 0xffefda, lit);
  const potX = x + (upper ? -1 : 1) * 164;
  plant(set, potX, -373, 0.81);
  radial(group, potX, 0.22, -373, 96, 102, 0x160b08, 0.79, true);
  const corner = upper ? right - 44 : left + 44;
  plant(set, corner, -90, 1.05);
  radial(group, corner, 0.2, -90, 104, 121, 0x170e09, 0.78, true);
}

export function buildRoom(kind: Room, images: Textures, frame: Frame) {
  const group = suite(images.boardroom);
  const set = new Solids();
  const { x, floor } = rooms[kind];
  group.position.y = floor;
  interior(group, kind, images, frame);
  workspace(group, set, kind, images, frame);
  seat(group, images, kind);
  lounge(group, set, kind, images);
  if (kind === "small") spruce(group, set, x, frame);
  set.finish(group, frame, images, new V(x, table, chairZ + 13), kind === "large");
  return group;
}
