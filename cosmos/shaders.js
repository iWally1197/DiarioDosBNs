/* Diário dos BNs — shaders GLSL do Modo Interativo (WebGL2 / GLSL ES 3.00). */

/* Ruído simplex 3D — Ashima Arts / Ian McEwan, licença MIT. */
export const NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 nr=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p,int oct){float a=0.5,s=0.0;for(int i=0;i<8;i++){if(i>=oct)break;s+=a*snoise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=0.5;}return s;}
float hash13(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 blackbody(float k){ // k: temperatura em milhares de kelvin (aproximação visual)
  float t=clamp(log2(k/1.5)/log2(40.0/1.5),0.0,1.0);
  vec3 c=mix(vec3(1.0,0.22,0.04),vec3(1.0,0.55,0.18),smoothstep(0.0,0.18,t));
  c=mix(c,vec3(1.0,0.86,0.68),smoothstep(0.15,0.38,t));
  c=mix(c,vec3(0.86,0.9,1.0),smoothstep(0.36,0.6,t));
  c=mix(c,vec3(0.62,0.74,1.0),smoothstep(0.58,1.0,t));
  return c;
}
`;

const BILLBOARD = `
uniform mat4 uView;
vec3 camRight(){return vec3(uView[0][0],uView[1][0],uView[2][0]);}
vec3 camUp(){return vec3(uView[0][1],uView[1][1],uView[2][1]);}
`;

/* ---------- Céu distante (tela cheia) ---------- */
export const sky = {
  vs: `in vec2 aPos; out vec2 vNdc; void main(){vNdc=aPos;gl_Position=vec4(aPos,0.9999,1.0);}`,
  fs: `${NOISE}
uniform mat4 uInvViewProj; uniform vec3 uCamPos; uniform float uTime; uniform float uDepth;
in vec2 vNdc; out vec4 o;
void main(){
  vec4 a=uInvViewProj*vec4(vNdc,-1.0,1.0); vec4 b=uInvViewProj*vec4(vNdc,1.0,1.0);
  vec3 d=normalize(b.xyz/b.w-a.xyz/a.w);
  // faixa galáctica tênue e inclinada
  float band=exp(-pow(dot(d,normalize(vec3(0.25,1.0,0.18)))*3.2,2.0));
  float n=fbm(d*3.0+vec3(0.0,0.0,uDepth*0.00002),5)*0.5+0.5;
  vec3 col=vec3(0.010,0.012,0.022);
  col+=band*(0.03+0.07*n)*mix(vec3(0.35,0.42,0.75),vec3(0.75,0.55,0.45),n);
  float neb=smoothstep(0.55,0.95,fbm(d*1.6+7.0,4)*0.5+0.5);
  col+=neb*vec3(0.06,0.02,0.07)*(1.0-uDepth*0.00008);
  // estrelas distantes de fundo (procedurais)
  vec3 g=d*420.0; vec3 id=floor(g); float h=hash13(id);
  vec3 f=fract(g)-0.5; float s=step(0.9935,h)*smoothstep(0.32,0.0,length(f))*(0.4+0.6*hash13(id+3.1));
  col+=s*mix(vec3(0.7,0.8,1.0),vec3(1.0,0.85,0.7),hash13(id+7.7))*1.6;
  o=vec4(col,1.0);
}`
};

/* ---------- Campo de estrelas em camadas (pontos) ---------- */
export const stars = {
  vs: `
uniform mat4 uViewProj; uniform vec3 uCamPos; uniform float uTime; uniform float uPx; uniform float uMotion;
in vec3 aPos; in vec4 aData; out vec3 vColor; out float vAlpha;
vec3 tempColor(float t){return mix(mix(vec3(1.0,0.62,0.38),vec3(1.0,0.95,0.88),smoothstep(0.0,0.5,t)),vec3(0.66,0.78,1.0),smoothstep(0.5,1.0,t));}
void main(){
  vec4 c=uViewProj*vec4(aPos,1.0); gl_Position=c;
  float dist=length(aPos-uCamPos);
  float tw=0.75+0.25*sin(uTime*uMotion*(1.0+aData.z*3.0)+aData.z*40.0);
  float sz=aData.x*uPx*(900.0/max(dist,1.0));
  gl_PointSize=clamp(sz,1.0,40.0*uPx);
  vColor=tempColor(aData.y)*(1.0+aData.w*1.5);
  vAlpha=tw*clamp(sz,0.4,1.0)*smoothstep(26000.0,9000.0,dist)*smoothstep(2.0,30.0,dist);
}`,
  fs: `in vec3 vColor; in float vAlpha; out vec4 o;
void main(){vec2 p=gl_PointCoord*2.0-1.0; float r=dot(p,p); if(r>1.0)discard;
  float core=exp(-r*9.0); float glow=exp(-r*2.5)*0.35;
  o=vec4(vColor*(core*2.2+glow),(core+glow)*vAlpha);}`
};

/* ---------- Poeira cósmica que acompanha a câmera e reage ao cursor ---------- */
export const dust = {
  vs: `
uniform mat4 uViewProj; uniform vec3 uCamPos; uniform float uTime; uniform float uPx; uniform vec2 uMouse; uniform float uRepel; uniform float uBox;
in vec3 aPos; in vec4 aData; out float vA; out vec3 vC;
void main(){
  vec3 w=uCamPos+(fract(aPos-uCamPos/uBox+vec3(0.0,0.0,uTime*0.002*aData.z))-0.5)*uBox;
  vec4 c=uViewProj*vec4(w,1.0);
  vec2 ndc=c.xy/c.w; vec2 dm=ndc-uMouse; float dl=length(dm);
  ndc+=normalize(dm+1e-4)*uRepel*0.12*exp(-dl*dl*14.0);
  c.xy=ndc*c.w; gl_Position=c;
  float dist=length(w-uCamPos);
  gl_PointSize=clamp(aData.x*uPx*60.0/max(dist,1.0),1.0,9.0*uPx);
  vA=smoothstep(uBox*0.5,uBox*0.2,dist)*smoothstep(1.0,6.0,dist)*aData.y;
  vC=mix(vec3(0.7,0.8,1.0),vec3(1.0,0.8,0.6),aData.w);
}`,
  fs: `in float vA; in vec3 vC; out vec4 o; void main(){vec2 p=gl_PointCoord*2.0-1.0; float r=dot(p,p); if(r>1.0)discard; o=vec4(vC,exp(-r*3.0)*vA*0.7);}`
};

/* ---------- Estrela: superfície de plasma animada ---------- */
export const starSurface = {
  vs: `uniform mat4 uViewProj; uniform mat4 uModel; in vec3 aPos; out vec3 vLocal; out vec3 vWorld; out vec3 vN;
void main(){vLocal=aPos; vec4 w=uModel*vec4(aPos,1.0); vWorld=w.xyz; vN=normalize(mat3(uModel)*aPos); gl_Position=uViewProj*w;}`,
  fs: `${NOISE}
uniform float uTime; uniform vec3 uCamPos; uniform vec3 uHot; uniform vec3 uCool; uniform float uIntensity; uniform float uSeed; uniform float uHighlight; uniform int uOct;
in vec3 vLocal; in vec3 vWorld; in vec3 vN; out vec4 o;
void main(){
  vec3 p=vLocal*2.4+uSeed;
  float t=uTime*0.06;
  float gran=fbm(p*3.0+vec3(t,t*0.7,-t),uOct)*0.5+0.5;          // granulação
  float cells=abs(snoise(p*7.0+t*2.0));                        // células de convecção
  float spots=smoothstep(0.80,0.9,snoise(p*1.7+vec3(0.0,t*0.2,uSeed))*0.5+0.5); // manchas
  float v=gran*0.75+0.25*(1.0-cells);
  vec3 col=mix(uCool,uHot,v)*(1.0-spots*0.55);
  vec3 V=normalize(uCamPos-vWorld); float mu=max(dot(normalize(vN),V),0.0);
  col*=0.45+0.55*pow(mu,0.45);                                 // escurecimento de limbo
  col+=uHighlight*0.6*pow(1.0-mu,3.0)*uHot;
  o=vec4(col*uIntensity,1.0);
}`
};

/* ---------- Coroa / brilho (billboard) ---------- */
export const corona = {
  vs: `${BILLBOARD}
uniform mat4 uViewProj; uniform vec3 uCenter; uniform float uSize; in vec2 aPos; out vec2 vUv;
void main(){vUv=aPos; vec3 w=uCenter+(camRight()*aPos.x+camUp()*aPos.y)*uSize; gl_Position=uViewProj*vec4(w,1.0);}`,
  fs: `${NOISE}
uniform float uTime; uniform vec3 uColor; uniform float uInner; uniform float uStrength; uniform float uRays;
in vec2 vUv; out vec4 o;
void main(){
  float r=length(vUv); if(r>1.0||r<uInner*0.97)discard;
  float a=atan(vUv.y,vUv.x+1e-5);
  float rays=0.6+0.4*(snoise(vec3(cos(a)*2.0,sin(a)*2.0,uTime*0.05))*0.5+0.5);
  rays=mix(1.0,rays,uRays);
  float x=max(r-uInner,0.0)/(1.0-uInner);
  float glow=exp(-x*5.0/rays)*0.9+exp(-x*1.6)*0.25;
  glow*=smoothstep(1.0,0.85,r);
  o=vec4(uColor*glow*uStrength,glow);
}`
};

/* ---------- Protuberâncias (arcos de plasma instanciados) ---------- */
export const prominence = {
  vs: `
uniform mat4 uViewProj; uniform vec3 uCenter; uniform float uRadius; uniform float uTime; uniform float uMotion;
in vec2 aArc; in vec4 aInst; out vec2 vArc; out float vLife;
void main(){
  float th=aInst.x, ph=aInst.y, span=aInst.z, phase=aInst.w;
  vec3 n=vec3(sin(th)*cos(ph),cos(th),sin(th)*sin(ph));
  vec3 t=normalize(cross(n,abs(n.y)<0.9?vec3(0,1,0):vec3(1,0,0))); vec3 b=cross(n,t);
  float cyc=fract(uTime*uMotion*0.035+phase);
  float grow=smoothstep(0.0,0.35,cyc)*(1.0-smoothstep(0.75,1.0,cyc));
  float s=aArc.x; float ang=(s-0.5)*span;
  float h=uRadius*(0.06+0.32*grow)*sin(3.14159*s);
  vec3 base=n*cos(ang)+t*sin(ang);
  vec3 pos=uCenter+base*(uRadius*0.995+h)+b*aArc.y*uRadius*0.025*(0.5+grow);
  vArc=aArc; vLife=grow; gl_Position=uViewProj*vec4(pos,1.0);
}`,
  fs: `${NOISE}
uniform float uTime; in vec2 vArc; in float vLife; out vec4 o;
void main(){
  float edge=1.0-abs(vArc.y); float flow=snoise(vec3(vArc.x*8.0-uTime*0.4,vArc.y*2.0,uTime*0.1))*0.5+0.5;
  float a=pow(edge,1.5)*(0.35+0.65*flow)*vLife*smoothstep(0.0,0.08,vArc.x)*smoothstep(1.0,0.92,vArc.x);
  o=vec4(vec3(1.0,0.45,0.15)*2.6*(0.6+flow),a);
}`
};

/* ---------- Partículas energéticas / órbitas genéricas (pontos calculados na GPU) ---------- */
export const ejecta = {
  vs: `
uniform mat4 uViewProj; uniform vec3 uCamPos; uniform vec3 uCenter; uniform float uRadius; uniform float uTime; uniform float uPx; uniform float uMotion;
in vec3 aPos; in vec4 aData; out float vA; out float vT;
void main(){
  float life=fract(uTime*uMotion*aData.x+aData.y);
  vec3 w=uCenter+normalize(aPos)*uRadius*(1.02+life*1.6);
  gl_Position=uViewProj*vec4(w,1.0);
  float dist=length(w-uCamPos);
  gl_PointSize=clamp(aData.z*uPx*500.0/max(dist,1.0),1.0,6.0*uPx);
  vA=(1.0-life)*smoothstep(0.0,0.1,life); vT=life;
}`,
  fs: `in float vA; in float vT; out vec4 o; void main(){vec2 p=gl_PointCoord*2.0-1.0; float r=dot(p,p); if(r>1.0)discard;
  o=vec4(mix(vec3(1.0,0.85,0.5),vec3(1.0,0.35,0.1),vT)*2.0,exp(-r*3.0)*vA*0.8);}`
};

/* ---------- Planetas (rochoso, oceânico, gasoso, gelado) ---------- */
export const planet = {
  vs: `uniform mat4 uViewProj; uniform mat4 uModel; in vec3 aPos; out vec3 vLocal; out vec3 vWorld; out vec3 vN;
void main(){vLocal=aPos; vec4 w=uModel*vec4(aPos,1.0); vWorld=w.xyz; vN=normalize(mat3(uModel)*aPos); gl_Position=uViewProj*w;}`,
  fs: `${NOISE}
uniform vec3 uCamPos; uniform vec3 uLightPos; uniform vec3 uLightColor; uniform int uType; uniform float uSeed;
uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uHighlight; uniform float uTime; uniform int uOct; uniform mat4 uModel;
in vec3 vLocal; in vec3 vWorld; in vec3 vN; out vec4 o;
float height(vec3 p){
  if(uType==2) return 0.0;
  float h=fbm(p*1.7+uSeed,uOct);
  if(uType==0){ // crateras
    vec3 q=p*3.0+uSeed; vec3 id=floor(q); vec3 f=fract(q)-0.5; float r=hash13(id);
    float cr=smoothstep(0.32,0.18,length(f))*step(0.62,r);
    h-=cr*0.35; h+=smoothstep(0.36,0.30,length(f))*step(0.62,r)*0.18;
  }
  return h;
}
void main(){
  vec3 p=normalize(vLocal);
  vec3 N=normalize(vN);
  // relevo: normal perturbada pelo gradiente do ruído
  float e=0.02; float h=height(p);
  if(uType!=2){
    vec3 t=normalize(cross(p,vec3(0.0,1.0,0.0)+1e-3)); vec3 b=cross(p,t);
    float hx=height(normalize(p+t*e)), hy=height(normalize(p+b*e));
    vec3 dn=normalize(p-(t*(hx-h)+b*(hy-h))*(uType==1?1.2:3.2));
    N=normalize(mat3(uModel)*dn);
  }
  vec3 L=normalize(uLightPos-vWorld); vec3 V=normalize(uCamPos-vWorld);
  float diff=max(dot(N,L),0.0);
  vec3 col;
  float spec=0.0;
  if(uType==0){ col=mix(uA,uB,smoothstep(-0.4,0.5,h)); col=mix(col,uC,smoothstep(0.35,0.7,h)); }
  else if(uType==1){
    float land=smoothstep(0.02,0.06,h);
    vec3 ocean=mix(uA*0.55,uA,smoothstep(-0.6,0.02,h));
    vec3 ground=mix(uB,uC,smoothstep(0.1,0.55,h));
    col=mix(ocean,ground,land);
    float ice=smoothstep(0.78,0.86,abs(p.y)+h*0.1); col=mix(col,vec3(0.92,0.95,1.0),ice);
    spec=(1.0-land)*(1.0-ice)*pow(max(dot(reflect(-L,N),V),0.0),40.0)*0.9;
  }
  else if(uType==2){
    float lat=p.y+0.08*fbm(p*vec3(2.0,6.0,2.0)+vec3(uTime*0.01,0.0,uSeed),uOct);
    float bands=sin(lat*18.0+uSeed)*0.5+0.5; float fine=sin(lat*55.0+fbm(p*4.0,3)*3.0)*0.5+0.5;
    col=mix(uA,uB,bands); col=mix(col,uC,fine*0.35);
    vec3 sp=p-normalize(vec3(0.6,-0.32,0.75)); float storm=smoothstep(0.28,0.0,length(sp*vec3(1.0,1.8,1.0)));
    col=mix(col,vec3(0.78,0.35,0.22),storm*0.8);
  }
  else { col=mix(uA,uB,smoothstep(-0.3,0.4,h)); col=mix(col,uC,smoothstep(0.4,0.8,abs(p.y))); spec=pow(max(dot(reflect(-L,N),V),0.0),20.0)*0.3; }
  float night=0.025;
  vec3 lit=col*(diff*uLightColor+night)+spec*uLightColor;
  float rim=pow(1.0-max(dot(N,V),0.0),3.0);
  lit+=uHighlight*rim*vec3(0.6,0.8,1.2)*1.6;
  o=vec4(lit,1.0);
}`
};

/* ---------- Nuvens ---------- */
export const clouds = {
  vs: planet.vs,
  fs: `${NOISE}
uniform vec3 uCamPos; uniform vec3 uLightPos; uniform float uTime; uniform float uSeed; uniform int uOct;
in vec3 vLocal; in vec3 vWorld; in vec3 vN; out vec4 o;
void main(){
  vec3 p=normalize(vLocal);
  float c=fbm(p*2.6+vec3(uTime*0.012,0.0,uSeed),uOct)*0.5+0.5; c=smoothstep(0.52,0.78,c);
  vec3 N=normalize(vN); vec3 L=normalize(uLightPos-vWorld);
  float d=max(dot(N,L),0.0);
  o=vec4(vec3(1.0)*(d*1.1+0.02),c*0.9);
}`
};

/* ---------- Atmosfera (casca com brilho de Fresnel) ---------- */
export const atmosphere = {
  vs: planet.vs,
  fs: `uniform vec3 uCamPos; uniform vec3 uLightPos; uniform vec3 uColor; uniform float uStrength;
in vec3 vLocal; in vec3 vWorld; in vec3 vN; out vec4 o;
void main(){
  vec3 N=normalize(vN); vec3 V=normalize(uCamPos-vWorld); vec3 L=normalize(uLightPos-vWorld);
  float f=pow(1.0-abs(dot(N,V)),2.6);
  float lit=smoothstep(-0.35,0.6,dot(N,L));
  o=vec4(uColor*f*lit*uStrength,f*lit);
}`
};

/* ---------- Anéis com sombra do planeta ---------- */
export const ring = {
  vs: `uniform mat4 uViewProj; uniform mat4 uModel; in vec3 aPos; in vec2 aUv; out vec2 vUv; out vec3 vWorld;
void main(){vUv=aUv; vec4 w=uModel*vec4(aPos,1.0); vWorld=w.xyz; gl_Position=uViewProj*w;}`,
  fs: `${NOISE}
uniform vec3 uLightPos; uniform vec3 uPlanet; uniform float uPlanetR; uniform vec3 uA; uniform vec3 uB; uniform float uSeed;
in vec2 vUv; in vec3 vWorld; out vec4 o;
void main(){
  float r=vUv.y;
  float bands=snoise(vec3(r*38.0,uSeed,0.0))*0.5+0.5; float fine=snoise(vec3(r*160.0,uSeed*2.0,1.0))*0.5+0.5;
  float gap=smoothstep(0.02,0.0,abs(r-0.62))+smoothstep(0.012,0.0,abs(r-0.31));
  float dens=clamp(bands*0.8+fine*0.35,0.0,1.0)*(1.0-gap)*smoothstep(0.0,0.05,r)*smoothstep(1.0,0.9,r);
  vec3 L=normalize(uLightPos-vWorld);
  vec3 oc=vWorld-uPlanet; float b=dot(oc,L); float c=dot(oc,oc)-uPlanetR*uPlanetR; float h=b*b-c;
  float shadow=(h>0.0 && -b-sqrt(h)>0.0)?0.12:1.0;
  vec3 col=mix(uA,uB,fine)*shadow;
  o=vec4(col,dens*0.85);
}`
};

/* ---------- Asteroides instanciados (órbitas na GPU) ---------- */
export const asteroids = {
  vs: `${NOISE}
uniform mat4 uViewProj; uniform vec3 uCenter; uniform float uTime; uniform float uMotion;
in vec3 aPos; in vec4 aOrbit; in vec4 aRock; out vec3 vWorld; out float vShade;
mat3 rotAxis(vec3 a,float t){a=normalize(a);float c=cos(t),s=sin(t),k=1.0-c;return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);}
void main(){
  vec3 p=aPos*(1.0+0.35*snoise(aPos*1.8+aRock.y*13.0));
  p=rotAxis(vec3(aRock.y,1.0-aRock.y,0.5),uTime*uMotion*aRock.z)*p*aRock.x;
  float ang=aOrbit.y+uTime*uMotion*aOrbit.z;
  vec3 orbit=vec3(cos(ang)*aOrbit.x,aRock.w+sin(ang*2.0+aOrbit.w*9.0)*aOrbit.w,sin(ang)*aOrbit.x);
  vec3 w=uCenter+orbit+p; vWorld=w; vShade=0.6+0.4*fract(aRock.y*7.0);
  gl_Position=uViewProj*vec4(w,1.0);
}`,
  fs: `uniform vec3 uLightPos; uniform vec3 uLightColor; in vec3 vWorld; in float vShade; out vec4 o;
void main(){ vec3 N=normalize(cross(dFdx(vWorld),dFdy(vWorld))); vec3 L=normalize(uLightPos-vWorld);
  float d=max(dot(N,L),0.0); vec3 c=vec3(0.24,0.21,0.19)*vShade; o=vec4(c*(d*uLightColor+0.03),1.0);}`
};

/* ---------- Sprites volumétricos (nebulosa, galáxias distantes) — quads instanciados ---------- */
export const cloudSprites = {
  vs: `${BILLBOARD}
uniform mat4 uViewProj; uniform vec3 uCamPos; uniform float uTime; uniform vec2 uMouse; uniform float uRepel; uniform float uMotion;
in vec2 aPos; in vec4 aInst; in vec4 aData; out vec2 vUv; out vec4 vData; out float vFade;
void main(){
  vec3 center=aInst.xyz+vec3(sin(uTime*uMotion*0.03+aData.z*6.0),cos(uTime*uMotion*0.025+aData.z*4.0),0.0)*aInst.w*0.08;
  float ang=aData.z*6.283+uTime*uMotion*0.01*(aData.z-0.5);
  vec2 c=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*aPos;
  vec3 w=center+(camRight()*c.x+camUp()*c.y)*aInst.w;
  vec4 clip=uViewProj*vec4(w,1.0);
  vec2 ndc=clip.xy/clip.w; vec2 dm=ndc-uMouse; ndc+=normalize(dm+1e-4)*uRepel*0.05*exp(-dot(dm,dm)*6.0); clip.xy=ndc*clip.w;
  gl_Position=clip; vUv=aPos; vData=aData;
  float dist=length(center-uCamPos);
  vFade=smoothstep(aInst.w*0.25,aInst.w*1.3,dist)*smoothstep(16000.0,6000.0,dist);
}`,
  fs: `${NOISE}
uniform float uTime; uniform vec3 uColA; uniform vec3 uColB; uniform vec3 uColC; uniform float uGain; uniform float uMotion;
in vec2 vUv; in vec4 vData; in float vFade; out vec4 o;
void main(){
  float r=length(vUv); if(r>1.0)discard;
  float n=fbm(vec3(vUv*1.6,vData.z*10.0+uTime*uMotion*0.015),4)*0.5+0.5;
  float a=smoothstep(1.0,0.1,r)*smoothstep(0.3,0.9,n)*vData.w;
  vec3 col=mix(uColA,uColB,vData.x); col=mix(col,uColC,smoothstep(0.6,0.95,n)*vData.y);
  o=vec4(col*uGain*(0.6+n),a*vFade);
}`
};

/* ---------- Galáxia espiral em partículas, com rotação diferencial ---------- */
export const galaxy = {
  vs: `
uniform mat4 uViewProj; uniform mat4 uModel; uniform vec3 uCamPos; uniform float uTime; uniform float uPx; uniform float uMotion; uniform float uScale;
in vec3 aPos; in vec4 aData; out vec3 vC; out float vA;
void main(){
  float r=aPos.x; float th=aPos.y-uTime*uMotion*0.02/(0.15+sqrt(r));
  vec3 lp=vec3(cos(th)*r,aPos.z,sin(th)*r)*uScale;
  vec4 w=uModel*vec4(lp,1.0); gl_Position=uViewProj*w;
  float dist=length(w.xyz-uCamPos);
  gl_PointSize=clamp(aData.x*uPx*uScale*14.0/max(dist,1.0),1.0,7.0*uPx);
  vec3 core=vec3(1.0,0.86,0.62), arm=vec3(0.62,0.74,1.0), hii=vec3(1.0,0.45,0.65);
  vC=mix(core,arm,smoothstep(0.08,0.5,r)); vC=mix(vC,hii,aData.y)*(0.7+aData.z);
  vA=aData.w*smoothstep(1.0,0.75,r)*smoothstep(80.0,900.0,dist);
}`,
  fs: `in vec3 vC; in float vA; out vec4 o; void main(){vec2 p=gl_PointCoord*2.0-1.0; float r=dot(p,p); if(r>1.0)discard; o=vec4(vC*0.9,exp(-r*3.5)*vA);}`
};

/* ---------- Partículas em órbita do buraco negro (arrasto de referenciais ilustrativo) ---------- */
export const infall = {
  vs: `
uniform mat4 uViewProj; uniform mat4 uModel; uniform vec3 uCamPos; uniform float uTime; uniform float uPx; uniform float uMotion; uniform float uRs;
in vec3 aPos; in vec4 aData; out float vA; out float vHot;
void main(){
  float life=fract(uTime*uMotion*aData.x*0.03+aData.y);
  float r=mix(aPos.x,2.2,life*life);                        // espiral lenta para dentro
  float omega=1.0/pow(r,1.5)*(1.0+1.6/(r*r));                // mais rápido perto (arrasto ilustrativo)
  float th=aPos.y+uTime*uMotion*omega*0.9;
  vec3 lp=vec3(cos(th)*r,aPos.z*(1.0-life)*r*0.06,sin(th)*r)*uRs;
  vec4 w=uModel*vec4(lp,1.0); gl_Position=uViewProj*w;
  float dist=length(w.xyz-uCamPos);
  gl_PointSize=clamp(aData.z*uPx*uRs*20.0/max(dist,1.0),1.0,5.0*uPx);
  vA=smoothstep(0.0,0.1,life)*smoothstep(1.0,0.85,life); vHot=1.0-r/aPos.x;
}`,
  fs: `in float vA; in float vHot; out vec4 o; void main(){vec2 p=gl_PointCoord*2.0-1.0; float r=dot(p,p); if(r>1.0)discard;
  o=vec4(mix(vec3(1.0,0.55,0.25),vec3(0.8,0.85,1.0),vHot)*2.2,exp(-r*3.0)*vA*0.7);}`
};

/* ---------- Ergosfera (visualização ilustrativa) ---------- */
export const ergosphere = {
  vs: `uniform mat4 uViewProj; uniform mat4 uModel; in vec3 aPos; out vec3 vLocal; out vec3 vWorld; out vec3 vN;
void main(){vLocal=aPos; // achatamento: mais largo no equador, tocando o horizonte nos polos
  float k=mix(1.0,0.55,aPos.y*aPos.y); vec3 p=vec3(aPos.x,aPos.y*0.6,aPos.z)*(0.75+0.25*k);
  vec4 w=uModel*vec4(p,1.0); vWorld=w.xyz; vN=normalize(mat3(uModel)*aPos); gl_Position=uViewProj*w;}`,
  fs: `uniform vec3 uCamPos; uniform float uTime; uniform float uMotion; uniform float uStrength;
in vec3 vLocal; in vec3 vWorld; in vec3 vN; out vec4 o;
void main(){
  vec3 N=normalize(vN); vec3 V=normalize(uCamPos-vWorld); float f=pow(1.0-abs(dot(N,V)),2.0);
  float lon=atan(vLocal.z,vLocal.x+1e-6); float lat=vLocal.y;
  float lines=smoothstep(0.92,1.0,sin(lon*14.0+uTime*uMotion*0.8*(1.0-abs(lat)))*0.5+0.5);
  float grid=smoothstep(0.96,1.0,sin(lat*22.0)*0.5+0.5);
  float a=(f*0.25+lines*0.35+grid*0.15)*uStrength;
  o=vec4(vec3(0.45,0.62,1.0)*a*1.6,a);
}`
};

/* ---------- Grade de curvatura do espaço-tempo (paraboloide de Flamm) ---------- */
export const grid = {
  vs: `uniform mat4 uViewProj; uniform mat4 uModel; uniform vec3 uCamPos; in vec3 aPos; out float vA;
void main(){vec4 w=uModel*vec4(aPos,1.0); gl_Position=uViewProj*w; float r=length(aPos.xz); vA=smoothstep(30.0,8.0,r)*smoothstep(1.2,2.5,r);}`,
  fs: `uniform float uStrength; in float vA; out vec4 o; void main(){o=vec4(vec3(0.35,0.55,1.0)*vA*uStrength,vA*uStrength);}`
};

/* ---------- Galáxias distantes (sprites procedurais instanciados) ---------- */
export const farGalaxies = {
  vs: `${BILLBOARD}
uniform mat4 uViewProj; uniform vec3 uCamPos; uniform float uTime; uniform float uMotion;
in vec2 aPos; in vec4 aInst; in vec4 aData; out vec2 vUv; out vec4 vData; out float vFade;
void main(){
  float tilt=aData.z*3.14; vec2 c=aPos;
  vec3 w=aInst.xyz+(camRight()*c.x+camUp()*c.y)*aInst.w;
  gl_Position=uViewProj*vec4(w,1.0); vUv=aPos; vData=aData;
  float dist=length(aInst.xyz-uCamPos); vFade=smoothstep(aInst.w*0.6,aInst.w*3.0,dist)*smoothstep(26000.0,12000.0,dist);
}`,
  fs: `${NOISE}
uniform float uTime; uniform float uMotion; in vec2 vUv; in vec4 vData; in float vFade; out vec4 o;
void main(){
  float ang=vData.z*6.283; mat2 R=mat2(cos(ang),-sin(ang),sin(ang),cos(ang));
  vec2 p=R*vUv; p.y/=mix(0.25,1.0,vData.w);           // inclinação aparente
  float r=length(p); if(r>1.0)discard;
  float th=atan(p.y,p.x+1e-5)+uTime*uMotion*0.02;
  float arms=vData.x>0.5 ? (0.5+0.5*sin(2.0*th-r*9.0)) : 1.0;
  float body=exp(-r*(vData.x>0.5?3.2:4.5))*(0.5+0.5*arms);
  float core=exp(-r*r*60.0);
  vec3 col=mix(vec3(1.0,0.82,0.6),vec3(0.65,0.75,1.0),vData.y*smoothstep(0.1,0.6,r));
  float a=(body+core)*vFade;
  o=vec4(col*(body*1.2+core*2.5),a);
}`
};

/* ---------- Teia cósmica / filamentos (pontos) ---------- */
export const web = {
  vs: `uniform mat4 uViewProj; uniform vec3 uCamPos; uniform float uPx; uniform float uTime; uniform float uMotion;
in vec3 aPos; in vec4 aData; out float vA; out vec3 vC;
void main(){ vec3 w=aPos+vec3(sin(uTime*uMotion*0.02+aData.z*30.0),0.0,cos(uTime*uMotion*0.02+aData.z*20.0))*aData.x*2.0;
  gl_Position=uViewProj*vec4(w,1.0); float dist=length(w-uCamPos);
  gl_PointSize=clamp(aData.x*uPx*1400.0/max(dist,1.0),1.0,6.0*uPx);
  vA=aData.y*smoothstep(30000.0,10000.0,dist); vC=mix(vec3(0.45,0.55,1.0),vec3(1.0,0.75,0.9),aData.w);}`,
  fs: `in float vA; in vec3 vC; out vec4 o; void main(){vec2 p=gl_PointCoord*2.0-1.0; float r=dot(p,p); if(r>1.0)discard; o=vec4(vC*1.3,exp(-r*3.0)*vA);}`
};

/* ---------- Buraco negro: traçado de raios com curvatura da luz (tela cheia) ---------- */
export const blackHole = {
  vs: `in vec2 aPos; out vec2 vNdc; void main(){vNdc=aPos; gl_Position=vec4(aPos,0.0,1.0);}`,
  fs: `${NOISE}
uniform sampler2D uScene; uniform mat4 uInvViewProj; uniform mat4 uViewProj; uniform vec3 uCamPos;
uniform vec3 uCenter; uniform float uRs; uniform mat4 uDiskRot; uniform float uTime; uniform float uMotion;
uniform int uSteps; uniform float uInfluence; uniform float uDiskIn; uniform float uDiskOut; uniform float uDiskGain; uniform float uHighlight;
in vec2 vNdc; out vec4 o;
vec2 toUv(vec3 dirW){ vec4 c=uViewProj*vec4(uCamPos+dirW*4000.0,1.0); if(c.w<=0.0) return vec2(-1.0); return c.xy/c.w*0.5+0.5; }
vec3 sampleDir(vec3 dirW){ vec2 uv=toUv(dirW);
  if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0){ // fora da tela: estrelas procedurais
    vec3 g=dirW*380.0; vec3 id=floor(g); float h=hash13(id); return vec3(step(0.995,h)*smoothstep(0.35,0.0,length(fract(g)-0.5)))*1.4+vec3(0.01,0.012,0.02); }
  return texture(uScene,uv).rgb; }
vec4 disk(vec3 hit,vec3 v){
  float r=length(hit.xz); if(r<uDiskIn||r>uDiskOut) return vec4(0.0);
  float ang=atan(hit.z,hit.x+1e-6);
  float omega=1.0/pow(r,1.5);
  float rot=ang-uTime*uMotion*omega*1.6;
  vec2 q=vec2(cos(rot),sin(rot))*r;
  float n=fbm(vec3(q*0.9,r*0.35+uTime*uMotion*0.02),4)*0.5+0.5;
  float streak=snoise(vec3(r*3.0,rot*2.0,0.0))*0.5+0.5;
  float temp=pow(uDiskIn/r,0.75)*pow(max(1.0-sqrt(uDiskIn/r)*0.98,0.0),0.25)*2.6;
  vec3 tang=normalize(vec3(-sin(ang),0.0,cos(ang)));
  float beta=clamp(sqrt(0.5/max(r-1.0,0.5)),0.0,0.7);
  float cosT=dot(tang,-normalize(v));
  float D=sqrt(1.0-beta*beta)/(1.0-beta*cosT);                // fator Doppler relativístico
  float g=D*sqrt(max(1.0-1.0/r,0.02));                        // + desvio gravitacional para o vermelho
  // rampa térmica do disco: vermelho-escuro na borda, laranja, amarelo e branco-azulado por dentro
  float heat=clamp(temp*0.75*g,0.0,1.6);
  vec3 c0=vec3(0.45,0.05,0.01), c1=vec3(1.0,0.32,0.05), c2=vec3(1.0,0.7,0.32), c3=vec3(1.0,0.93,0.85), c4=vec3(0.75,0.85,1.0);
  vec3 ramp=mix(c0,c1,smoothstep(0.0,0.3,heat)); ramp=mix(ramp,c2,smoothstep(0.3,0.65,heat)); ramp=mix(ramp,c3,smoothstep(0.65,1.0,heat)); ramp=mix(ramp,c4,smoothstep(1.0,1.5,heat));
  vec3 col=ramp*pow(g,2.5)*(0.25+0.9*temp)*uDiskGain*(0.35+1.1*n*streak);
  float a=smoothstep(uDiskIn,uDiskIn*1.12,r)*smoothstep(uDiskOut,uDiskOut*0.75,r)*(0.55+0.45*n);
  return vec4(col,clamp(a,0.0,0.97));
}
void main(){
  vec4 A=uInvViewProj*vec4(vNdc,-1.0,1.0); vec4 B=uInvViewProj*vec4(vNdc,1.0,1.0);
  vec3 dirW=normalize(B.xyz/B.w-A.xyz/A.w);
  vec3 toC=uCenter-uCamPos; float along=dot(toC,dirW);
  vec3 perp=toC-dirW*along; float bWorld=length(perp); float b=bWorld/uRs;
  // fora da esfera de influência: deflexão de campo fraco, alfa = 2 r_s / b
  if(b>uInfluence || along<0.0){
    vec3 d=dirW;
    if(along>0.0){ float alpha=2.0/b; d=normalize(dirW+normalize(perp)*alpha); }
    o=vec4(sampleDir(d),1.0); return;
  }
  // dentro: integra a trajetória do fóton (Schwarzschild, unidades de r_s)
  mat3 R=mat3(uDiskRot); mat3 Ri=transpose(R);
  vec3 ro=R*((uCamPos-uCenter)/uRs); vec3 rd=R*dirW;
  float bq=dot(ro,rd); float c=dot(ro,ro)-uInfluence*uInfluence; float h=bq*bq-c;
  float t0=max(-bq-sqrt(max(h,0.0)),0.0);
  vec3 p=ro+rd*t0; vec3 v=rd;
  vec3 L=cross(p,v); float h2=dot(L,L);
  vec3 col=vec3(0.0); float trans=1.0; bool captured=false;
  for(int i=0;i<400;i++){
    if(i>=uSteps) break;
    float r=length(p);
    float dt=clamp(0.09*r*r/(1.0+r),0.025,1.6);
    vec3 pPrev=p;
    vec3 acc=-1.5*h2*p/pow(r,5.0);
    v+=acc*dt; p+=v*dt;                                      // Euler semi-implícito
    if(pPrev.y*p.y<0.0){
      float f=pPrev.y/(pPrev.y-p.y); vec3 hit=mix(pPrev,p,f);
      vec4 dc=disk(hit,v); col+=trans*dc.rgb*dc.a; trans*=1.0-dc.a;
    }
    if(r<1.0){captured=true;break;}
    if(r>uInfluence*1.02 && dot(p,v)>0.0) break;
    if(trans<0.02) break;
  }
  vec3 bg=captured?vec3(0.0):sampleDir(normalize(Ri*v));
  vec3 outc=col+trans*bg;
  // anel de fótons sutil e realce de seleção
  outc+=uHighlight*0.25*vec3(0.5,0.7,1.0)*smoothstep(3.0,2.5,b)*smoothstep(2.4,2.6,b);
  o=vec4(outc,1.0);
}`
};

/* ---------- Pós-processamento ---------- */
export const post = {
  vs: `in vec2 aPos; out vec2 vUv; void main(){vUv=aPos*0.5+0.5; gl_Position=vec4(aPos,0.0,1.0);}`,
  copy: `uniform sampler2D uTex; in vec2 vUv; out vec4 o; void main(){o=texture(uTex,vUv);}`,
  bright: `uniform sampler2D uTex; uniform vec2 uTexel; uniform float uThreshold; in vec2 vUv; out vec4 o;
void main(){ vec3 c=vec3(0.0);
  c+=texture(uTex,vUv+uTexel*vec2(-1.0,-1.0)).rgb; c+=texture(uTex,vUv+uTexel*vec2(1.0,-1.0)).rgb;
  c+=texture(uTex,vUv+uTexel*vec2(-1.0,1.0)).rgb; c+=texture(uTex,vUv+uTexel*vec2(1.0,1.0)).rgb; c*=0.25; if(any(isnan(c))||any(isinf(c))) c=vec3(0.0); c=clamp(c,0.0,64.0);
  float l=max(max(c.r,c.g),c.b); float k=smoothstep(uThreshold,uThreshold*2.2,l); o=vec4(c*k,1.0);}`,
  blur: `uniform sampler2D uTex; uniform vec2 uDir; in vec2 vUv; out vec4 o;
void main(){ vec3 c=texture(uTex,vUv).rgb*0.227;
  c+=(texture(uTex,vUv+uDir*1.385).rgb+texture(uTex,vUv-uDir*1.385).rgb)*0.316;
  c+=(texture(uTex,vUv+uDir*3.23).rgb+texture(uTex,vUv-uDir*3.23).rgb)*0.070; o=vec4(c,1.0);}`,
  composite: `${NOISE}
uniform sampler2D uTex; uniform sampler2D uBloom; uniform float uBloomGain; uniform float uExposure; uniform float uTime;
uniform vec4 uHeat; uniform float uAspect; uniform float uFade;
in vec2 vUv; out vec4 o;
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}
void main(){
  vec2 uv=vUv;
  if(uHeat.w>0.0){ // ondas de calor perto da estrela
    vec2 d=(uv-uHeat.xy)*vec2(uAspect,1.0); float r=length(d);
    float ring=smoothstep(uHeat.z*1.6,uHeat.z,r)*smoothstep(uHeat.z*0.85,uHeat.z*1.02,r);
    uv+=vec2(snoise(vec3(uv*40.0,uTime*0.6)),snoise(vec3(uv*40.0+7.0,uTime*0.6)))*0.0025*ring*uHeat.w;
  }
  vec3 c=texture(uTex,uv).rgb+texture(uBloom,uv).rgb*uBloomGain;
  if(any(isnan(c))||any(isinf(c))) c=vec3(0.0); c=max(c,0.0);
  c=aces(c*uExposure);
  vec2 vq=vUv-0.5; c*=1.0-dot(vq,vq)*0.55;
  c=pow(c,vec3(1.0/2.2));
  c+=(hash13(vec3(gl_FragCoord.xy,uTime))-0.5)/255.0;    // pontilhado contra faixas
  o=vec4(c*uFade,1.0);
}`
};
