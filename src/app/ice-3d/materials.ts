export const vertex = /* glsl */ `
varying vec3 world, local, norm, faceNormal;
varying vec2 openings;
#if defined(FLYING) || defined(FLAKE)
  varying float screenY;
#endif
#ifdef FLAKE
  uniform sampler2D launches;
  uniform float seconds;
  vec3 rotateBy(vec4 q, vec3 v) {
    return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);
  }
#endif

void main(){
  faceNormal = normal;
  openings = uv;
  local = position;
  norm = normal;
  #ifdef FLYING
    vec3 cut = position * (1. + .28*sin(dot(position,vec3(3.2,5.1,7.3))));
    world = (modelMatrix * instanceMatrix * vec4(cut,1.)).xyz;
    local = cut*.18;
  #elif defined(FLAKE)
    // The source triangles follow the same pose as the parent ice at release.
    int id=int(uv.y+.5);
    vec4 origin=texelFetch(launches,ivec2(0,id),0);
    vec4 pose=texelFetch(launches,ivec2(1,id),0);
    vec2 info=texelFetch(launches,ivec2(2,id),0).xy;
    float seed=uv.y*13.31;
    float delay=mix(min(.07,info.y*.075),.06+.055*sin(seed),info.x);
    float t=max(0.,seconds-origin.w-delay);
    if(t>.88){gl_Position=vec4(3.,3.,3.,1.);return;}
    vec3 start=rotateBy(pose,origin.xyz);
    vec3 velocity=normalize(start*vec3(1.,1.,.34)+vec3(.4*sin(seed),.38*cos(seed),.16));
    vec3 spin=normalize(vec3(cos(seed),sin(seed*3.),.76));
    float theta=t*(2.5+sin(seed));
    vec3 delta=rotateBy(vec4(spin*sin(theta),cos(theta)),rotateBy(pose,position-origin.xyz));
    delta*=1.+smoothstep(0.,.11,t)*(.31*sin(dot(position,vec3(52.,23.,36.)))-.43*abs(spin));
    float size=(1.-(.82+.128*sin(seed*22.))*smoothstep(.0,.175,t))*(1.-smoothstep(.41,.88,t));
    size*=mix(.48+.19*sin(seed),1.,info.x);
    world=start+velocity*(t*(3.25+1.24*cos(seed)))+delta*size;
    world.y-=2.9*t*t;
  #else
    world = (modelMatrix * vec4(position,1.)).xyz;
    #ifdef SHELL
      vec3 rounded = normalize(local);
      norm = normalize(mat3(modelMatrix) * mix(normal,rounded,.34));
    #endif
  #endif
  gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
  #if defined(FLYING) || defined(FLAKE)
    screenY = gl_Position.y / gl_Position.w;
  #endif
}
`;

const studio = /* glsl */ `
varying vec3 world, local, norm, faceNormal;
varying vec2 openings;
uniform sampler2D frost, structure;
uniform float time, power, flash, isSmall;
const vec3 cold = vec3(.79,.884,1.);

vec3 tint(float x) {
  vec3 red = mix(vec3(1.,.026,.061),vec3(.018,.92,.46),smoothstep(.19,.8,x));
  return mix(vec3(.027,.37,1.), red, isSmall);
}
float softbox(vec3 r, vec3 axis, float focus) {
  return pow(max(0.,dot(r,normalize(axis))),focus);
}
vec3 lighting(vec3 r) {
  float drift = .035*sin(time*1.35);
  float key = softbox(r,vec3(-.84,.93,.12+drift),34.);
  float glint = softbox(normalize(r*vec3(1.,.51,1.)),vec3(-.84,.46,.12+drift),145.);
  float rim = softbox(r,vec3(.86,.64,-.6),47.);
  float side = exp(-abs(r.z+.46)*48.) * smoothstep(.55,.95,abs(r.x));
  return cold*(key*1.44+glint*2.+rim*1.65+side*.93+softbox(r,vec3(-.24,-1.,-.24),7.)*.6);
}
vec2 slope(vec2 p) {
  vec2 d = vec2(.0013,0.);
  return vec2(texture2D(frost,p+d).r-texture2D(frost,p-d).r,
              texture2D(frost,p+d.yx).r-texture2D(frost,p-d.yx).r);
}
vec2 plane(vec3 p, vec3 axis) {
  return axis.x > max(axis.y,axis.z) ? p.zy : axis.y > axis.z ? p.xz : p.xy;
}
vec3 fractureLight(vec3 p, vec3 n, vec3 v) {
  vec2 st = plane(p,abs(faceNormal))*.34+.5;
  float edge = 1.-abs(dot(n,v));
  vec3 r = reflect(-v,normalize(n+vec3(slope(st)*.21,0.)));
  float specks = texture2D(structure,st).r + texture2D(frost,st*2.7).r*.52;
  float glint = exp(-abs(dot(r,vec3(.69,.64,-.34))+.27)*36.);
  return cold*(.026 + specks*1.1 + .67*edge*edge + .08*abs(n.y) + glint*.31)
    + lighting(r)*.75 + lighting(-r)*.5
    + tint(world.x)*(.11+.27*power)*max(0.,dot(n,normalize(-world)));
}
`;

const orb =
  studio +
  /* glsl */ `
uniform sampler2D portrait;
vec3 orbSurface(vec3 n, vec3 v) {
  vec2 uv = n.xy;
  vec2 st = uv*.42+.5;
  float bead = texture2D(frost,st).r;
  vec3 r = reflect(-v,normalize(n+vec3(slope(st)*.105,0.)));
  float edge = 1.-clamp(dot(n,v),0.,1.);
  vec3 accent = tint(n.x);
  vec3 glass = vec3(.01,.004,.02) + accent*(.15+.18*edge+.24*pow(max(0.,-n.y),3.));
  glass += accent*(.73*exp(-abs(edge-.8)*22.) + flash*.34 + bead*(.07+.57*edge));
  glass += vec3(.008,.48,.21)*isSmall*smoothstep(.38,.93,n.x)*.9;
  glass += vec3(.04,.44,.53)*(1.-isSmall)*smoothstep(.32,.96,-n.x);
  vec2 photo = vec2(.5,.5) + vec2(uv.x,uv.y/1.427)*.53;
  photo.y += mix(.055,.027,isSmall);
  vec4 person = texture2D(portrait,photo);
  glass = mix(glass,person.rgb*1.1,person.a*(1.-smoothstep(.23,.66,edge)));
  glass += lighting(r)*mix(cold,accent,.22)*(.46+edge*.52);
  glass += mix(cold,accent,.67)*bead*bead*edge*2.7;
  glass *= 1.-.33*exp(-abs(edge-.62)*21.);
  glass += mix(cold,accent,.26)*pow(edge,6.);
  return glass;
}
`;

export const ice =
  orb +
  /* glsl */ `
uniform sampler2D fissures, rime;
uniform float advance;
uniform vec3 impact, strikes[STRIKE_COUNT];
uniform mat3 orientation;

vec2 damage(){
  float scraped = 0.;
  float amount = 0.;
  for(int i=0; i<STRIKE_COUNT; i++){
    if(float(i) >= power*float(STRIKE_COUNT+1)-.1) break;
    vec3 delta = normalize(local)-normalize(strikes[i]);
    float spread = (float(i)+1.5 > power*float(STRIKE_COUNT+1)) ? advance : 1.;
    float d=length(delta);
    scraped=max(scraped,1.-smoothstep(.12,.37,d+(1.-spread)*.11));
    vec2 uv = plane(local-strikes[i],abs(strikes[i]));
    float angle = float(i)*1.31;
    uv = mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*uv;
    vec4 line = texture2D(fissures,uv*.70+.5);
    amount += line.r*line.a*(1.-smoothstep(.14,.66,d+(1.-spread)*.53));
  }
  return vec2(amount,scraped);
}

// Defocus grows with the length of the refracted path. Coarse portrait mips
// preserve the hue of the real orb without resolving features in intact ice.
vec3 throughIce(vec3 ray, float mist, float thin){
  float t = -dot(world,ray);
  vec3 closest = world+t*ray;
  float d2 = dot(closest,closest);
  float thickness = max(.01,t-sqrt(max(.0,.49-d2)));
  float haze = clamp(thickness*1.1 + mist*.36 + .34 - thin*.22,0.,1.);
  float visibility = exp(-d2*(2.45+.84*thin))*exp(-thickness*1.4);
  vec2 uv=closest.xy*vec2(.65,.46)+vec2(.5,.53);
  vec4 blurred = textureLod(portrait,clamp(uv,.01,.99),mix(3.5,8.,haze));
  vec3 hue = tint(closest.x+.12);
  vec3 spill = hue*.48 + blurred.rgb*blurred.a*.29;
  return spill*visibility*(.82+.42*mist);
}

// Cellular fractures along the chipped rim. Nearest two distances in a
// jittered lattice keep the cracks finer than a physical piece of ice.
float hairlines(vec2 uv) {
  vec2 cell=floor(uv);
  vec2 p=fract(uv);
  vec2 best=vec2(5.);
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
    vec2 g=vec2(float(x),float(y));
    vec3 h=fract((cell+g).xyx*vec3(.1031,.1030,.0973));
    h+=dot(h,h.yzx+33.33);
    vec2 delta=g+fract((h.xx+h.yz)*h.zy)-p;
    float d=dot(delta,delta);
    best=vec2(min(best.x,d),min(best.y,max(best.x,d)));
  }
  return exp(-abs(best.x-best.y)*24.);
}

vec3 brokenEdge(vec3 colour,vec3 n,vec3 v,vec2 damageMap,vec2 dist){
  // Multiple planes keep the grains round even on the steep side of a chip.
  vec3 p=mat3(.36,.8,-.48,-.48,.6,.64,.8,0.,.6)*local*.66+.5;
  float grit=texture2D(frost,p.xy).r+texture2D(frost,p.yz).r*.5;
  float dust=texture2D(rime,p.xz).r*.45+texture2D(rime,p.zy+.07).r*.55;
  float rock=textureLod(rime,p.xy+vec2(.57,-.41)*p.z,3.8).r;
  vec2 uv=p.xy+p.z*vec2(.31,-.34);
  vec2 warp=vec2(dust,grit)*.016;
  float shard=hairlines((uv+warp)*17.);
  float fine=hairlines((p.zy+warp+p.x*vec2(.46,.79))*29.+.78);
  float etch=(rock-.32)*.14+(dust-.32)*.047+grit*.06;
  float outer=dist.x-.135+etch;
  float inner=dist.y-.168+etch;
  float scraped=1.-smoothstep(-.046,.058,outer);
  float rim=exp(-abs(inner)*20.);
  float line=.78*exp(-abs(inner)*149.)+.55*exp(-abs(outer)*155.);
  float shiny=shard*(.35+grit*1.8)+fine*(.06+dust*.21);
  vec3 cut=fractureLight(local,normalize(n+vec3(slope(uv)*1.8,0.)),v);
  float scatter=smoothstep(-.04,.05,inner);
  vec3 bend=vec3(n.xy*.027+slope(uv)*.31,0.);
  vec3 refracted=world-v*dot(v,world)+bend*scatter;
  float depth=.49-dot(refracted,refracted);
  vec3 radiance=throughIce(-v,grit,1.);
  if(depth>0. && power>.25){
    vec3 sphereNormal=normalize(refracted+v*sqrt(depth));
    radiance=mix(radiance,orbSurface(sphereNormal,v),1.-smoothstep(-.043,.056,inner));
  }
  float frostLine=pow(max(0.,1.-abs(dot(v,n))),4.);

  vec3 iceMix=radiance*.95+cut/(1.+cut)*(.105+.38*scatter)
    +cold*(.25*grit+frostLine*.22+dust*(.05+.22*scatter)+damageMap.x*.4);
  float peeled = max(scraped*.84,1.-smoothstep(-.02,.096,inner));
  vec3 c=mix(colour,iceMix,peeled*mix(.52,1.,smoothstep(-.35,.04,depth)));
  // A thin line of powdered ice catches the key light on the broken lip.
  float scatterEdge=exp(-abs(dist.y-.12)*58.)*dust*grit*.73;
  float abrasion=max(rim,exp(-abs(outer)*17.)*.79)*smoothstep(-.08,-.012,inner);
  float powder=damageMap.y*(1.-smoothstep(.2,.48,power))*(.1+.6*dust);
  return c+cold*(line*.59+scatterEdge+abrasion*(shiny*.94+grit*.31+dust*.19+powder));
}

void main(){
  vec3 v=normalize(cameraPosition-world);
  vec3 n=normalize(norm);
  vec2 damageMap=damage();
  vec2 dist=openings;
  vec3 axis=normalize(local);
  vec3 facet=normalize(cross(dFdx(world),dFdy(world)));

  vec3 w=pow(abs(axis),vec3(4.));
  w/=w.x+w.y+w.z;
  vec3 p=local*.445+.48;
  float veins=dot(w,vec3(texture2D(structure,p.zy).r,texture2D(structure,p.xz).r,texture2D(structure,p.xy).r));
  vec2 st=(local.xy+local.z*vec2(.47,-.53))*.46+.5;
  float cloud=textureLod(frost,st,3.8).r;
  float grain=texture2D(frost,st*1.24).r;
  vec2 wave=slope(st)*.25+slope(st*1.87)*.12;
  float edge=1.-clamp(dot(n,v),0.,1.);
  float border=1.-clamp(dot(orientation*axis,v),0.,1.);
  float bank=smoothstep(.21,.64,border+wave.x*.26+cloud*.3);
  float thin=1.-smoothstep(.06,.21,dist.x);
  vec3 m=normalize(n+orientation*vec3(wave*(.39+edge+bank*.7),0.));
  vec3 r=reflect(-v,m);
  vec3 ray=refract(-v,m,1./1.31);
  vec3 innerRay=ray*orientation;

  float fog=texture2D(structure,st*.92+.04+innerRay.xy*.125+wave*.21).r;
  // Keep the frost in object space. Its density falls away at the wet
  // rim, toward the lower edge and wherever a strike has scraped it off.
  vec3 f = local*.23+.48;
  float crystals = dot(w,vec3(texture2D(rime,f.zy).r,texture2D(rime,f.xz).r,texture2D(rime,f.xy).r));
  float powder=texture2D(rime,st*2.15).r;
  float patches=textureLod(rime,st*.83,4.5).r;
  float up=clamp(.54+.42*local.y-.21*local.x,0.,1.);
  float field=border+.56*(length(local)-1.12)-.21*patches-.09*crystals-.13*veins-.19*(up-.5);
  float cover=1.-smoothstep(.085,.585,field);
  cover*=1.-.6*thin;
  cover*=1.-.76*damageMap.y;
  float mist=clamp(.28+fog*.85+cloud*.45+cover*.54,0.,1.);
  float rough=crystals*.42+powder*.22+patches*.36;
  float shade=.66+.25*up+.15*max(0.,dot(n,normalize(vec3(-.6,.6,1.))));
  vec3 colour=vec3(.012,.017,.024);
  colour+=cold*(.35*veins+.15*fog+.11*cloud+.51*max(.0,grain-.14));
  colour+=throughIce(ray,mist,thin)*(.73+.19*rough);
  vec3 snowLight=mix(vec3(.84,.90,1.),vec3(.97,.965,1.),up);
  float snow=cover*(.15+.24*rough+.16*crystals+.15*up)*shade;
  snow+=bank*(.03+.47*crystals)*smoothstep(.21,.56,patches)*up;
  colour+=snowLight*snow;
  // Dark studio flags between broad softboxes and narrow reflected strips.
  float fresnel=.018+.982*pow(1.-clamp(dot(v,m),0.,1.),5.);
  float top=softbox(r,vec3(-.26,.94,.06),13.);
  float strip=exp(-abs(r.y-.67-r.x*.26)*32.)*smoothstep(.0,.36,r.z);
  float bottom=exp(-abs(r.y+.64+r.x*.28)*14.)*smoothstep(.0,.45,-r.z);
  vec3 reflected=lighting(r)+cold*(top*.76+strip*.85+bottom*.74);
  // Narrow caustic reflections interrupted by dark gaps in the wet rim.
  float reflection = dot(r,normalize(vec3(.32,.23,.93)));
  float bands = exp(-abs(reflection+.54)*42.)+.6*exp(-abs(reflection+.30)*58.);
  float sideStrip=exp(-abs(r.x+.72+r.z*.13)*52.)*smoothstep(.08,.55,r.y);
  float reflectedEdge=abs(dot(innerRay,axis)+.78+wave.y*.16);
  colour+=cold*(bands*.68+sideStrip*.72 + .26*exp(-reflectedEdge*50.)*bank);
  colour=mix(colour,cold*.63,fresnel*.74);
  colour+=reflected*(.205+edge*.46);
  colour+=cold*(exp(-abs(dot(m,v)-.49)*45.)*.145+bank*mist*.075);
  colour+=cold*(damageMap.x*.54+damageMap.y*(.09+powder*.26));
  if(min(dist.x,dist.y)<.325) {
    vec3 surface=normalize(mix(n,facet,.54*(1.-smoothstep(.135,.205,min(dist.x,dist.y)))));
    colour=brokenEdge(colour,surface,v,damageMap,dist);
  }
  // Compress only the brightest wet reflections to retain detail in the frost.
  vec3 peak=max(colour-.72,vec3(0.));
  colour=colour-peak+.32*(1.-exp(-peak/.32));
  colour=pow(max(colour,vec3(0.)),vec3(1.11));
  colour+=cold*flash*exp(-length(local-impact)*7.)*.6;
  gl_FragColor=vec4(colour,1.);
}
`;

export const sphere =
  orb +
  /* glsl */ `
void main(){
  gl_FragColor = vec4(orbSurface(normalize(world),normalize(cameraPosition-world)),1.);
}`;

export const splinter =
  studio +
  /* glsl */ `
varying float screenY;
void main(){
  vec3 n = normalize(cross(dFdx(world),dFdy(world)));
  vec3 view = normalize(cameraPosition-world);
  vec3 lit = fractureLight(local,n,view);
  lit+=cold*pow(max(0.,1.-abs(dot(view,n))),3.)*.45;
  lit=pow(lit,vec3(1.18));
  #ifdef FLYING
    lit=mix(lit,cold,.67);
  #endif
  float fade = 1.-smoothstep(.55,.79,abs(screenY));
  gl_FragColor = vec4(lit,fade*(.54+.35*(1.-abs(dot(n,view)))));
}`;
