import * as T from "three";
import { rooms } from "./path";
import {
  attach,
  box,
  bulb,
  drum,
  fabric,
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
  surface,
  V,
  type Frame,
  type Textures,
} from "./studio";

type Room = keyof typeof rooms;
const table = 59,
  chairZ = -445;

function interior(group: T.Group, kind: Room, images: Textures, frame: Frame) {
  const { x, height } = rooms[kind],
    upper = kind === "large";
  // Texture projection onto the rear, side walls, floor and ceiling of the
  // atrium. The material stays bound to the architecture as the camera moves.
  const walls = surface(
    /* glsl */ `
   uniform sampler2D back;
   uniform vec3 center;
   uniform float side;
   void main(){
    vec3 loc=world-center;
    float depth=max(15.,-301.-loc.z);
    vec2 uv=vec2(.5+side*.035,.545)+vec2(loc.x*.5625,loc.y-106.)/(depth*.758);
    float off=length(uv-clamp(uv,vec2(.01),vec2(.99)));
    vec2 film=clamp(uv,vec2(.001),vec2(.999));
    float blur=1.-smoothstep(-295.,26.,cameraPosition.z);
    vec3 col=texture2D(back,film,blur*1.35+smoothstep(.0,.12,off)*4.).rgb;
    vec3 edge=vec3(.29,.146,.071)*(.91+.10*texture2D(grain,loc.xz*.011).g);
    if(uv.y<.0)edge=mix(vec3(.24,.17,.14),vec3(.71,.55,.42),.5+.5*side);
    col=mix(col,edge,smoothstep(.0,.14,off));
    col*=1.-.19*smoothstep(.05,.46,off);
    col*=1.-.1*blur;
    // Ease the change from the distant carpet to the reflective foreground.
    float join=1.-smoothstep(.0,111.,abs(loc.z+545.));
    if(loc.y<.5)col=mix(col,mix(vec3(.24,.17,.14),vec3(.62,.44,.30),.5+.5*side),join*.86);
    if(loc.y>242.)col=mix(col,vec3(.28,.164,.101),join*.75);
    gl_FragColor=vec4(col,1.);
   }`,
    {
      ...frame,
      center: { value: new V(x, rooms[kind].floor, 0) },
      side: { value: upper ? -1 : 1 },
      back: { value: upper ? images.boardroom : images.lobby },
    },
  );
  const left = Math.max(3, x - 383),
    right = Math.min(1251, x + 385),
    center = (left + right) * 0.5;
  attach(group, plane(right - left, height, 30), walls, center, height / 2, -761);
  for (const side of [left, right])
    attach(group, plane(218, height, 30), walls, side, height / 2, -653).rotation.y = PI / 2;
  for (const y of [0, height])
    attach(group, plane(right - left, 218, 30), walls, center, y, -653).rotation.x = -PI / 2;
  const finishes = surface(
    /* glsl */ `
  uniform sampler2D back;
  uniform float floorY,upper,x;
  void main(){
    vec2 p=world.xz;
    float ceiling=step(floorY+100.,world.y);
    vec2 dirt=texture2D(grain,p*.014).rg-.5;
    vec2 tile=fract((p+vec2(8.,0.))/79.);
    float seal=smoothstep(.0,.006,min(min(tile.x,tile.y),min(1.-tile.x,1.-tile.y)));
    float dim=1.-smoothstep(185.,566.,abs(p.x-x));
    float light=exp(-abs(p.y+245.)*.005);
    vec3 marble=mix(vec3(.69,.505,.36),vec3(.195,.146,.114),upper);
    vec3 v=normalize(cameraPosition-world);
    vec2 reflection=vec2(.5-(v.x*.36),.17+v.y*.38);
    vec3 gloss=texture2D(back,reflection+dirt*.004,2.4).rgb;
    vec3 floor=mix(marble,gloss,.29+.2*(1.-v.y));
    floor*=.98+dirt.x*.049+dirt.y*.036;
    floor*=1.-(1.-seal)*.22;
    float line=smoothstep(.015,.23,min(tile.x,tile.y));
    vec3 above=vec3(.315,.18,.113)*(.97+line*.04+dirt.x*.1);
    float loop=length((p-vec2(mix(559.,730.,upper),-284.))/vec2(1.63,1.));
    above+=vec3(.49,.34,.19)*exp(-abs(loop-156.)*.082);
    vec2 lamp=vec2(mod(p.x+11.5,155.)-77.5,min(abs(p.y+75.),abs(p.y+372.)));
    above+=vec3(.54,.32,.13)*exp(-length(lamp)*.082);
    vec2 atm=(p-vec2(1115.,-100.))/vec2(104.,134.);
    floor+=upper*vec3(.57,.047,.061)*exp(-dot(atm,atm));
    float slats=1.-smoothstep(191.,290.,abs(abs(p.x-x)-224.));
    float spill=exp(-abs(p.y+528.)*.040)*smoothstep(133.,232.,abs(p.x-x));
    floor+=vec3(.78,.45,.17)*spill*slats;
    vec3 c=mix(floor,above,ceiling)*(.52+.28*light+dim*.24);
    vec2 underDesk=(p-vec2(x,-401.))/vec2(134.,82.);
    c*=1.-(1.-ceiling)*.69*exp(-dot(underDesk,underDesk)*1.6);
    gl_FragColor=vec4(c,1.);
  }`,
    {
      ...frame,
      floorY: { value: rooms[kind].floor },
      upper: { value: +upper },
      x: { value: x },
      back: { value: upper ? images.boardroom : images.lobby },
    },
  );
  for (const y of [0, height])
    attach(group, plane(1254, 552, 32), finishes, 627, y, -270).rotation.x = -PI / 2;
}

// A static photographic relief anchored at the chair. Give the nearer arm
// and face physical depth while retaining the source view from the desk.
function seat(group: T.Group, images: Textures, kind: Room) {
  const { x } = rooms[kind];
  const small = kind === "small",
    width = 67,
    base = small ? 58.1 : 56.2;
  const geo = new T.PlaneGeometry(width, width, 56, 52);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / width,
      v = pos.getY(i) / width + 0.5;
    const face = Math.exp(-((u / 0.122) ** 2 + ((v - 0.78) / 0.18) ** 2));
    const arms = Math.exp(-(((v - (small ? 0.074 : 0.23)) / 0.156) ** 2));
    const z = 4.2 * face + (small ? 13 : 7) * arms - 10.5 * u * u;
    // The rays through a pixel in the starting view meet the relief.
    const k = 1 - z / 144;
    const contact = small ? 5.4 * (1 - T.MathUtils.smoothstep(v, 0.016, 0.32)) : 0;
    pos.setXYZ(i, pos.getX(i) * k, 106 + (base + v * width - 106) * k - contact, z);
  }
  geo.computeVertexNormals();
  const person = surface(
    /* glsl */ `
   uniform sampler2D face;
   void main(){
    vec4 c=texture2D(face,st);
    if(c.a<.29)discard;
    gl_FragColor=vec4(c.rgb,smoothstep(.18,.88,c.a));
   }`,
    { face: { value: images[kind] } },
    { alphaToCoverage: true },
  );
  attach(group, geo, person, x, 0, chairZ);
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

// Props are placed in centimetre-like world units on the same table as
// the subject. Wide highlights and contact patches are bounded to the desk.
function workspace(group: T.Group, set: Solids, kind: Room) {
  const { x } = rooms[kind],
    upper = kind === "large";
  const z = -398,
    side = upper ? 1 : -1;
  const top = upper ? 0x3e3029 : 0xaa876a;
  const finish = upper ? oak : stone;
  set.add(box(193, 5, 100, 2.45), x, table - 2.5, z, top, finish);
  set.add(new T.PlaneGeometry(188, 95, 24, 16).rotateX(-PI * 0.5), x, table + 0.04, z, top, finish);
  set.add(box(188, 1.3, 88, 0.58), x, table - 5.25, z, 0x806041, metal);
  set.add(box(161, 49, 61, 7), x, table * 0.5, z, 0x553727, oak);
  for (let i = -19; i <= 19; i++) {
    set.add(box(2.6, 45, 2.8, 0.47), x + i * 3.84, 29, z + 30.2, 0x94613a, oak);
  }
  set.add(box(149, 6, 56, 2), x, 3, z, 0x211c1a, metal);
  // Backrest and armrests.
  set.add(box(55, 56, 12, 5.9), x, 65, chairZ - 12, upper ? 0x242529 : 0x6a141c, fabric);
  set.add(box(50, 22, 10, 5), x, 56, chairZ - 6, upper ? 0x10141b : 0x490d10, fabric);
  set.add(box(61, 12, 48, 5), x, 39, chairZ - 3, 0x362625, fabric);
  for (const dir of [-1, 1])
    set.add(box(8, 26, 34, 3.8), x + dir * 31, 41, chairZ - 6, upper ? 0x1e1d23 : 0x931621, fabric);
  const shadow = (x0: number, z0: number, w: number, h: number, alpha: number) =>
    radial(group, x0, table + 0.09, z0, w, h, 0x150b0a, alpha, true);
  shadow(x, chairZ + 13, 103, 38, 0.68);
  if (!upper) shadow(x, chairZ + 13, 89, 13, 0.83);
  // Aluminium laptop with a dark hinge, keyboard and inset enamel mark.
  const lx = x + side * 42,
    lz = -415;
  shadow(lx, lz - 3, 79, 43, 0.86);
  function laptop(
    g: T.BufferGeometry,
    dx: number,
    dy: number,
    dz: number,
    color: number,
    surfaceType = metal,
  ) {
    const ang = -side * 0.42;
    g.translate(dx, dy, dz).rotateY(ang);
    set.add(g, lx, table, lz, color, surfaceType);
  }
  laptop(box(34, 0.99, 21, 0.44), 0, 0.55, -7, upper ? 0x34383d : 0x97928c);
  laptop(box(28.6, 0.18, 9, 0.07), 0, 1.07, -6, 0x181818);
  laptop(box(32, 0.82, 1, 0.32), 0, 1.05, 3, 0x252326);
  laptop(box(34, 21, 0.71, 0.34).rotateX(0.16), 0, 11.44, 4.7, upper ? 0x51535e : 0x918980, 7);
  laptop(emblem().rotateX(0.16), 0, 11.36, 5.21, upper ? 0xf8f8ff : 0x423734, lit);
  // Coffee and porcelain on the light desk, espresso on the opposite side.
  const mx = x - side * 38,
    mz = -414;
  shadow(mx + 1, mz, 32, 28, 0.76);
  const china = upper ? 0x303039 : 0xf9ebe0;
  set.add(drum(7.7, 0.85, 6.6), mx, table + 0.46, mz, china);
  set.add(drum(4.35, 7, 3.24), mx, table + 4.32, mz, china);
  set.add(hoop(4.2, 0.2), mx, table + 7.86, mz, 0xf5ebdd);
  set.add(drum(4.05, 0.14), mx, table + 7.95, mz, 0x372219);
  set.add(hoop(2.53, 0.61).rotateX(PI / 2), mx - side * 4.06, table + 4.53, mz, china);
  // Leather notebook, warm page edges and a pen.
  const nx = x - side * 59,
    nz = -398;
  shadow(nx, nz, 54, 39, 0.63);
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
      for (let k = 0; k < 8; k++) {
        const origin = twig.clone().addScaledVector(axis, len * (0.16 + 0.119 * k));
        const w = (2.8 + 3.1 * random()) * r,
          l = (7 + 10 * random()) * r;
        const leafGeo = new T.PlaneGeometry(w, l, 2, 4);
        const p = leafGeo.attributes.position;
        for (let m = 0; m < p.count; m++) {
          const t = leafGeo.attributes.uv.getY(m);
          const u = p.getX(m) * Math.sin(t * PI) ** 0.76;
          p.setXYZ(m, u, t * l, -0.23 * t * t * l - Math.abs(u) * 0.37);
        }
        leafGeo.computeVertexNormals();
        leafGeo
          .rotateZ((random() - 0.5) * 0.8)
          .rotateX(-1.28 + random() * 1.14)
          .rotateY(angle + k * 2.12);
        set.add(leafGeo, origin.x, origin.y, origin.z, [0x485428, 0x697b2e, 0x42571b, 0x263016][k % 4], leaf);
      }
    }
  }
}

// The three recessed red terminals stand behind the upper glazing, just
// like the group on the right of the supplied top-floor elevation.
function terminals(group: T.Group, set: Solids, height: number) {
  const back = 1130;
  set.add(box(230, height, 12), back, height / 2, -235, 0x590c18, fabric);
  for (let i = -16; i <= 16; i++)
    set.add(box(3, height, 9), back + i * 6.8, height / 2, -225, 0x881426, fabric);
  for (const y of [2, height - 3]) set.add(box(222, 2.4, 6), back, y, -219, 0xffd69f, lit);
  for (const x of [1052, 1127, 1202]) {
    const z = -165;
    set.add(box(48, 6, 47), x, 3, z, 0x201c22, metal);
    set.add(box(51, 63, 52, 2.3), x, 36, z, 0xb40d20);
    set.add(box(51, 77, 34, 2.6).rotateX(-0.15), x, 102, z - 3.5, 0xd01829);
    set.add(box(50, 0.8, 49), x, 67, z, 0x221f23, metal);
    set.add(box(44, 11, 45, 2), x, 72, z + 1, 0x252229);
    set.add(box(39, 1, 3), x, 77.7, z + 20, 0x9e8e75, metal);
    set.add(box(17, 2, 3), x - 7, 71, z + 23, 0x0b1114);
    set.add(box(14, 0.8, 1), x - 7, 71, z + 25, 0x45afb1, lit);
    function face(g: T.BufferGeometry, dx: number, dy: number, dz: number, color: number, finish = matte) {
      set.add(g.translate(dx, dy, dz).rotateX(-0.15), x, 102, z - 3.5, color, finish);
    }
    face(box(44, 54, 1.5), 0, 1, 17.4, 0x261e28);
    face(box(32, 26, 2), -1, 1, 18.3, 0x4e5053, metal);
    face(box(29, 23, 0.4), -1, 1, 19.5, 0x4c7197, lit);
    face(box(29, 5, 0.3), -1, 10, 19.8, 0xe64249, lit);
    for (const s of [-1, 1]) face(box(12, 6, 0.22), -1 + s * 6.8, 1.8, 19.8, 0xbdd2ea, lit);
    face(box(18, 1.55, 0.2), -5, -6, 19.8, 0x97b1cb, lit);
    face(box(44, 1, 1), 0, 31, 17.7, 0xea9d8e, lit);
    radial(group, x, 0.3, z, 134, 126, 0x130c0e, 0.83, true);
  }
  radial(group, back, 106, -126, 301, 100, 0xf06056, 0.12);
}

function seating(group: T.Group, set: Solids) {
  const px = 222,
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
function lounge(group: T.Group, set: Solids, kind: Room) {
  const { x, height } = rooms[kind],
    upper = kind === "large",
    s = upper ? -1 : 1;
  // Open aisle between two banks of furniture, clear of the flight path.
  const right = upper ? 1250 : 1251;
  for (const side of [3, right]) {
    set.add(box(14, height, 554), side, height / 2, -267, 0x39312f, stone);
  }
  for (const sign of [-1, 1]) {
    const edge = x + sign * (upper ? 168 : 216);
    const limit = sign > 0 ? 1248 : 6;
    const gap = Math.abs(limit - edge),
      width = Math.min(210, gap);
    const a = edge + (sign * width) / 2;
    set.add(box(gap, height, 10), (edge + limit) / 2, height / 2, -541, upper ? 0x291e1b : 0x432a1f, oak);
    for (let i = 5; i < width - 3; i += 10) {
      set.add(
        box(5.5, height - 3, 8),
        edge + sign * i,
        height * 0.5,
        -533,
        upper ? 0x732127 : 0x915c35,
        upper ? fabric : oak,
      );
    }
    for (const y of [2, height - 2]) {
      set.add(box(width, 1.8, 3), a, y, -527, 0xffd18e, lit);
      radial(group, a, y, -525, width * 1.6, 61, 0xff904d, 0.46);
    }
  }
  // Pendant lights and recessed downlights.
  for (const sign of [-1, 1]) {
    const a = x + sign * 116,
      b = -253;
    set.add(drum(0.72, height - 171), a, (height + 171) / 2, b, 0x362b26, metal);
    const shade = new T.SphereGeometry(21, 48, 16, 0, PI * 2, 0, PI * 0.49).scale(1, 0.67, 1);
    set.add(shade, a, 171, b, 0x453731, metal);
    set.add(drum(20, 0.9), a, 171.1, b, 0xfff0c1, lit);
    set.add(hoop(20, 0.95), a, 171, b, 0xcea15b, metal);
    radial(group, a, 170, b + 8, 124, 39, 0xffaa52, 0.41);
  }
  for (let i = 0; i < 8; i++) {
    for (const z of [-75, -372]) {
      set.add(drum(4.5, 1.1), 66 + i * 155, height - 1, z, 0xffedc9, lit);
    }
  }
  const ringX = upper ? 730 : 559;
  set.add(hoop(156, 3, 118).scale(1.63, 0.65, 1), ringX, height - 3, -284, 0xffefd7, lit);
  // Stone pillar and light coves.
  const cx = upper ? 795 : 973;
  set.add(drum(39, height), cx, height / 2, -127, 0x88746c, stone);
  for (const y of [4, height - 5]) {
    set.add(hoop(39, 1.1), cx, y, -127, 0xffd18a, lit);
    radial(group, cx, y, -90, 182, 32, 0xffb452, 0.35);
  }
  if (upper) terminals(group, set, height);
  else seating(group, set);
  const planter = upper ? 642 : 127;
  plant(set, planter, -74, 1.14);
  plant(set, x + s * 158, -362, 0.95);
  for (const [a, z, w, d] of [
    [cx, -127, 164, 151],
    [planter, -74, 100, 93],
    [x + s * 158, -362, 100, 93],
  ]) {
    radial(group, a, 0.25, z, w, d, 0x160b08, 0.79, true);
  }
}
export function buildRoom(kind: Room, images: Textures, frame: Frame) {
  const group = new T.Group();
  const set = new Solids();
  const { x, floor } = rooms[kind];
  group.position.y = floor;
  interior(group, kind, images, frame);
  workspace(group, set, kind);
  seat(group, images, kind);
  lounge(group, set, kind);
  set.finish(group, frame, new V(x, table, chairZ + 13), kind === "large");
  return group;
}
