/* Diário dos BNs — Laboratório Digital 3D: shaders GLSL ES 3.00.
   Materiais procedurais (madeira, mármore, tijolo, latão, bobinas), iluminação por pontos, hologramas,
   partículas animadas na GPU, painéis de circuito/osciloscópio e o céu do crepúsculo. */
import { NOISE, post } from '../cosmos/shaders.js';
export { post };

const HASH = `
float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
`;

/* ---------- malha iluminada ---------- */
const MESH_VS = `
uniform mat4 uViewProj; uniform mat4 uModel; uniform vec3 uScale;
in vec3 aPos; in vec3 aNormal; in vec2 aUv;
out vec3 vW; out vec3 vN; out vec2 vUv; out vec3 vL;
void main(){
  vec4 w=uModel*vec4(aPos,1.0);
  vW=w.xyz; vN=normalize(mat3(uModel)*(aNormal/uScale)); vUv=aUv; vL=aPos*uScale;
  gl_Position=uViewProj*w;
}`;

const LIGHTS = `
uniform vec3 uCam; uniform int uNL; uniform vec4 uLP[8]; uniform vec3 uLC[8];
vec3 lightsAt(vec3 W, vec3 N, vec3 V, vec3 diff, vec3 F0, float rough){
  vec3 acc=vec3(0.0);
  float a=max(rough*rough,0.03); float sh=clamp(2.0/(a*a)-2.0,4.0,1500.0);
  for(int i=0;i<8;i++){
    if(i>=uNL) break;
    vec3 L=uLP[i].xyz-W; float d=length(L); L/=max(d,1e-3);
    float x=d/uLP[i].w; float w=clamp(1.0-x*x*x*x,0.0,1.0); float att=w*w/(d*d+1.0);
    float NL=max(dot(N,L),0.0);
    vec3 H=normalize(L+V); float NH=max(dot(N,H),0.0);
    float spec=pow(NH,sh)*(sh+8.0)/25.0;
    acc+=(diff*NL+F0*spec*NL)*uLC[i]*att;
  }
  return acc;
}`;

const MESH_FS = `
${NOISE}
${HASH}
${LIGHTS}
uniform vec3 uColor; uniform vec3 uColor2; uniform vec3 uEmit;
uniform float uMetal; uniform float uRough; uniform float uAlpha; uniform float uTime; uniform float uPS;
uniform float uHL; uniform float uGlass; uniform float uZone; uniform int uPat;
in vec3 vW; in vec3 vN; in vec2 vUv; in vec3 vL;
out vec4 o;

vec3 envCol(vec3 R, float rough){
  float y=R.y;
  vec3 top=mix(vec3(0.10,0.16,0.34),vec3(0.95,0.68,0.40),uZone);
  vec3 hor=mix(vec3(0.55,0.32,0.30),vec3(0.30,0.22,0.16),uZone);
  vec3 bot=mix(vec3(0.03,0.03,0.05),vec3(0.05,0.04,0.03),uZone);
  vec3 c=y>0.0?mix(hor,top,pow(y,0.6)):mix(hor,bot,pow(-y,0.5));
  float strip=smoothstep(0.80,0.92,sin(R.x*4.0+R.z*2.0+1.0)*0.5+0.5)*smoothstep(0.15,0.55,y)*uZone;
  c+=vec3(1.0,0.82,0.55)*strip*0.9*(1.0-rough);
  return c;
}
vec2 triplanar(vec3 W, vec3 N){ vec3 a=abs(N); return a.y>0.7?W.xz:(a.z>a.x?W.xy:W.zy); }

void main(){
  vec3 N=normalize(vN); vec3 V=normalize(uCam-vW);
  if(dot(N,V)<0.0) N=-N;
  vec3 alb=uColor; float rough=uRough; float metal=uMetal; vec3 emit=uEmit; float alpha=uAlpha;
  float glass=uGlass;
  vec2 tp=triplanar(vW,N);

  if(uPat==1){ // madeira
    float n=snoise(vec3(vL.x*1.4,vL.y*9.0,vL.z*9.0));
    float g=0.5+0.5*sin((vL.y+vL.z)*26.0+n*5.0);
    alb=mix(uColor,uColor2,g*0.75)*(0.84+0.16*n); rough=0.5;
  } else if(uPat==2){ // piso de mármore xadrez + trilhas de circuito
    vec2 c=vW.xz/uPS; vec2 f=fract(c); float chk=mod(floor(c.x)+floor(c.y),2.0);
    float edge=smoothstep(0.0,0.03,min(min(f.x,1.0-f.x),min(f.y,1.0-f.y)));
    float vein=snoise(vec3(vW.xz*0.7,chk*7.0))*0.5+0.5;
    alb=mix(uColor,uColor2,chk)*(0.72+0.38*vein)*mix(0.3,1.0,edge); rough=mix(0.55,0.14,edge);
    float inside=step(vW.z,-1.0);
    float line=exp(-pow((abs(vW.x)-6.5)*9.0,2.0))+exp(-pow((abs(vW.x)-12.5)*12.0,2.0))*0.7;
    float pulse=smoothstep(0.55,1.0,sin(vW.z*0.45-uTime*2.2*sign(vW.x+0.001)));
    emit+=vec3(0.10,0.70,1.0)*line*(0.18+1.5*pulse)*inside;
  } else if(uPat==3){ // metal escovado
    float n=snoise(vec3(vL.x*70.0,vL.y*3.0,vL.z*3.0));
    alb=uColor*(0.92+0.08*n); rough=uRough+0.07*n;
  } else if(uPat==4 || uPat==8){ // tijolo (8 = com janelas acesas)
    vec2 p=tp/vec2(1.3,0.5); float row=floor(p.y); p.x+=mod(row,2.0)*0.5; vec2 f=fract(p); vec2 id=floor(p);
    float edge=min(min(f.x*1.3,(1.0-f.x)*1.3),min(f.y*0.5,(1.0-f.y)*0.5));
    float mort=1.0-smoothstep(0.02,0.06,edge); float h=hash21(id);
    alb=mix(uColor*(0.7+0.55*h),vec3(0.20,0.18,0.17),mort); rough=0.92;
    if(uPat==8 && abs(N.z)>0.7){
      vec2 wc=vec2(fract(vW.x/7.0+0.5),fract(vW.y/8.0));
      vec2 cid=vec2(floor(vW.x/7.0+0.5),floor(vW.y/8.0));
      float win=step(0.27,wc.x)*step(wc.x,0.73)*step(0.22,wc.y)*step(wc.y,0.82)*step(1.5,vW.y);
      float mull=max(step(abs(wc.x-0.5),0.025),step(abs(wc.y-0.52),0.02));
      float hh=hash21(cid+3.0);
      float on=step(0.18,hh);
      vec3 glow=mix(vec3(1.0,0.62,0.28),vec3(0.45,0.85,1.0),step(0.82,hh))*(0.8+0.25*sin(uTime*(0.8+hh*2.5)+hh*40.0));
      emit+=glow*win*(1.0-mull)*on*1.35; alb=mix(alb,vec3(0.05,0.04,0.035),win);
    }
  } else if(uPat==5){ // parede interna: lambri de madeira + reboco
    if(vW.y<2.3){
      float n=snoise(vec3(vW.z*1.4,vW.y*9.0,vW.x*9.0));
      float g=0.5+0.5*sin(vW.y*26.0+n*5.0);
      float seam=1.0-smoothstep(0.0,0.05,abs(fract(vW.z/1.6)-0.5)-0.46);
      alb=mix(uColor2,uColor2*0.55,g*0.7)*(0.85+0.15*n)*(1.0-seam*0.55); rough=0.5;
    } else {
      float n=snoise(vec3(vW*0.9))*0.5+0.5; alb=uColor*(0.82+0.18*n); rough=0.92;
      float trim=smoothstep(0.05,0.0,abs(vW.y-2.38)-0.05); alb=mix(alb,vec3(0.75,0.52,0.22),trim); metal=trim; rough=mix(rough,0.35,trim);
    }
  } else if(uPat==6){ // solo digital com grade luminosa
    vec2 gv=vW.xz/uPS; vec2 d=abs(fract(gv-0.5)-0.5)/max(fwidth(gv),vec2(1e-4));
    float line=1.0-min(min(d.x,d.y),1.0);
    float dist=length(vW.xz-uCam.xz); float fade=exp(-dist*0.0105);
    float ring=smoothstep(0.82,1.0,sin(length(vW.xz-vec2(0.0,10.0))*0.16-uTime*0.9));
    float n=snoise(vec3(vW.xz*0.05,0.0))*0.5+0.5;
    alb=uColor*(0.7+0.5*n); rough=0.85;
    emit+=uColor2*line*fade*(0.35+1.4*ring);
  } else if(uPat==7){ // cúpula: vidro com nervuras de latão
    float lon=atan(N.z,N.x); float lat=asin(clamp(N.y,-1.0,1.0));
    float f1=fract(lon*(16.0/6.2831853)); float f2=fract(lat*(5.0/1.5707963));
    float d1=min(f1,1.0-f1)*0.55; float d2=min(f2,1.0-f2)*0.32;
    float rib=1.0-smoothstep(0.008,0.02,min(d1,d2));
    if(rib>0.5){ alb=vec3(0.78,0.56,0.26); metal=1.0; rough=0.3; glass=0.0; alpha=1.0; }
  } else if(uPat==9){ // enrolamento de cobre (bobina)
    float w=0.5+0.5*sin(vL.y*160.0); alb=mix(vec3(0.30,0.10,0.04),vec3(0.95,0.52,0.22),w); metal=0.85; rough=0.38;
  } else if(uPat==10){ // cabo luminoso com pulsos
    float s=smoothstep(0.6,1.0,sin(vUv.x*uPS-uTime*3.2));
    emit=uEmit*(0.15+1.8*s); alb=vec3(0.03,0.04,0.05);
  } else if(uPat==11){ // reboco do teto
    float n=snoise(vec3(vW*0.5))*0.5+0.5; alb=uColor*(0.8+0.2*n); rough=0.95;
  } else if(uPat==13){ // lombadas de livros numa estante
    float rowc=floor((vW.y-0.25)/1.55); float fy=(vW.y-0.25)-rowc*1.55; float bid=floor(vW.z*6.0);
    float hb=hash21(vec2(bid,rowc*3.1+1.0)); float bh=0.55+hb*0.85; float fz=fract(vW.z*6.0);
    float inb=step(0.12,fy)*step(fy,bh)*step(0.04,fz)*step(fz,0.96)*step(0.0,rowc)*step(rowc,3.0);
    vec3 bc=0.5+0.5*cos(6.2831*(vec3(0.0,0.33,0.67)+hash21(vec2(bid,rowc))));
    bc=bc*vec3(0.55,0.38,0.32)+vec3(0.07,0.045,0.035);
    alb=mix(vec3(0.06,0.04,0.028),bc,inb); rough=0.8;
  } else if(uPat==14){ // telhado de cobre oxidado
    float seam=1.0-smoothstep(0.0,0.06,abs(fract(vW.z/1.5)-0.5)-0.44);
    float n=snoise(vec3(vW.x*0.45,vW.z*0.35,vW.y*0.45))*0.5+0.5;
    alb=mix(vec3(0.10,0.38,0.34),vec3(0.52,0.28,0.15),smoothstep(0.55,0.2,n))*(1.0-seam*0.5); metal=0.45; rough=0.55;
  } else if(uPat==15){ // janela com caixilho e vidros luminosos
    vec2 q=vUv; float fr=step(q.x,0.07)+step(0.93,q.x)+step(q.y,0.05)+step(0.95,q.y)+step(abs(q.x-0.5),0.018)+step(abs(q.y-0.38),0.016)+step(abs(q.y-0.7),0.016);
    fr=min(fr,1.0);
    vec3 pane=mix(vec3(0.95,0.60,0.34),vec3(0.35,0.55,1.1),smoothstep(0.0,1.0,q.y))*(0.82+0.25*snoise(vec3(q*3.0,uTime*0.05)));
    alb=mix(vec3(0.05,0.04,0.035),vec3(0.45,0.32,0.15),fr); emit=pane*(1.0-fr)*uPS; metal=fr*0.7; rough=0.5;
  } else if(uPat==12){ // líquido: brilha por dentro e escurece no fundo
    float h=clamp(vL.y*uPS,0.0,1.0); alb=uColor*(0.5+0.7*h);
    float NVv=max(dot(N,V),0.0); emit=uEmit*(0.45+0.9*pow(1.0-NVv,1.5)+0.35*h);
  }

  float NV=max(dot(N,V),0.0);
  vec3 F0=mix(vec3(0.04),alb,metal); vec3 diff=alb*(1.0-metal);
  vec3 Fr=F0+(max(vec3(1.0-rough),F0)-F0)*pow(1.0-NV,5.0);
  vec3 sky=mix(vec3(0.06,0.09,0.19),vec3(0.30,0.22,0.15),uZone);
  vec3 gnd=mix(vec3(0.03,0.025,0.04),vec3(0.08,0.06,0.045),uZone);
  vec3 amb=mix(gnd,sky,N.y*0.5+0.5);
  vec3 col=diff*amb;
  col+=lightsAt(vW,N,V,diff,F0,rough);
  vec3 R=reflect(-V,N);
  col+=envCol(R,rough)*Fr*(1.0-0.65*rough)*(0.35+0.65*metal);
  col+=emit;
  if(glass>0.5){
    float fres=pow(1.0-NV,3.0);
    alpha=clamp(uAlpha+fres*0.65,0.0,0.92);
    col=alb*amb*0.25+envCol(R,0.05)*(0.25+1.2*fres)+lightsAt(vW,N,V,vec3(0.0),vec3(0.9),0.06)*1.4+emit;
  }
  col+=vec3(0.45,0.72,1.0)*uHL*(0.18+pow(1.0-NV,2.0)*1.5);
  float dist=length(uCam-vW);
  vec3 fogC=mix(vec3(0.075,0.055,0.12),vec3(0.20,0.14,0.09),uZone);
  float dens=mix(0.0017,0.0045,uZone);
  col=mix(col,fogC,1.0-exp(-dist*dens));
  o=vec4(col,alpha);
}`;

export const mesh = { vs: MESH_VS, fs: MESH_FS };

/* ---------- holograma (aditivo, grade nas coordenadas UV) ---------- */
export const holo = {
  vs: MESH_VS,
  fs: `
uniform vec3 uCam; uniform vec3 uColor; uniform float uTime; uniform float uI; uniform vec2 uGrid; uniform float uHL;
in vec3 vW; in vec3 vN; in vec2 vUv; in vec3 vL; out vec4 o;
void main(){
  vec3 N=normalize(vN); vec3 V=normalize(uCam-vW);
  float NV=abs(dot(N,V)); float fres=pow(1.0-NV,2.0);
  vec2 gv=vUv*uGrid; vec2 d=abs(fract(gv-0.5)-0.5)/max(fwidth(gv),vec2(1e-4));
  float line=1.0-min(min(d.x,d.y),1.0);
  float scan=0.62+0.38*sin(vW.y*38.0-uTime*4.0);
  float band=smoothstep(0.0,0.5,1.0-abs(fract(vW.y*0.22-uTime*0.12)-0.5)*2.0);
  float flick=0.93+0.07*sin(uTime*41.0+vW.x*3.0);
  float a=(0.05+fres*0.75+line*0.85+band*0.12)*scan*flick*uI*(1.0+uHL*0.8);
  float dist=length(uCam-vW);
  a*=exp(-dist*0.004);
  o=vec4(uColor*a*1.7,clamp(a,0.0,1.0));
}`
};

/* ---------- feixes e luz difusa (laser, raios de sol): faixa suave aditiva ---------- */
export const beam = {
  vs: `uniform mat4 uViewProj; uniform mat4 uModel; in vec3 aPos; in vec3 aNormal; in vec2 aUv; out vec2 vUv; out vec3 vW;
void main(){ vec4 w=uModel*vec4(aPos,1.0); vW=w.xyz; vUv=aUv; gl_Position=uViewProj*w; }`,
  fs: `
uniform vec3 uColor; uniform float uI; uniform float uTime; uniform vec3 uCam; uniform float uShaft; uniform float uSoft;
in vec2 vUv; in vec3 vW; out vec4 o;
void main(){
  float across=abs(vUv.y-0.5)*2.0;
  float a=exp(-across*across*uSoft);
  float along=smoothstep(0.0,0.08,vUv.x)*smoothstep(1.0,0.82,vUv.x);
  if(uShaft>0.5){ a*=0.55+0.45*sin(vUv.x*6.0+vUv.y*3.0+uTime*0.3); along=smoothstep(0.0,0.2,vUv.x)*smoothstep(1.0,0.5,vUv.x); }
  float dist=length(uCam-vW);
  float k=a*along*uI*exp(-dist*0.003);
  o=vec4(uColor*k,k);
}`
};

/* ---------- partículas calculadas na GPU ---------- */
export const particles = {
  vs: `${NOISE}
uniform mat4 uViewProj; uniform vec3 uCam; uniform float uTime; uniform float uFocal; uniform int uMode;
uniform vec3 uA; uniform vec3 uB; uniform vec4 uP; uniform vec3 uColor; uniform float uAmt; uniform float uHL;
in vec3 aPos; in vec4 aData; out vec4 vCol;
void main(){
  vec3 p=aPos; float size=0.05; vec3 col=uColor; float alpha=0.5;
  if(uMode==0){ // poeira em suspensão
    p=uA+(fract(aPos+vec3(sin(uTime*0.07+aData.y*6.28)*0.02,uTime*0.004*(0.4+aData.x),cos(uTime*0.06+aData.z*6.28)*0.02))-0.5)*uP.xyz*2.0;
    size=0.025+aData.x*0.05; alpha=0.5*(0.5+0.5*sin(uTime*(0.5+aData.w)+aData.y*20.0));
  } else if(uMode==1){ // bolhas subindo num líquido
    float s=fract(aData.x+uTime*uP.z*(0.55+aData.y*0.8));
    float ang=aData.z*6.2831; float rr=uP.x*sqrt(aData.w);
    p=uA+vec3(cos(ang)*rr+sin(uTime*2.0+aData.x*30.0)*0.025,s*uP.y,sin(ang)*rr);
    size=(0.035+aData.y*0.05)*(0.6+0.8*s); alpha=smoothstep(0.0,0.1,s)*smoothstep(1.0,0.88,s)*0.95; col=mix(uColor,vec3(1.0),0.5);
  } else if(uMode==2){ // elétrons em órbita com rastro
    float k=aData.x; float ang=uTime*aData.w*(1.9/(1.0+k*0.55))+aData.y*6.2831-aData.z*0.42;
    float R=uP.x*(1.0+k*0.55)*uP.y;
    vec3 q=vec3(cos(ang)*R,0.0,sin(ang)*R*0.62);
    float cz=cos(k*1.05+0.5),sz=sin(k*1.05+0.5); q=vec3(q.x*cz-q.y*sz,q.x*sz+q.y*cz,q.z);
    float cy=cos(k*2.09),sy=sin(k*2.09); q=vec3(q.x*cy+q.z*sy,q.y,-q.x*sy+q.z*cy);
    p=uA+q; size=(0.16-0.12*aData.z)*(1.0+uHL*0.6); alpha=(1.0-aData.z)*(1.0-aData.z); col=mix(vec3(0.6,0.95,1.0),vec3(1.0),1.0-aData.z)*(1.0+uAmt);
  } else if(uMode==3){ // raio elétrico
    vec3 d=uB-uA; float L=length(d); vec3 dir=d/max(L,1e-3);
    vec3 side=normalize(cross(dir,vec3(0.3,1.0,0.2))); vec3 up2=cross(dir,side);
    float sd=aData.y+uP.w; float tq=floor(uTime*17.0+sd*10.0); float s=aData.x; float env=sin(3.14159*s);
    float amp=uP.x*L*0.16;
    vec2 off=vec2(snoise(vec3(s*8.0,sd*13.0,tq)),snoise(vec3(s*8.0+31.0,sd*7.0,tq)))*amp*env;
    p=uA+dir*L*s+side*off.x+up2*off.y;
    float on=step(uP.z,fract(sin(tq*12.9898+sd*78.233)*43758.5453));
    size=0.075+0.07*aData.z; alpha=on*uP.y*(0.55+0.45*aData.z); col=mix(uColor,vec3(1.0),0.55);
  } else if(uMode==4){ // chama
    float life=fract(aData.x+uTime*(0.85+aData.y*0.6)); float a=aData.z*6.28318; float rr=uP.x*(1.0-life*0.82)*sqrt(aData.w);
    p=uA+vec3(cos(a)*rr+sin(uTime*5.0+aData.x*20.0)*0.02*life,life*uP.y,sin(a)*rr);
    size=0.22*(1.0-life*0.65); alpha=smoothstep(0.0,0.06,life)*(1.0-life)*0.85;
    col=mix(vec3(0.35,0.62,1.0)*1.5,vec3(1.0,0.5,0.12)*1.3,smoothstep(0.0,0.55,life));
  } else if(uMode==5){ // trilha do atrator de Lorenz
    float head=fract(uTime*0.035); float dd=fract(head-aData.x);
    p=uA+aPos*uP.x; size=0.045+0.04*pow(1.0-dd,6.0); alpha=0.06+0.94*pow(1.0-dd,4.0);
    col=mix(vec3(1.0,0.55,0.25),vec3(0.35,0.8,1.0),smoothstep(-1.0,1.0,aPos.x));
  } else if(uMode==6){ // estrelas
    p=uCam+aPos; size=0.0; alpha=0.4+0.6*aData.x*(0.6+0.4*sin(uTime*(0.6+aData.y*2.0)+aData.z*30.0)); col=mix(vec3(0.7,0.8,1.0),vec3(1.0,0.88,0.7),aData.w);
  } else if(uMode==7){ // brasas e faíscas que sobem da cúpula
    float s=fract(aData.x+uTime*0.05*(0.5+aData.y)); float a=aData.z*6.2831;
    p=uA+vec3(cos(a)*uP.x*(0.3+aData.w),s*uP.y,sin(a)*uP.x*(0.3+aData.w));
    p+=vec3(snoise(vec3(p.xz*0.1,uTime*0.2)),0.0,snoise(vec3(p.zx*0.1,uTime*0.2+9.0)))*1.2*s;
    size=0.2*(1.0-s*0.5); alpha=smoothstep(0.0,0.08,s)*(1.0-s)*0.9; col=uColor;
  }
  vec4 c=uViewProj*vec4(p,1.0); gl_Position=c;
  float dist=max(c.w,0.1);
  float px=size*uFocal/dist;
  if(uMode==6) px=1.2+aData.x*2.0;
  gl_PointSize=clamp(px,1.0,40.0);
  float soften=clamp(px/1.0,0.0,1.0); // evita cintilar quando o ponto fica menor que 1 pixel
  vCol=vec4(col,alpha*uAmt*mix(0.35,1.0,soften));
}`,
  fs: `in vec4 vCol; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; float a=exp(-r*3.2); o=vec4(vCol.rgb,vCol.a*a); }`
};

/* ---------- rótulos holográficos (billboards com textura de texto) ---------- */
export const label = {
  vs: `uniform mat4 uViewProj; uniform vec3 uC; uniform vec2 uSize; uniform vec3 uRight; uniform vec3 uUp; in vec2 aPos; out vec2 vUv;
void main(){ vec3 p=uC+uRight*aPos.x*uSize.x*0.5+uUp*aPos.y*uSize.y*0.5; vUv=vec2(aPos.x*0.5+0.5,0.5-aPos.y*0.5); gl_Position=uViewProj*vec4(p,1.0); }`,
  fs: `uniform sampler2D uTex; uniform vec3 uColor; uniform float uA; in vec2 vUv; out vec4 o;
void main(){ vec4 t=texture(uTex,vUv); float a=t.a*uA; o=vec4(t.rgb*uColor*1.25,a); }`
};

/* ---------- painéis: circuito, osciloscópio, painel de controle, textura e portal ---------- */
export const screen = {
  vs: `uniform mat4 uViewProj; uniform mat4 uModel; in vec3 aPos; in vec3 aNormal; in vec2 aUv; out vec2 vUv; out vec3 vW;
void main(){ vec4 w=uModel*vec4(aPos,1.0); vW=w.xyz; vUv=aUv; gl_Position=uViewProj*w; }`,
  fs: `${NOISE}
${HASH}
uniform sampler2D uTex; uniform int uMode; uniform float uTime; uniform float uI; uniform vec3 uColor; uniform vec3 uCam; uniform vec2 uAspect; uniform float uHL;
in vec2 vUv; in vec3 vW; out vec4 o;
float seg(float d,float w){ return exp(-d*d/(w*w)); }
void main(){
  vec2 uv=vUv; vec3 col=vec3(0.0); float alpha=1.0;
  float scan=0.9+0.1*sin(uv.y*uAspect.y*0.9+uTime*2.0);
  if(uMode==0){ // placa de circuito com pulsos de corrente
    vec2 g=uv*vec2(36.0,20.0)*uAspect.x; vec2 id=floor(g); vec2 f=fract(g)-0.5; float h=hash21(id);
    float lh=step(abs(f.y),0.045)*step(h,0.55); float lv=step(abs(f.x),0.045)*step(0.38,h);
    float tr=max(lh,lv);
    float pad=smoothstep(0.2,0.16,length(f))*step(0.84,hash21(id+7.0));
    float ph=h*40.0+(lh>0.5?id.x:id.y)*0.55;
    float pulse=pow(0.5+0.5*sin(uTime*3.2+ph),7.0);
    col=vec3(0.006,0.02,0.035)+vec3(0.06,0.55,0.9)*tr*(0.25+1.6*pulse)+vec3(1.0,0.62,0.18)*pad*1.3;
    col*=scan;
  } else if(uMode==1){ // osciloscópio
    vec2 p=uv*2.0-1.0;
    vec2 gr=abs(fract(uv*vec2(10.0,8.0))-0.5); float grid=(1.0-smoothstep(0.0,0.02,min(gr.x,gr.y)))*0.18;
    float w1=0.42*sin(p.x*9.0-uTime*3.0)*(0.7+0.3*sin(uTime*0.7));
    float w2=0.22*sin(p.x*23.0-uTime*5.0+1.3);
    float y=w1+w2*0.6;
    float d=abs(p.y-y); float line=seg(d,0.012)+seg(d,0.06)*0.35;
    float d2=abs(p.y-(0.42*sin(p.x*9.0-uTime*3.0+1.0)*0.5-0.45)); line+=seg(d2,0.01)*0.8;
    col=vec3(0.01,0.04,0.025)+vec3(0.1,1.0,0.5)*(line*1.3+grid);
    col*=scan*(1.0-0.5*dot(p,p)*0.5);
  } else if(uMode==2){ // painel de controle: barras e medidor circular
    vec2 p=uv*2.0-1.0; col=vec3(0.015,0.025,0.04);
    if(uv.x>0.42){
      float bx=(uv.x-0.42)/0.58*16.0; float bi=floor(bx); float bf=fract(bx);
      float hgt=0.22+0.7*(0.5+0.5*sin(uTime*(0.8+hash21(vec2(bi,3.0))*2.2)+bi*1.7));
      float bar=step(0.12,bf)*step(bf,0.88)*step(uv.y,0.08+hgt*0.8)*step(0.08,uv.y);
      float seg2=step(0.35,fract(uv.y*22.0));
      vec3 bc=mix(vec3(0.15,0.9,0.5),vec3(1.0,0.5,0.15),smoothstep(0.55,0.9,uv.y));
      col+=bc*bar*seg2*1.25;
    } else {
      vec2 q=(uv-vec2(0.21,0.5))*vec2(uAspect.y/uAspect.x*0.58,1.0)*2.3; float r=length(q); float a=atan(q.x,q.y);
      float ring=seg(r-0.9,0.03); float ticks=step(0.5,fract(a*9.0/3.14159))*seg(r-0.8,0.05)*step(abs(a),2.35);
      float needleA=sin(uTime*0.9)*1.5; float nd=abs(sin(a-needleA))*r; float needle=seg(nd,0.015)*step(r,0.85)*step(0.0,cos(a-needleA));
      col+=vec3(0.2,0.8,1.0)*(ring*step(abs(a),2.4)*0.9+ticks*0.5)+vec3(1.0,0.45,0.2)*needle*1.6;
    }
    col*=scan;
  } else if(uMode==3){ // textura de texto holográfica (tabela periódica, equações)
    vec4 t=texture(uTex,vec2(uv.x,1.0-uv.y));
    float flick=0.93+0.07*sin(uTime*37.0);
    col=t.rgb*t.a*uI*scan*flick*(1.0+uHL*0.5);
    alpha=t.a;
  } else if(uMode==4){ // portal giratório (arco 7,2 x 11,6)
    float inside=uv.y<=0.69?1.0:step(length(vec2((uv.x-0.5)/0.5,(uv.y-0.69)/0.31)),1.0);
    vec2 q=(uv-vec2(0.5,0.45))*vec2(7.2,11.6)/3.6; float r=length(q); float a=atan(q.y,q.x);
    float n=snoise(vec3(r*1.6-uTime*0.6,a*1.4+r*2.4-uTime*0.3,uTime*0.15))*0.5+0.5;
    float core=exp(-r*r*0.55);
    col=mix(vec3(0.05,0.20,0.55),vec3(1.0,0.72,0.35),n*core+core*0.5)*(0.35+0.75*core)+vec3(0.9,0.8,0.6)*pow(core,4.0)*0.45;
    col+=vec3(0.2,0.6,1.0)*0.18*smoothstep(0.3,1.0,n);
    alpha=inside;
  }
  vec3 rgb=col*uI;
  float dist=length(uCam-vW); rgb*=mix(1.0,exp(-dist*0.004),0.8);
  o=vec4(rgb,alpha);
}`
};

/* ---------- céu do crepúsculo (tela cheia) ---------- */
export const sky = {
  vs: `in vec2 aPos; out vec2 vP; void main(){ vP=aPos; gl_Position=vec4(aPos,1.0,1.0); }`,
  fs: `${NOISE}
${HASH}
uniform mat4 uInvViewProj; uniform vec3 uCam; uniform float uTime; in vec2 vP; out vec4 o;
void main(){
  vec4 a=uInvViewProj*vec4(vP,1.0,1.0); vec3 dir=normalize(a.xyz/a.w-uCam);
  float y=dir.y;
  vec3 hor=vec3(0.92,0.46,0.34)*0.30, mid=vec3(0.22,0.12,0.36)*0.50, top=vec3(0.01,0.02,0.08);
  vec3 c=y<0.0?vec3(0.075,0.055,0.12):mix(hor,mix(mid,top,smoothstep(0.12,0.75,y)),smoothstep(0.0,0.30,y));
  float glow=exp(-pow(abs(dir.x*0.5+dir.z*0.3+0.15),2.0)*3.0)*exp(-abs(y)*7.0); c+=vec3(1.0,0.55,0.32)*glow*0.35;
  // aurora tênue
  float an=snoise(vec3(dir.x*2.2+uTime*0.015,dir.y*7.0,dir.z*2.2));
  float band=smoothstep(0.08,0.22,y)*smoothstep(0.55,0.25,y);
  c+=vec3(0.10,0.75,0.65)*max(an,0.0)*band*0.20;
  // estrelas
  vec3 sc=dir*260.0; vec3 id=floor(sc); float h=hash13(id);
  float st=step(0.9955,h)*smoothstep(0.35,0.0,length(fract(sc)-0.5));
  c+=vec3(0.85,0.9,1.0)*st*smoothstep(0.05,0.30,y)*(0.6+0.4*sin(uTime*(1.0+h*30.0)+h*80.0))*1.6;
  o=vec4(c,1.0);
}`
};

/* ---------- superfície de ondas (interferência de duas fontes) com deslocamento na GPU ---------- */
export const wave = {
  vs: `uniform mat4 uViewProj; uniform mat4 uModel; uniform vec3 uScale; uniform float uTime; uniform float uSep; uniform float uFreq; uniform float uAmp;
in vec3 aPos; in vec3 aNormal; in vec2 aUv; out vec3 vW; out vec3 vN; out vec2 vUv; out vec3 vL;
float H(vec2 p){
  float k=uFreq*9.0, w=uFreq*3.2;
  float d1=length(p-vec2(-uSep,0.0)), d2=length(p-vec2(uSep,0.0));
  float edge=smoothstep(1.0,0.72,length(p));
  return uAmp*edge*(sin(k*d1-uTime*w)/(1.0+3.0*d1)+sin(k*d2-uTime*w)/(1.0+3.0*d2));
}
void main(){
  vec2 p=aPos.xz; float e=0.02;
  float h=H(p); float hx=H(p+vec2(e,0.0))-H(p-vec2(e,0.0)); float hz=H(p+vec2(0.0,e))-H(p-vec2(0.0,e));
  vec3 pos=vec3(p.x,h,p.y); vec3 n=normalize(vec3(-hx/(2.0*e),1.0,-hz/(2.0*e)));
  vec4 w=uModel*vec4(pos,1.0); vW=w.xyz; vN=normalize(mat3(uModel)*(n/uScale)); vUv=aUv; vL=pos*uScale; gl_Position=uViewProj*w;
}`
};
