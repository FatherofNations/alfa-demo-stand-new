import * as T from "three";
import { attach, plane, surface, type Frame, type Textures } from "./studio";
import { building, outside } from "./path";
import { facade } from "./facade";
import { snowfall, windowSnow } from "./snowfall";
import { deposits } from "./winter";
import { boulevard } from "./boulevard";

// Reproject only the two streets, distant towers and wet road from the
// city photograph. The office in the centre has its own architecture.
function environment(group: T.Group, maps: Textures, frame: Frame) {
  const uniforms = {
    ...frame,
    city: { value: maps.street },
    towers: { value: maps.moscow },
    elevation: { value: maps.facade },
    aggregate: { value: maps["asphalt-color"] },
    relief: { value: maps["asphalt-surface"] },
    powder: { value: maps["powder-color"] },
    origin: { value: new T.Vector3(outside.x, outside.y + outside.rise, outside.z) },
    rise: { value: outside.rise },
  };
  // Beyond the first row of lamps, approach the edge of the city plate
  // asymptotically. The same mapping continues into the road reflection.
  const perspective = /* glsl */ `
    float streetView(float distanceFromCentre){
      float a=min(328.,abs(distanceFromCentre-840.));
      float b=max(0.,abs(distanceFromCentre-840.)-a);
      return a*.576+243.*(1.-exp(-b*(.576/243.)));
    }
  `;
  const walls = surface(
    perspective +
      /* glsl */ `
    uniform sampler2D city;
    uniform vec3 origin;
    uniform float rise;
    uniform sampler2D towers;
    void main(){
      vec2 p=(world.xy-origin.xy)*origin.z/max(1.,origin.z-world.z);
      p.y+=rise;
      float side=sign(p.x);
      float beyond=abs(p.x)-840.;
      float x=836.+side*(mix(392.,400.,step(0.,p.x)) + streetView(abs(p.x)));
      float y=max(129.+(p.y+593.)*.584,125.);
      vec2 uv=vec2(x,y);
      // The glass towers continue behind the roof line. Extend the upper
      // storeys into the deep blue of the sky on a tall display.
      float roof=p.y-571.;
      vec2 skyline=vec2(836.+p.x*.457,825.+abs(roof)*.55);
      float onRoof=smoothstep(-3.,12.,roof);
      uv=mix(uv,skyline,(1.-smoothstep(-6.,15.,beyond))*onRoof);
      // Reuse upright window bays at their natural two-storey interval.
      // Set back each roof separately so the skyline has a real silhouette.
      float sideTower=step(uv.x,362.)+step(1425.,uv.x);
      float left=step(478.,uv.x)*step(uv.x,724.);
      float right=step(855.,uv.x)*step(uv.x,1245.);
      float central=step(731.,uv.x)*step(uv.x,783.);
      float extend=max(sideTower,left+right+central);
      // Blend overlapping floors before the texture boundary. Gradients
      // stay continuous at a wrap, even in the middle of a fast dolly.
      vec2 size=vec2(1672.,941.);
      vec2 dx=dFdx(uv)/size,dy=dFdy(uv)/size;
      float repeatY=max(0.,floor((uv.y-910.)/69.))*extend;
      float level=uv.y-repeatY*69.;
      vec3 color=textureGrad(city,vec2(uv.x,min(level,938.))/size,dx,dy).rgb;
      if(level>910. && extend>.5){
        vec3 next=textureGrad(city,vec2(uv.x,level-69.)/size,dx,dy).rgb;
        color=mix(color,next,smoothstep(910.,937.,level));
      }
      float cap=787.+left*356.+right*599.+central*130.;
      cap+=sideTower*(402.+max(0.,beyond)*.42);
      float edge=abs(uv.x-mix(602.,1065.,right));
      cap-=12.*smoothstep(66.,131.,edge);
      cap-=left*29.*pow(min(1.,edge/124.),2.);
      cap+=central*21.*step(747.,uv.x)*step(uv.x,768.);
      vec3 blue=vec3(.039,.099,.206)*(.86+.14*cos(p.x*.004));
      vec3 atmosphere=mix(vec3(.048,.251,.54),blue,smoothstep(609.,1090.,p.y));
      float sky=mix(smoothstep(678.,843.,p.y),smoothstep(cap-2.,cap+1.,p.y),extend);
      float haze=smoothstep(585.,1510.,p.y);
      vec2 cell=vec2(floor(uv.x/31.),floor((p.y+5.)/61.));
      float blinds=texture2D(grain,(cell+.5)/256.,-9.).g;
      color*=1.-smoothstep(695.,836.,p.y)*extend*(.12+.76*blinds);
      color=mix(color,blue,.56*haze+.28*smoothstep(764.,961.,p.y));
      color+=vec3(.095,.109,.137)*extend*exp(-abs(p.y-cap+8.)*.24);
      color=mix(color,atmosphere,sky);
      // Blue-hour light scattered by snow, with the Evolution tower
      // visible through the falling flakes beyond the roof of the bank.
      vec2 atlas=vec2(.343+(p.x-310.)/1370.,(p.y-284.)/902.);
      vec2 sampleUV=clamp(atlas,.001,.999);
      vec3 moscow=texture2D(towers,sampleUV,.43).rgb;
      vec3 windows=texture2D(towers,sampleUV,3.8).rgb;
      float dusk=exp(-max(.0,p.y-573.)*.00145);
      vec3 twilight=mix(vec3(.045,.087,.166),vec3(.166,.278,.476),dusk);
      twilight+=vec3(.261,.133,.066)*exp(-length((p-vec2(60.,630.))*vec2(.00148,.0031)));
      vec2 cloudUV=p*vec2(.00033,.00065);
      float cloud=.61*texture2D(grain,cloudUV*.051).g+.39*texture2D(grain,cloudUV*.12).b;
      twilight+=vec3(.032,.032,.037)*(cloud-.5)*dusk;
      // Solid roof outlines, including dark unlit floors, from the
      // Moscow photograph. Luminance alone halos individual windows.
      float u=atlas.x,v=atlas.y;
      float leftEdge=.233+.057*smoothstep(.36,.573,v)-.020*smoothstep(.599,.801,v);
      float rightEdge=.417+.039*sin(clamp(v/.81,.0,1.)*3.14159);
      float crown=min(.858+(u-.39)*.459,.859-(u-.39)*3.19);
      float boundary=min(crown-v,min(u-leftEdge,rightEdge-u));
      float tower2=min(min(.747+(u-.577)*1.47,.75-(u-.577)*1.28)-v,min(u-.499,.642-u));
      float tower3=min(.745+(u-.759)*.38-v,min(u-.636,.743-u));
      float coverage=smoothstep(-.0022,.0022,max(boundary,max(tower2,tower3)));
      vec3 building=twilight*vec3(.267,.288,.35)+moscow*vec3(.78,.84,.95);
      vec3 silhouette=mix(twilight,building,coverage)+windows*.18;
      float mask=smoothstep(.0,.11,atlas.x)*(1.-smoothstep(.76,.966,atlas.x));
      mask*=smoothstep(562.,581.,p.y)*(1.-smoothstep(872.,925.,abs(p.x)));
      float join=smoothstep(780.,819.,abs(p.x))*(1.-smoothstep(868.,953.,abs(p.x)));
      float horizon=smoothstep(581.,723.,p.y);
      color=mix(color,twilight,max(sky,join*horizon));
      float facadeTop=exp(-abs(p.y-cap+7.)*.18)*extend*(1.-sky);
      color+=facadeTop*vec3(.105,.137,.214);
      float beacon=length(vec2(abs(abs(p.x+513.)-208.),p.y-cap+2.));
      color+=vec3(.97,.114,.034)*(exp(-beacon*.11)*.37+exp(-beacon*.59));
      color=mix(color,silhouette,mask);

      float wintry=smoothstep(364.,960.,p.y)*(1.-smoothstep(1220.,1550.,abs(p.x)));
      color=mix(color,twilight,wintry*.236);
      color=mix(color,twilight,smoothstep(1095.,1335.,p.y));
      color*=1.-.62*smoothstep(976.,2110.,p.y);
      color*=1.-.55*smoothstep(940.,2090.,abs(p.x));
      color*=1.-.59*smoothstep(1330.,2390.,p.y);
      // Ambient haze softens distant lamps. Keep the pavement clear.
      vec3 glow=texture2D(city,vec2(uv.x,min(936.,level))/size,3.25).rgb;
      float flank=smoothstep(798.,920.,abs(p.x));
      float leaves=smoothstep(.042,.147,color.g-color.b)*smoothstep(-.168,-.048,color.g-color.r);
      leaves*=flank*(1.-smoothstep(68.,124.,p.y))*smoothstep(-440.,-221.,p.y);
      color=mix(color,vec3(.58,.615,.69)*(.50+color.g),leaves*.89);
      float mist=flank*(1.-smoothstep(-26.,758.,p.y));
      color=mix(color,vec3(.268,.343,.468),mist*.19);
      color+=max(glow-.24,.0)*.43*mist;
      vec2 where=mix(vec2(1201.,263.),vec2(1330.,216.),step(.0,p.x));
      float lamp=length((vec2(abs(p.x),p.y)-where)*vec2(.006,.007));
      color+=vec3(.234,.119,.052)*exp(-lamp*1.32)*mist;
      float night=smoothstep(.023,.16,color.b-color.r)*flank;
      color=mix(color,vec3(.224,.318,.476),night*.16);
      gl_FragColor=vec4(color,1.);
    }`,
    uniforms,
  );
  // Each plane sits at a different distance from the window. Street
  // lamps move faster than the skyline when the camera changes floor.
  const extent = building.width;
  const outline = [
    [-7400, 60],
    [-1490, 60],
    [-1010, -370],
    [-70, -1560],
    [extent + 70, -1560],
    [extent + 1010, -370],
    [extent + 1490, 60],
    [extent + 7400, 60],
  ];
  for (let i = 1; i < outline.length; i++) {
    const [x, z] = outline[i - 1],
      [xx, zz] = outline[i];
    const mesh = attach(
      group,
      plane(Math.hypot(xx - x, zz - z), 8800),
      walls,
      (x + xx) / 2,
      3000,
      (z + zz) / 2,
    );
    mesh.rotation.y = -Math.atan2(zz - z, xx - x);
  }
  const ground = surface(
    perspective +
      /* glsl */ `
    uniform sampler2D city;
    uniform vec3 origin;
    uniform float rise;
    uniform sampler2D aggregate,relief,powder,elevation;
    void main(){
      vec2 g=world.xz;
      vec2 uv=g*.0041;
      vec3 field=texture2D(aggregate,uv).rgb;
      vec3 normal=texture2D(relief,uv).rgb;
      float crust=texture2D(powder,uv*.64+field.xy*.052).g;
      vec2 p=(world.xy-origin.xy)*origin.z/max(1.,origin.z-world.z);
      p.y+=rise;
      float distanceX=abs(p.x);
      float avenue=mix(392.,400.,step(0.,p.x))+streetView(distanceX);
      float reflectedX=mix(distanceX*.524,avenue,smoothstep(725.,990.,distanceX));
      vec2 tex=vec2(836.+sign(p.x)*reflectedX,129.+.59*(p.y+593.));
      vec3 ripple=texture2D(grain,g*vec2(.0016,.015)).rgb-.5;
      float grainy=texture2D(grain,g*.056).r-.5;
      tex.x+=ripple.x*(1.+smoothstep(15.,230.,g.y)*7.);
      tex.xy+=(normal.xy-.5)*vec2(22.,7.);
      tex.y+=ripple.y*4.;
      tex.x=clamp(tex.x,1.,1671.);
      // Continue only the wet asphalt into the foreground. Lane markings
      // remain a single row in both the landscape and portrait views.
      float foreground=1.-smoothstep(.0,26.,tex.y);
      vec3 rough=texture2D(grain,p*vec2(.00023,.0016)).rgb-.5;
      vec2 water=vec2(tex.x+25.*ripple.g+9.*grainy+64.*rough.x,19.+24.*ripple.b+24.*rough.y);
      water.y=clamp(water.y,2.,35.);
      tex.y=clamp(tex.y,1.,460.);
      vec3 road=texture2D(city,tex/vec2(1672.,941.)).rgb;
      vec3 sheen=texture2D(city,water/vec2(1672.,941.),-.83).rgb;
      road=mix(road,sheen*(.73+.34*grainy+.63*ripple.x+.72*rough.z),foreground);
      float front=1.-smoothstep(820.,886.,abs(g.x-840.));
      float t=clamp(g.y,0.,440.)/440.;
      float joints=smoothstep(.0,.012,min(abs(fract(g.x/81.)-.5),abs(fract(g.y/64.)-.5)));
      vec3 reflected=vec3(.38,.275,.205)*(.6+.4*cos(g.x*.0403+ripple.x*.69));
      reflected+=vec3(.49,.042,.022)*exp(-abs(abs(g.x-840.)-133.+ripple.x*10.)*.019);
      vec3 pavement=vec3(.114,.112,.12)+reflected*(.86-.65*t)*(.93+ripple.z*.46);
      pavement*=.78+.22*joints;
      road=mix(road,pavement,front*(1.-smoothstep(39.,166.,g.y)));
      road*=mix(.48,1.,smoothstep(-2.,14.,g.y)*front+1.-front);
      road*=.96+ripple.r*.114+grainy*.14;
      // Intersect a reflected street ray with the real front elevation.
      // Wet tarmac spreads light in the direction of the road. Short
      // ripples break the image up independently from the patchy slush.
      vec3 eye=normalize(cameraPosition-world);
      vec3 mirror=reflect(-eye,vec3(0.,1.,0.));
      vec2 face=world.xy+mirror.xy*(g.y/max(.04,-mirror.z));
      vec2 projected=face/vec2(1680.,1164.);
      vec2 distortion=ripple.rg*.45+rough.xy*.5+(normal.rg-.5)*.49;
      distortion.x+=.21*grainy;
      vec2 specUV=projected+distortion*vec2(.058,.259);
      vec3 reflectedBank=textureLod(elevation,clamp(specUV,.0,1.),1.79+.84*grainy).rgb;
      float nearEdge=min(projected.x,1.-projected.x);
      float bank=smoothstep(-.043,.061,nearEdge)*(1.-smoothstep(.75,1.04,projected.y));
      float wetness=smoothstep(82.,220.,g.y)*(.74+.26*rough.x);
      float puddles=clamp(.65+.9*ripple.g+.63*grainy-.24*rough.y,.02,1.28);
      vec3 varnish=reflectedBank*(.51+.65*puddles)*puddles;
      road=mix(road,.47*road+varnish*.66,bank*wetness);
      float tree=exp(-abs(abs(face.x-840.+distortion.x*131.)-946.)*.014);
      road+=vec3(.351,.206,.094)*tree*wetness*puddles*(1.-smoothstep(367.,846.,face.y));
      // Slush catches the warm window light at the curbs. The central
      // path to the portal and two broad wheel tracks remain swept.
      float grit=smoothstep(.19,.68,field.g);
      float ridge=exp(-abs(g.y-151.+ripple.x*31.)*.016);
      float passage=smoothstep(121.,227.,abs(g.x-840.)+rough.r*39.);
      float tracks=smoothstep(23.,68.,abs(abs(g.y-406.+rough.g*4.)-83.));
      float pile=(ridge*.86+.52*exp(-abs(g.y)*.00186))*passage;
      pile+=.49*smoothstep(360.,575.,g.y)*tracks;
      float snow=smoothstep(.92,1.28,crust*.46+grit*.38+rough.b*.18+pile);
      vec3 frost=vec3(.364,.436,.565)*(.78+.46*crust+.20*rough.r);
      frost+=road*vec3(.34,.21,.156);
      road*=.81+grit*.42;
      road*=.91+.18*normal.g;
      snow=max(snow, .55*smoothstep(172.,272.,g.y)*exp(-abs(abs(g.x-840.)-1270.)*.0062));
      road=mix(road,frost,snow*.86);
      road=mix(road,vec3(.022,.035,.067),smoothstep(495.,1470.,g.y));
      gl_FragColor=vec4(road,1.);
    }`,
    uniforms,
  );
  attach(group, plane(12500, 5800), ground, outside.x, -1, 0).rotation.x = -Math.PI * 0.5;
  return uniforms.elevation;
}

export function buildCity(maps: Textures, frame: Frame) {
  const block = new T.Group();
  const street = new T.Group();
  block.add(street);
  const elevation = environment(street, maps, frame);
  facade(block, maps, frame);
  deposits(block, maps, frame);
  boulevard(street, maps, frame);
  const snow = snowfall(street, frame);
  const farSnow = windowSnow(block, frame);
  return { block, street, snow, farSnow, elevation };
}

// Orthographic capture once on startup, shared by every viewpoint. It
// contains the actual entrance, rooms and sign, without the road itself.
export function elevationCamera() {
  const { width, height } = building;
  const camera = new T.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 3, 12000);
  camera.position.set(width / 2, height / 2, outside.z);
  camera.updateMatrixWorld();
  return camera;
}
