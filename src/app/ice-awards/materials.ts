import * as T from "three";
import { maxRecession, type makeThaw } from "./thaw";
import type { makeSplits } from "./splits";
import { cupAxis, cupOrb, cupStrikes, type Award } from "./geometry";

const vertex = /* glsl */ `
varying vec3 local, pos, norm;
void main(){
 local=position;
 norm=normalMatrix*normal;
 pos=(modelViewMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*vec4(pos,1.);
}`;
const iceVertex = /* glsl */ `
attribute vec2 cell;
uniform sampler2D launches;
uniform mat3 turn;
uniform float time,arrival;
varying vec3 local,pos;
varying float wall,age;
vec3 rotateQ(vec3 p,vec4 q){return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
void main(){
 int row=int(cell.x);
 vec4 origin=texelFetch(launches,ivec2(0,row),0);
 age=origin.w<0.?-1.:(origin.w==0.?2.:time-origin.w);
 wall=cell.y;
 if(age>.95 || (wall>=0. && age<0. && texelFetch(launches,ivec2(0,int(wall)),0).w<0.)){
  gl_Position=vec4(2.,2.,2.,1.); return;
 }
 local=position;
 pos=turn*position;
 #ifndef CUP
 if(wall<=-4.)pos=turn*(mix(vec3(167.,207.,80.),origin.xyz,arrival)+(position-origin.xyz)*arrival);
 #endif
 if(age>=0.){
  vec4 q=texelFetch(launches,ivec2(1,row),0);
  vec4 v=texelFetch(launches,ivec2(2,row),0);
  vec3 axis=normalize(vec3(cos(v.w*43.),sin(v.w*43.),v.w-.5));
  float a=age*(3.+7.*v.w);
  vec3 spun=rotateQ(position-origin.xyz,vec4(axis*sin(a),cos(a)));
  float flake=mix(1.,.23+.72*v.w*v.w,smoothstep(.02,.23,age));
  pos=rotateQ(origin.xyz+spun*flake*(1.-smoothstep(.5,.95,age)),q)+v.xyz*age;
  pos.y-=820.*age*age;
 }
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
}`;

// Both passes displace the very same vertices. The depth pass selects one
// visible wall so back faces don't stack opaque layers over the portrait.
const meltingVertex = /* glsl */ `
invariant gl_Position;
attribute vec2 cell;
attribute vec3 inset;
uniform sampler2D thaw;
uniform float handleStart;
varying float wall,age,handle;
varying vec3 local,pos,outward;
void main(){
 local=position;
 wall=cell.y;
 age=-1.;
 handle=step(handleStart,cell.x);
 vec2 warmth=texture2D(thaw,position.xy/1024.+.5).rg;
 float heat=mix(warmth.r,warmth.g,handle);
 float loss=${maxRecession}*smoothstep(.15,1.,heat);
 pos=position+inset*loss;
 outward=-inset/max(.01,length(inset));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
}`;

const light = /* glsl */ `
uniform sampler2D frost,structure,reference,portrait;
uniform float time,flash,reveal,smallPerson,angle;
varying vec3 local,pos;
const vec3 cool=vec3(.8,.906,1.);
float shine(vec3 r,vec3 axis,float width){
 return pow(clamp(dot(r,normalize(axis)),0.,1.),width);
}
vec3 boxes(vec3 r){
 return vec3(1.,.945,.887)*shine(r,vec3(-.84,.93,.12),54.)
       + cool*(shine(r,vec3(.96,.54,-.39),76.)+.58*shine(r,vec3(-.12,-1.,-.24),22.))
       +vec3(.9,.95,1.)*exp(-abs(r.x+.75)*69.)*.36;
}
vec2 portraitUV(vec2 p){
 vec2 uv=vec2(.5,.5)+vec2(p.x,p.y/1.427)*.53;
 uv.y+=mix(.055,.027,smallPerson);
 return uv;
}
vec3 person(vec3 base,vec2 p,float opacity){
 vec4 portraitPixel=texture2D(portrait,portraitUV(p));
 return mix(base,portraitPixel.rgb*1.1,portraitPixel.a*opacity*(1.-smoothstep(.85,1.,length(p))));
}
vec3 orbColor(float x){
 vec3 red=mix(vec3(1.,.015,.042),vec3(.009,.98,.46),smoothstep(.66,.99,x));
 return mix(vec3(.029,.36,1.),red,smallPerson);
}
`;
const ice =
  light +
  /* glsl */ `
uniform vec3 impact;
uniform float progress;
uniform sampler2D fissures;
varying float wall,age;
#ifdef CUP
uniform mat3 turn;
uniform vec4 orb;
uniform float damage;
#ifdef MELT
uniform sampler2D thaw, runoff;
uniform float extraction;
varying float handle;
varying vec3 outward;
#else
uniform vec3 strikes[STRIKE_COUNT];
uniform mat3 strikeTurns[STRIKE_COUNT];
uniform float strikeTimes[STRIKE_COUNT];
uniform sampler2D splits;
uniform float strikeCount;
#endif
// In the orthographic view, the front wall and sphere share the same ray.
// Coarse mip levels scatter the portrait through the ice. Only a physical
// gap in the shell exposes the sharp sphere rendered behind it.
vec3 frostedCup(vec3 ice,vec3 normal,float grain,float vein,float softness){
 vec3 ray=(pos-turn*orb.xyz)/orb.w;
 if(ray.z<=0. || dot(ray.xy,ray.xy)>2.25)return ice;
 float gap=max(0.,ray.z-sqrt(max(0.,1.-dot(ray.xy,ray.xy))));
 float softening=softness*exp(-distance(impact,local)*.008);
 float haze=clamp(.47+.25*gap+.32*grain+.31*vein-.39*softening,.12,1.);
 vec2 scatter=vec2(grain-.17,vein-.12)*vec2(.28,.46);
 vec2 p=ray.xy-.085*normal.xy+haze*scatter;
 float radius=length(p);
 float mask=(1.-smoothstep(.78,1.25,radius))*(1.-smoothstep(240.,298.,distance(local,orb.xyz)));
 vec4 blurred=textureLod(portrait,clamp(portraitUV(p),.001,.999),mix(2.1,5.55,haze));
 float rim=exp(-abs(radius-.87)*8.);
 vec2 lightSpot=vec2(abs(p.x)-.55,p.y-.5);
 float glint=exp(-dot(lightSpot,lightSpot)*21.);
 vec3 glow=orbColor(p.x*1.13+.14)*(.49+.38*rim+.13*softness);
 glow+=cool*(.12*rim+.39*glint);
 vec3 transmitted=mix(glow,blurred.rgb*1.12,blurred.a*.9);
 vec3 frost=ice*.59+cool*(.167+grain*.33+vein*.3);
 float visibility=clamp(.7-.35*haze,.2,.6)*smoothstep(0.,.48,ray.z);
 return mix(ice,mix(frost,transmitted,visibility),mask);
}

#ifdef MELT
// Moisture first suppresses the diffuse frost. The remaining wall bends the
// light, becoming optically thinner without a cutoff at the release threshold.
vec4 wetSurface(vec3 ice,vec3 n,float heat,float film,float grain,float vein){
 float wet=smoothstep(.01,.39,heat);
 float loss=${maxRecession}*smoothstep(.15,1.,heat);
 float clear=smoothstep(.18,.985,heat);
 float polish=smoothstep(.08,.81,heat);
 vec2 slope=vec2(dFdx(loss),dFdy(loss))/max(.05,length(dFdx(pos.xy)));
 vec2 ripple=vec2(dFdx(film),dFdy(film))/max(.05,length(dFdx(pos.xy)));
 // Smooth the icy facets into curved glass and bend the normal at the
 // edges of each thin stream. Highlights stay in the studio lights.
 vec3 smoothN=normalize(vec3(outward.xy,max(.14,abs(outward.z))));
 vec3 lens=normalize(mix(n,smoothN,.63*wet)+vec3(5.2*slope-2.6*ripple,0.));
 vec3 r=reflect(vec3(0.,0.,-1.),lens);
 float fresnel=pow(1.-clamp(lens.z,0.,1.),3.);
 float overOrb=(1.-extraction)*smoothstep(0.,42.,pos.z)*(1.-smoothstep(.87,1.08,length((pos.xy-orb.xy)/orb.w)));
 vec3 spec=boxes(r)+cool*(.33*shine(r,vec3(.29,.83,.47),75.)+.53*fresnel);
 float glimmer=exp(-abs(dot(r,vec3(.61,.74,-.27))+.22)*56.);
 float strip=exp(-abs(r.x+.17*r.y-.56)*29.)+.65*exp(-abs(r.y-.83)*38.);
 spec+=cool*(glimmer*.38+strip*(.68-.56*overOrb));
 float thickness=1.-loss;
 // On a silhouette the back wall still collects light. Keep the thin
 // glass legible there even against a nearly black night sky.
 vec3 glass=ice*(.54+.24*thickness)+cool*(.026+grain*.14+vein*.08);
 glass+=(1.-overOrb)*cool*(.078+.18*pow(1.-abs(smoothN.z),1.25)+.13*abs(r.y));
 vec3 ray=(pos-orb.xyz)/orb.w;
 // Refraction diminishes as the wall recedes. The actual sphere is
 // rendered behind this layer, so its highlights survive the transition.
 if(ray.z>0. && dot(ray.xy,ray.xy)<1.33){
   vec2 offset=refract(vec3(0.,0.,-1.),lens,.76).xy;
   vec2 p=ray.xy+offset*(.24*thickness+.029)+vec2(grain-.19,vein-.13)*thickness*.084;
   vec4 face=textureLod(portrait,clamp(portraitUV(p),.001,.999),.4+3.8*thickness);
   vec3 tint=orbColor(p.x)*(.4+.26*length(p));
   vec3 through=mix(tint,face.rgb*1.07,face.a*(1.-smoothstep(.8,1.,length(p))));
   glass=mix(glass,through,(1.-extraction)*(1.-smoothstep(.86,1.08,length(p)))*.83);
 }
 vec3 color=mix(ice,glass,.25*wet+.68*polish);
 float alpha=1.-clear*mix(.48,.89,overOrb)*(1.-.66*fresnel);
 // A moving water trail can optically polish a cold patch below the
 // finger, but it never alters the temperature or thickness there.
 float line=smoothstep(.12,.9,film);
 float rim=clamp(length(ripple)*2.5,0.,1.)*smoothstep(0.,.66,film);
 color=mix(color,ice*vec3(.56,.64,.73)+cool*.035,line*.65);
 float shineWeight=clamp(.24*wet+.52*polish+.37*line+.31*rim,0.,1.);
 vec3 reflection=spec*shineWeight;
 reflection+=cool*rim*(.043+.36*max(0.,lens.x-lens.y*.4));
 float coat=clamp(max(reflection.r,max(reflection.g,reflection.b)),0.,1.);
 alpha=mix(alpha,1.,coat*.85);
 return vec4(color+reflection,alpha);
}
#else
// Reproject the frozen strike pose, not the current screen. Depth rejection
// keeps a split on the near side from being stamped onto the opposite wall.
float cupCracks(){
 float result=0.;
 for(int i=0;i<STRIKE_COUNT;i++){
  if(float(i)>=strikeCount)break;
  float t=clamp((time-strikeTimes[i])/.52,0.,1.);
  vec3 d=local-strikes[i];
  vec3 axis=abs(strikes[i]-orb.xyz);
  vec2 plane=axis.z>max(axis.x,axis.y)?d.xy:axis.x>axis.y?d.zy:d.xz;
  float a=float(i)*1.32;
  vec2 uv=mat2(cos(a),sin(a),-sin(a),cos(a))*plane/560.+.5;
  float line=texture2D(fissures,uv).a;
  float reach=1.-smoothstep(28.,144.,length(d)+(1.-min(1.,t*2.7))*120.);
  vec3 here=strikeTurns[i]*local;
  vec2 grid=vec2(2.,ceil(float(STRIKE_COUNT)*.5));
  vec2 tile=vec2(mod(float(i),grid.x),grid.y-1.-floor(float(i)/grid.x));
  vec4 path=texture2D(splits,(here.xy/1024.+.5+tile)/grid);
  float mask=1.-smoothstep(86.,197.,abs(here.z-(path.g-.5)*1024.));
  float front=smoothstep(-.032,.04,t-path.r);
  float glow=(1.-smoothstep(.0,.18,t-path.r))*(1.-smoothstep(.84,1.,t));
  float streak=path.a*mask*front*(.76+1.55*glow);
  result=max(result,max(streak,line*reach*(.67-.2*t)));
 }
 return result;
}
#endif
#endif
void main(){
 vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
 vec3 axis=abs(normalize(cross(dFdx(local),dFdy(local))));
 vec2 st=(axis.z>.47?local.xy:axis.y>axis.x?local.xz:local.zy)/465.+.5;
 float grain=texture2D(frost,st).r;
 float vein=texture2D(structure,st*1.37).r;
 vec3 r=reflect(vec3(0.,0.,-1.),n);
 float fresnel=pow(1.-abs(n.z),2.5);
 float glint=exp(-abs(dot(r,vec3(.69,.64,-.34))+.27)*45.);
 vec3 sparkle=boxes(r)+.55*boxes(-r)+cool*(.56*glint+.53*fresnel);
 vec3 cut=cool*(.16+grain+vein+.17*abs(n.y))+sparkle*.8;
 // Orthographic UVs are attached to the original curved surface. Remap
 // occluded regions to intact ice, including the rear of the object.
 vec2 uv=local.xy/930.+.5;
 #ifdef CUP
 // The reference has a baked red ball and broken handle on the right.
 // Project the unbroken ice there, keeping the original stem and foot.
 const float axisX=${cupAxis.toFixed(1)};
 uv.x=(axisX+local.x)/930.;
 vec2 mirror=vec2((axisX-abs(local.x))/930.,uv.y);
 mirror.y+=.018*sin(.021*local.y+.008*local.x)*smoothstep(0.,148.,local.z)*smoothstep(0.,98.,local.x);
 vec3 photo=mix(texture2D(reference,uv).rgb,texture2D(reference,mirror).rgb,smoothstep(-48.,0.,local.y));
 vec3 glow=orbColor((local.x-orb.x)/orb.w);
 vec3 tint=mix(glow,cool,.64);
 #else
 vec3 photo=texture2D(reference,uv).rgb;
 float front=dot(local-vec3(-21.,-24.,0.),vec3(.38,.37,.847));
 vec2 mirror=vec2(.37,.45)+vec2(.128,.165)*sin(uv*7.7+local.zz*.007);
 vec3 back=texture2D(reference,mirror).rgb;
 float path=abs(local.y-1.11*local.x)+grain*14.;
 float needle=(1.-smoothstep(25.,59.,path))*(1.-smoothstep(142.,205.,distance(local.xy,vec2(26.,33.))));
 vec3 frostPatch=texture2D(reference,uv-vec2(.125,.057)).rgb;
 if(front>81.)photo=mix(photo,mix(back,frostPatch,.88),needle*(1.-smoothstep(-25.,0.,local.y)));
 if((front<0. && local.y<291.)|| (front>81. && (photo.g>photo.r*1.65 || photo.r>photo.g*1.69)))photo=back;
 if(photo.g>photo.r*1.39||photo.r>1.85*photo.g)photo=back;
 vec3 tint=vec3(.59,1.,.84);
 #endif
 // Use a second face projection wherever the orthographic map becomes
 // tangent. This keeps fine frost visible on the sides during a turn.
 vec2 sideST=vec2(.348,.525)+vec2(.094,.16)*sin((axis.x>axis.y?local.zy:local.xz)*.0093);
 vec3 sideIce=texture2D(reference,sideST).rgb;
 photo=mix(sideIce*.86+cool*(grain*.43+vein*.42),photo,smoothstep(.04,.38,axis.z));
 #ifdef CUP
 // The reference is edge-on at the top and underneath the foot. Use the
 // frost and vein maps in their own horizontal plane for these surfaces.
 float horizontal=smoothstep(.70,.96,axis.y)*max(smoothstep(290.,305.,local.y),1.-smoothstep(-412.,-397.,local.y));
 float radial=length(local.xz)/(local.y>0.?232.:156.);
 float bank=smoothstep(.68,1.,radial+grain*.14);
 photo=mix(photo,cool*(.115+1.26*vein+.76*grain+.23*bank),horizontal);
 #endif
 float valid=smoothstep(.042,.18,max(photo.r,max(photo.g,photo.b)));
 vec3 base=mix(cool*(.23+vein*1.29+grain),photo,valid);
 float exterior=wall== -1.?1.:0.;
 vec3 color=mix(cut,base*(.91+.13*n.z)+sparkle*(.12+grain*.66)+grain*.23,exterior);
 if(wall== -2.)color=mix(color,base,.61)*.73;
 #ifdef CUP
 float innerGlow=exp(-max(0.,length(local-orb.xyz)-orb.w)*.011);
 if(wall== -2.)color*=.46;
 float reflected=wall== -2. ? .38 : mix(.56,.16,exterior);
 color+=glow*innerGlow*reflected*(1.-smoothstep(0.,.32,age));
 #ifdef MELT
 vec2 flow=local.xy/1024.+.5;
 vec2 warmth=texture2D(thaw,flow).rg;
 vec2 film=texture2D(runoff,flow).rg;
 float heat=mix(warmth.r,warmth.g,handle);
 float water=mix(film.r,film.g,handle);
 if(wall== -1.)color=mix(frostedCup(color,n,grain,vein,0.),color,extraction);
 #else
 float softness=damage;
 if(wall== -1. && age<0.)color=frostedCup(color,n,grain,vein,softness);
 #endif
 #else
 if(exterior==0.)color=mix(color,base,.36);
 if(wall== -4.)color=mix(texture2D(reference,uv).rgb,cut,.36)+sparkle*.23;
 #endif
 if(wall== -5.)color=cut*1.14+cool*.13;
 if(age>=0.)color=mix(color,cut,.33)+cool*.11;
 float dist=distance(local,impact);
 #ifdef CUP
 #ifdef MELT
 gl_FragColor=wetSurface(color,n,heat,water,grain,vein);
 return;
 #else
 float crack=age<0.?cupCracks():0.;
 #endif
 #else
 vec3 d=local-impact;
 vec2 plane=abs(impact.z)>100.?d.xy:d.xy+vec2(.57,.4)*d.z;
 float line=texture2D(fissures,plane/560.+.5).a;
 float crack=line*(1.-smoothstep(80.,290.,dist))*smoothstep(.0,.28,progress)*.85;
 #endif
 #ifndef MELT
 #ifdef CUP
 color+=tint*flash*exp(-dist*.018)*.93;
 color=mix(color,vec3(.11,.18,.28),min(.32,crack*.49));
 color+=mix(tint,vec3(1.),.66)*crack;
 #else
 color+=tint*(flash*exp(-dist*.009)*.93+crack);
 #endif
 gl_FragColor=vec4(color,1.);
 #endif
}`;

const jewel =
  light +
  /* glsl */ `
varying vec3 norm;
uniform float damage;
void main(){
 vec3 n=normalize(norm);
 float edge=1.-clamp(n.z,0.,1.);
 vec3 r=reflect(vec3(0.,0.,-1.),n);
 vec2 uv=normalize(local).xy*.45+.5;
 float veins=texture2D(structure,uv).r;
 float beads=texture2D(frost,uv).r;
 vec3 tint=orbColor(n.x);
 vec3 glass=tint*(.22+.26*edge+veins*1.54+beads*.19+.22*flash);
 glass+=tint*(.63*exp(-abs(edge-.72)*25.)+.22*pow(max(0.,n.y),3.));
 glass+=tint*smoothstep(.72,.99,n.x)*(.75+beads);
 // View-space normals keep the same portrait upright throughout the turn.
 glass=person(glass,n.xy,1.);
 // A film of frost softens the very first chips, then clears with the blows.
 float powder=1.-smoothstep(.19,.52,damage);
 if(powder>0.){
  vec4 blurred=textureLod(portrait,portraitUV(n.xy),4.15);
  vec3 mist=mix(tint*.55,blurred.rgb,blurred.a)+cool*(.08+beads*.3);
  glass=mix(glass,mist,.65*powder);
 }
 glass+=boxes(r)*(.34+.68*edge)+shine(r,vec3(.85,.83,-.2),88.)*cool;
 glass+=cool*(.58*pow(edge,5.)+.63*exp(-abs(edge-.81)*60.));
 gl_FragColor=vec4(glass,1.);
}`;
const brass =
  light +
  /* glsl */ `
varying vec3 norm;
uniform vec3 color;
uniform float blade;
void main(){
 vec3 n=normalize(norm);
 vec3 r=reflect(vec3(0.,0.,-1.),n);
 // Wide softboxes with narrow dark studio flags in polished metal.
 vec3 ray=normalize(vec3(pos.xy*.00083,-1.));
 r=reflect(ray,n);
 float strip=.5+.5*sin(r.x*9.+r.y*5.3+r.z*3.1+1.5);
 float patina=texture2D(frost,local.xy/213.+.5).r;
 float shade=.24+.37*strip+.36*pow(strip,7.)+.18*max(0.,n.y)+patina*.48;
 float flag=.8+.2*sin(17.*r.y-3.*r.x+9.*r.z);
 vec3 lit=color*shade*flag;
 float highlight=exp(-abs(r.x+.46*r.y-.31)*22.);
 vec3 ref=boxes(r)+.72*boxes(-r)+vec3(.9,.84,.72)*highlight;
 if(blade>.5){
    float needle=step(color.g,.05)+step(.65,color.b);
    float t=local.y/mix(180.,210.,needle);
    float d=abs(local.x)/max(.001,1.-t);
    float brush=.37+.18*sin(d*2.7)+.23*sin(d*1.19)+.13*sin(1.79*d);
    float ridge=exp(-abs(local.x)*.46);
    float shadow=mix(.39,.91,smoothstep(20.,74.,length(local.xy)));
    lit=color*shadow*(.33+.36*t+.29*step(0.,local.x)+.16*strip+patina*.64);
    lit*=mix(.48+.86*brush,1.,needle);
    lit+=vec3(.92,.78,.56)*(ridge*.57+.61*exp(-abs(d-mix(19.,28.,needle))*.62));
    ref*=.18;
 }
 gl_FragColor=vec4(lit+ref*mix(color,vec3(1.),.49),1.);
}`;
const dial =
  light +
  /* glsl */ `
varying vec3 norm;
void main(){
 vec2 p=local.xy/247.;
 float rr=length(p);
 float a=atan(p.y,p.x);
 vec2 st=p*.44+.5;
 float patina=texture2D(structure,st).r+texture2D(frost,st*1.74).r*.29;
 vec3 enamel=vec3(.006,.107,.064)*(.76+patina*4.9+.43*sin(a*4.))*(1.-smoothstep(.82,1.,rr)*.72);
 vec3 gold=vec3(.99,.647,.228)*(.59+.27*sin(a*8.)+.21*p.y);
 float idx=round(a*19.09859);
 float major=1.-step(.4,mod(idx,5.));
 float tick=(1.-smoothstep(.0016+major*.002,.0045+major*.0018,abs(a-idx*.05235988)))*step(.87-.06*major,rr)*step(rr,.97);
 float circles=max((1.-smoothstep(.002,.006,abs(rr-.462)))*(1.-reveal),1.-smoothstep(.002,.006,abs(rr-.989)));
 vec3 col=mix(enamel,gold,max(circles,tick));
 float shadow=abs(dot(vec2(cos(angle),sin(angle)),p+vec2(-.024,.07)));
 col*=mix(1.-.78*(1.-smoothstep(.0,.175,shadow))*(1.-smoothstep(.5,.91,rr)),1.,reveal);
 col*=1.-.56*(1.-smoothstep(.0,.31,rr))*(1.-reveal);
 col+=vec3(.24,.41,.32)*patina*patina;
 col=mix(col,col.bgr*vec3(.69,1.04,1.65)+vec3(.01,.048,.12),reveal*(1.-smallPerson)*(1.-smoothstep(.61,.85,rr)));
 col=person(col,p/.86,reveal);
 col+=.13*boxes(reflect(vec3(0.,0.,-1.),normalize(norm)))+vec3(.26,.41,.29)*flash;
 gl_FragColor=vec4(col,1.);
}`;
// The narrow end sticks to the wall. A brighter lower caustic and a
// reflected softbox separate each clear drop from its darker contact edge.
export function waterMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 normalView;
      void main(){
        vec3 p=position;
        p.xz*=1.-.24*p.y;
        mat3 basis=mat3(instanceMatrix);
        normalView=normalMatrix*basis*(vec3(normal.x,normal.y*.86+.16,normal.z)/
          max(vec3(.001),vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 normalView;
      void main(){
        vec3 v=normalize(normalView);
        float edge=pow(1.-clamp(v.z,0.,1.),1.8);
        float shine=pow(max(0.,dot(v,normalize(vec3(-.44,.55,.71)))),19.);
        float bounce=pow(max(0.,dot(v,normalize(vec3(.32,-.73,.61)))),8.);
        float shadow=smoothstep(.15,.83,1.-v.z)*(1.-edge);
        vec3 water=vec3(.085,.15,.21)+vec3(.8,.9,1.)*(edge+shine*1.5+.93*bounce);
        float alpha=.075+.7*edge+.46*shadow+.91*shine+.64*bounce;
        gl_FragColor=vec4(water,min(1.,alpha));
      }`,
  });
}

export function makeMaterials(
  kind: Award,
  launches: T.Texture,
  maps: T.Texture[],
  fissures: T.Texture | null,
  small: boolean,
  splits: ReturnType<typeof makeSplits> | null,
  thaw: ReturnType<typeof makeThaw> | null,
  runoff?: T.Texture,
) {
  const [reference, frost, structure, portrait] = maps;
  const uniforms = {
    reference: { value: reference },
    frost: { value: frost },
    structure: { value: structure },
    portrait: { value: portrait },
    fissures: { value: fissures },
    smallPerson: { value: +small },
    orb: { value: new T.Vector4(...cupOrb.center.toArray(), cupOrb.radius) },
    turn: { value: new T.Matrix3() },
    time: { value: 0 },
    launches: { value: launches },
    impact: { value: new T.Vector3(5000, 0, 0) },
    arrival: { value: 0 },
    flash: { value: 0 },
    angle: { value: 0 },
    progress: { value: 0 },
    damage: { value: 0 },
    thaw: { value: thaw?.map },
    runoff: { value: runoff },
    extraction: { value: 0 },
    handleStart: { value: thaw?.handleStart },
    strikeCount: { value: 0 },
    strikeTurns: { value: splits?.turns },
    strikeTimes: { value: splits?.times },
    splits: { value: splits?.atlas },
    strikes: { value: cupStrikes.map(() => new T.Vector3()) },
    reveal: { value: 0 },
  };
  const metal = (r: number, g: number, b: number, blade = 0) =>
    new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: brass,
      uniforms: { ...uniforms, blade: { value: blade }, color: { value: new T.Vector3(r, g, b) } },
      side: T.DoubleSide,
    });
  return {
    depth: thaw
      ? new T.ShaderMaterial({
          uniforms,
          vertexShader: meltingVertex,
          fragmentShader: "void main(){gl_FragColor=vec4(0.);}",
          side: T.DoubleSide,
          colorWrite: false,
        })
      : null,
    shell: new T.ShaderMaterial({
      uniforms,
      vertexShader: thaw ? meltingVertex : iceVertex,
      fragmentShader: ice,
      defines: kind === "cup" ? { CUP: 1, STRIKE_COUNT: cupStrikes.length, ...(thaw && { MELT: 1 }) } : {},
      side: T.DoubleSide,
      transparent: !!thaw,
      depthWrite: !thaw,
      forceSinglePass: !!thaw,
    }),
    jewel: new T.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: jewel }),
    dial: new T.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: dial }),
    brass: metal(0.88, 0.632, 0.315),
    dark: metal(0.47, 0.24, 0.08),
    goldLeaf: metal(0.88, 0.632, 0.315, 1),
    red: metal(0.85, 0.022, 0.042, 1),
    ivory: metal(0.95, 0.845, 0.67, 1),
  };
}
export type Materials = ReturnType<typeof makeMaterials>;
