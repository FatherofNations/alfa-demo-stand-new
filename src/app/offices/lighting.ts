// The studio photographs already have two different rim lights. Keep
// their pixels intact and carry those directions into all adjacent surfaces.
// Coordinates are relative to the seated subject, +X is screen right.
export const practicals = /* glsl */ `
  vec3 leftTint(float upper){
    return mix(vec3(1.,.303,.094),vec3(.092,.932,.966),upper);
  }
  vec3 rightTint(float upper){
    return mix(vec3(.132,1.,.497),vec3(.162,.348,1.),upper);
  }
  float pool(vec2 uv,vec2 origin,vec2 width){
    vec2 d=(uv-origin)/width;
    return exp(-dot(d,d));
  }
  // Light the photographed wall and its reflection with identical pools.
  // Bright pin lights retain a warm core, even on the blue side.
  vec3 relight(vec3 c,vec2 uv,float upper){
    float luma=dot(c,vec3(.24,.62,.14));
    float glow=smoothstep(.57,.98,luma);
    vec3 L=leftTint(upper),R=rightTint(upper);
    vec3 result=c;
    if(upper>.5){
      float ribs=pool(uv,vec2(.342,.591),vec2(.106,.256));
      float wash=pool(uv,vec2(.352,.535),vec2(.146,.285));
      float window=pool(uv,vec2(.604,.549),vec2(.152,.338));
      float blue=pool(uv,vec2(.796,.585),vec2(.229,.288));
      float mullions=smoothstep(.235,.287,uv.x)*(1.-smoothstep(.392,.450,uv.x));
      vec3 fluted=vec3(.029,.069,.083)+pow(max(c.r,.0),1.31)*vec3(.23,1.08,1.14);
      result=mix(result,fluted,.93*ribs*mullions);
      result=mix(result,vec3(.055,.108,.226)+luma*vec3(.47,.726,1.46),
                 min(.74,window*.79+blue*.31));
      result*=vec3(.90,.947,1.);
      result+=L*(.072+.211*luma)*wash+R*(.042+.125*luma)*window;
      result+=R*blue*.058;
    }else{
      float bench=pool(uv,vec2(.349,.521),vec2(.19,.254));
      float canopy=pool(uv,vec2(.672,.564),vec2(.102,.244));
      result*=vec3(1.,.957,.924);
      result=mix(result,luma*vec3(.68,1.15,.953)+vec3(.011,.063,.045),canopy*.92);
      result+=L*bench*(.047+.15*luma)+R*canopy*(.022+.121*luma);
    }
    return mix(result,c,glow*.82);
  }
  // Two vertical sources subtend a wider angle in Y than X. Use the
  // reflected view vector for highlights and the normal for diffuse spill.
  vec3 bounce(vec3 p,vec3 n,vec3 r,float upper,float gloss){
    vec3 q=p*vec3(1.,.48,1.);
    vec3 a=vec3(-95.,25.,-146.)-q, b=vec3(95.,24.,-140.)-q;
    vec3 l=normalize(a),h=normalize(b);
    float falloffL=1./(1.+.000027*dot(a,a));
    float falloffR=1./(1.+.000027*dot(b,b));
    vec3 spec=normalize(r*vec3(1.,.52,1.));
    float key=clamp(dot(spec,l),0.,1.), fill=clamp(dot(spec,h),0.,1.);
    float k=16.+gloss*34.;
    float left=max(0.,dot(n,l))*.179+gloss*(.26*pow(key,5.)+.42*pow(key,k));
    float right=max(0.,dot(n,h))*.17+gloss*(.27*pow(fill,5.)+.47*pow(fill,k));
    return leftTint(upper)*falloffL*left+rightTint(upper)*falloffR*right;
  }
`;
