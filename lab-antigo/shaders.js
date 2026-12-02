/* Diário dos BNs — Laboratório Antigo: shaders GLSL ES 3.00.
   Materiais procedurais (madeira envelhecida, assoalho, latão com pátina, lambri, estantes, quadro de giz),
   sol que entra pelas janelas com caixilhos (máscara analítica + sombras de móveis), poeira volumétrica,
   letras 3D por campo de distância, telas de tubo, partículas e pós-processamento de película. */
import { NOISE, post as basePost } from '../cosmos/shaders.js';

/* ---------- luz do sol pelas janelas (usável no vértice e no fragmento) ---------- */
const SUN = `
uniform vec3 uSunDir; uniform vec3 uSunCol;
uniform vec4 uWinA[8]; uniform int uNWA; uniform vec4 uWinB[8]; uniform int uNWB; uniform vec4 uWall;
uniform vec4 uOcc0[10]; uniform vec4 uOcc1[10]; uniform int uNO;
float paneMask(vec2 h, vec4 w, float soft){
  float r=(w.z-w.x)*0.5; float cx=(w.x+w.z)*0.5; float topY=w.w-r;
  float inX=smoothstep(w.x-soft,w.x+soft,h.x)*smoothstep(w.z+soft,w.z-soft,h.x);
  float inY=smoothstep(w.y-soft,w.y+soft,h.y);
  float arch=h.y<topY?1.0:smoothstep(r+soft,r-soft,length(h-vec2(cx,topY)));
  vec2 cell=vec2((w.z-w.x)/3.0,(topY-w.y)/4.0);
  vec2 q=(h-vec2(w.x,w.y))/cell;
  vec2 f=(0.5-abs(fract(q)-0.5))*cell;
  float bar=smoothstep(0.02-soft*0.4,0.02+soft*0.4+0.004,min(f.x,f.y));
  float spoke=smoothstep(0.018,0.03+soft*0.5,abs(h.x-cx))*step(topY,h.y)+step(h.y,topY);
  return inX*inY*arch*bar*min(spoke,1.0);
}
bool hitBox(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax){
  vec3 inv=1.0/rd; vec3 t0=(bmin-ro)*inv, t1=(bmax-ro)*inv;
  vec3 tn=min(t0,t1), tf=max(t0,t1);
  float a=max(max(tn.x,tn.y),tn.z), b=min(min(tf.x,tf.y),tf.z);
  return b>max(a,0.003);
}
float sunVis(vec3 p, bool occl){
  float m=0.0;
  if(p.z>uWall.x && p.x<uWall.w){
    float t=(p.z-uWall.x)/uSunDir.z; vec2 h=(p-uSunDir*t).xy; float soft=0.012+t*0.010;
    for(int i=0;i<8;i++){ if(i>=uNWA) break; m+=paneMask(h,uWinA[i],soft); }
  }
  if(p.z>uWall.y && p.x>uWall.z && p.z<uWall.y+21.0){
    float t=(p.z-uWall.y)/uSunDir.z; vec2 h=(p-uSunDir*t).xy; float soft=0.012+t*0.010;
    for(int i=0;i<8;i++){ if(i>=uNWB) break; m+=paneMask(h,uWinB[i],soft); }
  }
  m=min(m,1.0);
  if(occl && m>0.001){
    for(int i=0;i<10;i++){ if(i>=uNO) break; if(hitBox(p,-uSunDir,uOcc0[i].xyz,uOcc1[i].xyz)){ m=0.0; break; } }
  }
  return m;
}`;

/* ---------- iluminação (somente fragmento) ---------- */
const LIGHT = `
uniform vec3 uCam; uniform float uTime;
uniform int uNL; uniform vec4 uLP[8]; uniform vec3 uLC[8]; uniform vec4 uLD[8];
uniform vec3 uAmbUp; uniform vec3 uAmbDn; uniform vec4 uHaze; uniform vec2 uScat;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 lightsAt(vec3 W, vec3 N, vec3 V, vec3 diff, vec3 F0, float rough){
  vec3 acc=vec3(0.0);
  float a=max(rough*rough,0.02); float sh=clamp(2.0/(a*a)-2.0,4.0,2000.0);
  for(int i=0;i<8;i++){
    if(i>=uNL) break;
    vec3 L=uLP[i].xyz-W; float d=length(L); L/=max(d,1e-3);
    float x=d/uLP[i].w; float w=clamp(1.0-x*x*x*x,0.0,1.0); float att=w*w/(d*d+1.0);
    if(uLD[i].w>-1.5){ float c=dot(-L,uLD[i].xyz); att*=smoothstep(uLD[i].w,mix(uLD[i].w,1.0,0.35),c); }
    float NL=max(dot(N,L),0.0); if(NL<=0.0||att<=0.0) continue;
    vec3 H=normalize(L+V); float NH=max(dot(N,H),0.0);
    float spec=pow(NH,sh)*(sh+8.0)/25.0;
    acc+=(diff+F0*spec)*NL*uLC[i]*att;
  }
  return acc;
}
vec3 sunAt(vec3 W, vec3 N, vec3 V, vec3 diff, vec3 F0, float rough){
  vec3 L=-uSunDir; float NL=dot(N,L); if(NL<=0.0) return vec3(0.0);
  float s=sunVis(W,true); if(s<=0.0) return vec3(0.0);
  float a=max(rough*rough,0.02); float sh=clamp(2.0/(a*a)-2.0,4.0,2000.0);
  vec3 H=normalize(L+V); float spec=pow(max(dot(N,H),0.0),sh)*(sh+8.0)/25.0;
  return (diff+F0*spec)*NL*uSunCol*s;
}
vec3 envCol(vec3 R, float rough){
  float y=R.y;
  vec3 c=mix(uAmbDn*1.4,uAmbUp*2.2,smoothstep(-0.4,0.6,y));
  float win=pow(max(dot(R,-uSunDir),0.0),mix(24.0,4.0,rough));
  c+=vec3(1.0,0.82,0.58)*win*2.2*length(uSunCol)*0.2;
  float lamps=smoothstep(0.55,0.95,y)*(0.6+0.4*sin(R.x*7.0)*sin(R.z*5.0));
  c+=vec3(1.0,0.7,0.4)*lamps*0.5;
  return c;
}
vec3 inscatter(vec3 ro, vec3 pw){
  if(uScat.y<0.5) return vec3(0.0);
  vec3 d=pw-ro; float L=length(d); d/=max(L,1e-3);
  float Lm=min(L,30.0); int n=int(uScat.y);
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+vec2(floor(fract(uTime*0.37)*64.0)*5.588238),vec2(0.06711056,0.00583715))));
  float acc=0.0;
  for(int i=0;i<24;i++){ if(i>=n) break; float t=(float(i)+j)/float(n)*Lm; acc+=sunVis(ro+d*t,false); }
  acc*=Lm/float(n);
  float mu=-dot(d,uSunDir); float g=0.62;
  float ph=(1.0-g*g)/pow(1.0+g*g-2.0*g*mu,1.5)*0.08+0.05;
  return uSunCol*acc*uScat.x*ph;
}
vec3 finish(vec3 col, vec3 W){
  float d=length(uCam-W);
  col=mix(col,uHaze.rgb,1.0-exp(-d*uHaze.w));
  return col+inscatter(uCam,W);
}`;

/* ---------- malha iluminada ---------- */
const MESH_VS = `
uniform mat4 uViewProj; uniform mat4 uModel; uniform vec3 uScale; uniform vec3 uLScale; uniform int uDeform; uniform vec4 uDefP;
in vec3 aPos; in vec3 aNormal; in vec2 aUv; in vec3 aLocal;
out vec3 vW; out vec3 vN; out vec2 vUv; out vec3 vL;
void main(){
  vec3 p=aPos; vec3 n=aNormal;
  if(uDeform==1){ // página virando em torno da lombada (x=0)
    float x=p.x; float th=uDefP.x+uDefP.y*x*sin(uDefP.x);
    float dth=uDefP.y*sin(uDefP.x);
    p=vec3(cos(th)*x,p.y,sin(th)*x+0.002*x);
    vec3 tx=vec3(cos(th)-x*sin(th)*dth,0.0,sin(th)+x*cos(th)*dth);
    n=normalize(cross(tx,vec3(0.0,1.0,0.0)));
  }
  vec4 w=uModel*vec4(p,1.0);
  vW=w.xyz; vN=normalize(mat3(uModel)*(n/uScale)); vUv=aUv; vL=aLocal*uLScale;
  gl_Position=uViewProj*w;
}`;

const MESH_FS = `
${NOISE}
${SUN}
${LIGHT}
uniform vec3 uColor; uniform vec3 uColor2; uniform vec3 uEmit; uniform vec4 uExtra;
uniform float uMetal; uniform float uRough; uniform float uAlpha; uniform float uPS; uniform float uHL;
uniform float uGlass; uniform int uPat; uniform int uGrain; uniform float uReveal; uniform sampler2D uTex;
in vec3 vW; in vec3 vN; in vec2 vUv; in vec3 vL;
out vec4 o;

vec3 woodCol(vec3 q, vec3 c1, vec3 c2, out float fine){
  float n=snoise(vec3(q.x*0.5,q.y*5.0,q.z*5.0));
  float rings=sin((q.y*1.1+q.z*1.4)*24.0+n*5.0+snoise(q*vec3(0.3,2.0,2.0))*3.0);
  fine=snoise(vec3(q.x*1.2,q.y*70.0,q.z*70.0));
  float g=smoothstep(-0.6,1.0,rings)*0.7+0.18*fine;
  return mix(c1,c2,clamp(g,0.0,1.0))*(0.86+0.14*n);
}

void main(){
  vec3 N=normalize(vN); vec3 V=normalize(uCam-vW);
  if(dot(N,V)<0.0) N=-N;
  vec3 alb=uColor; float rough=uRough; float metal=uMetal; vec3 emit=uEmit; float alpha=uAlpha; float ao=1.0; float sheen=0.0;
  vec3 q=vL*uPS; if(uGrain==1) q=q.yzx; else if(uGrain==2) q=q.zxy;

  if(uPat==0){
    alb*=0.93+0.07*snoise(vL*2.7);
  } else if(uPat==1){ // madeira envelhecida, veios no eixo local
    float fine; alb=woodCol(q,uColor,uColor2,fine); rough=uRough+0.12*fine;
  } else if(uPat==2){ // assoalho de tábuas corridas (mundo)
    float pw=uExtra.x, pl=uExtra.y; vec2 w=vW.xz;
    float row=floor(w.y/pw); float off=h21(vec2(row,3.1))*pl; float col=floor((w.x+off)/pl);
    vec2 f=vec2(fract((w.x+off)/pl),fract(w.y/pw));
    float seam=smoothstep(0.0,0.006,min(f.y,1.0-f.y)*pw)*smoothstep(0.0,0.004,min(f.x,1.0-f.x)*pl);
    float id=h21(vec2(row,col));
    float fine; vec3 wc=woodCol(vec3(w.x*0.6+id*9.0,w.y*0.6,id*7.0+w.y),uColor,uColor2,fine);
    float wear=smoothstep(0.2,0.9,snoise(vec3(w*0.35,1.7))*0.5+0.5);
    alb=wc*(0.72+0.45*id)*mix(0.35,1.0,seam)*mix(1.0,1.18,wear);
    rough=mix(0.78,0.34,seam)+0.12*wear+0.06*fine;
  } else if(uPat==3){ // latão, cobre e bronze com pátina
    float sc=snoise(vec3(vL.x*90.0,vL.y*3.0,vL.z*3.0));
    float pat=smoothstep(0.30,0.85,snoise(vL*uPS*1.6)*0.5+0.5+snoise(vL*uPS*7.0)*0.15)*uExtra.x;
    alb=mix(uColor*(0.9+0.1*sc),uColor2,pat*0.85); metal=mix(uMetal,0.05,pat); rough=mix(uRough+0.06*sc,0.85,pat);
  } else if(uPat==4){ // parede de madeira: lambri com almofadas, tábuas verticais e friso de reboco
    float y=vW.y-uExtra.x; float s=abs(N.x)>0.5?vW.z:vW.x;
    float fine;
    if(y<1.04){
      float px=fract(s/1.15+0.5); float py=(y-0.12)/0.8;
      float bx=min(px,1.0-px)*1.15; float by=min(py,1.0-py)*0.8;
      float e=min(bx,by);
      alb=woodCol(vec3(s*0.7,y*0.25,s*0.1),uColor,uColor*0.62,fine);
      float groove=smoothstep(0.035,0.05,e)*(1.0-smoothstep(0.05,0.065,e)*0.0);
      float raised=smoothstep(0.06,0.11,e);
      ao=mix(0.45,1.0,groove)*mix(0.92,1.06,raised)*step(-0.1,py)*mix(1.0,0.8,step(py,0.0))+step(py,0.0)*0.0;
      if(py<0.0) ao=0.8;
    } else if(y<1.16){
      alb=uColor*0.55; ao=0.7+0.5*smoothstep(1.04,1.12,y)*smoothstep(1.16,1.12,y); rough=0.4;
    } else if(y<4.25){
      float gx=fract(s/0.16); float groove=smoothstep(0.0,0.05,min(gx,1.0-gx));
      float bid=floor(s/0.16);
      alb=woodCol(vec3(y*0.5,s*3.0+bid*0.37,bid),uColor*0.95,uColor*0.6,fine)*(0.88+0.24*h21(vec2(bid,4.0)));
      ao=mix(0.45,1.0,groove);
    } else if(y<4.45){
      alb=vec3(0.36,0.26,0.13); metal=0.55; rough=0.42; ao=0.7+0.4*smoothstep(4.25,4.35,y)*smoothstep(4.45,4.35,y);
    } else {
      float n=snoise(vW*0.6)*0.5+0.5; float stain=smoothstep(0.55,0.9,snoise(vec3(vW.x*0.15,vW.y*0.4,vW.z*0.15))*0.5+0.5);
      alb=uColor2*(0.8+0.25*n)*(1.0-0.25*stain); rough=0.95;
    }
  } else if(uPat==5){ // reboco do teto com manchas
    float n=snoise(vW*0.45)*0.5+0.5; float st=smoothstep(0.6,0.95,snoise(vec3(vW.xz*0.18,2.0))*0.5+0.5);
    alb=uColor*(0.78+0.3*n)*(1.0-0.3*st); rough=0.95;
  } else if(uPat==6){ // lombadas de livros
    if(abs(N.z)>0.5||abs(N.x)>0.5){
      float s=abs(N.z)>0.5?vL.x:vL.z;
      float cell=floor(s/0.052); float fx=fract(s/0.052);
      float hb=h21(vec2(cell,uExtra.y)); float hgt=uExtra.x*(0.68+0.3*hb);
      float yy=vL.y+uExtra.x*0.5;
      float inb=step(yy,hgt)*smoothstep(0.0,0.08,fx)*smoothstep(1.0,0.92,fx);
      vec3 pal[5]; pal[0]=vec3(0.32,0.06,0.05); pal[1]=vec3(0.07,0.17,0.11); pal[2]=vec3(0.06,0.08,0.18); pal[3]=vec3(0.24,0.14,0.07); pal[4]=vec3(0.05,0.045,0.04);
      int k=int(floor(h21(vec2(cell,uExtra.y+7.0))*4.99));
      vec3 bc=pal[k]*(0.75+0.5*h21(vec2(cell,11.0)));
      float band=smoothstep(0.012,0.0,abs(yy-hgt*0.82))+smoothstep(0.012,0.0,abs(yy-hgt*0.16));
      float roundSp=0.75+0.25*sin(fx*3.14159);
      alb=mix(vec3(0.02,0.015,0.012),bc*roundSp,inb);
      alb=mix(alb,vec3(0.72,0.53,0.22),band*inb*step(0.5,h21(vec2(cell,5.0))));
      metal=band*inb*0.8; rough=mix(0.9,0.5,inb);
      ao=mix(0.5,1.0,inb);
    } else { alb=vec3(0.03,0.022,0.018); }
  } else if(uPat==7){ // líquido
    float h=clamp(vL.y*uPS+0.5,0.0,1.0);
    float NVv=max(dot(N,V),0.0);
    alb=uColor*(0.55+0.6*h); emit=uEmit*(0.35+0.9*pow(1.0-NVv,1.5));
  } else if(uPat==8){ // quadro de giz
    vec4 t=texture(uTex,vUv);
    float rev=clamp((uReveal-t.g)*260.0,0.0,1.0);
    float chalk=t.r*rev;
    float n=snoise(vec3(vW.xy*1.6,0.0))*0.5+0.5; float n2=snoise(vec3(vW.xy*9.0,3.0));
    vec3 slate=uColor*(0.82+0.22*n+0.05*n2);
    slate+=vec3(0.62,0.68,0.64)*t.b*0.14;
    vec3 chalkC=vec3(0.80,0.82,0.79)*(0.9+0.1*n); // giz branco-acinzentado, fosco
    alb=mix(slate,chalkC,chalk); rough=mix(0.78,0.97,chalk);
    float head=exp(-pow((uReveal-t.g)*90.0,2.0))*t.r*step(t.g,uReveal);
    emit+=vec3(1.0,0.96,0.88)*head*0.6*step(uReveal,0.999);
  } else if(uPat==9){ // textura com cor (papéis, cartazes, placas)
    vec4 t=texture(uTex,vUv);
    alb=t.rgb*uColor; emit+=t.rgb*uExtra.x; alpha=uAlpha*t.a;
    if(alpha<0.02) discard;
    rough=mix(uRough,uRough*0.6,uExtra.y*t.a);
  } else if(uPat==10){ // veludo
    float n=snoise(vL*30.0)*0.5+0.5;
    alb=uColor*(0.8+0.25*n); rough=0.9; sheen=0.55;
  } else if(uPat==11){ // enrolamento de cobre
    float w=0.5+0.5*sin(vL.y*uPS*300.0); alb=mix(vec3(0.30,0.10,0.04),vec3(0.95,0.52,0.24),w); metal=0.9; rough=0.36;
  } else if(uPat==12){ // ferro fundido com ferrugem
    float n=snoise(vL*6.0)*0.5+0.5; float r=smoothstep(0.62,0.9,snoise(vL*2.2+7.0)*0.5+0.5);
    alb=mix(uColor*(0.8+0.3*n),vec3(0.28,0.12,0.05),r*0.6); metal=mix(0.6,0.1,r); rough=0.62+0.25*r;
  } else if(uPat==13){ // janela: caixilho e céu do fim de tarde
    float asp=uExtra.x; vec2 p=vec2(vUv.x,vUv.y*asp);
    float topY=asp-0.5;
    float inside=p.y<topY?1.0:step(length(p-vec2(0.5,topY)),0.5);
    vec2 cell=vec2(1.0/3.0,topY/4.0); vec2 f=(0.5-abs(fract(p/cell)-0.5))*cell;
    float bar=step(0.022,min(f.x,f.y));
    float spoke=p.y<topY?1.0:step(0.018,abs(p.x-0.5));
    float glass=inside*bar*spoke;
    float hy=vUv.y;
    vec3 sky=mix(vec3(1.0,0.78,0.48),vec3(0.82,0.88,1.0),smoothstep(0.1,0.95,hy));
    float sil=step(hy,0.13+0.05*snoise(vec3(vW.x*0.35,vW.z*0.35,0.0))+0.04*step(0.7,fract(vW.x*0.21+vW.z*0.21)));
    sky=mix(sky,vec3(0.32,0.24,0.17),sil*0.75);
    float glow=pow(max(dot(normalize(vec3(0.0,0.1,0.0)-uSunDir),normalize(uCam-vW)*vec3(-1.0,1.0,-1.0)),0.0),6.0);
    emit=sky*uExtra.y*(1.0+glow*0.6)*glass;
    alb=mix(vec3(0.05,0.035,0.022),vec3(0.06,0.05,0.045),inside)*(1.0-glass); rough=0.55; metal=0.3*(1.0-glass);
  } else if(uPat==14){ // mármore e pedra
    float v=abs(snoise(vL*uPS*1.3+snoise(vL*uPS*3.0)*0.6));
    float vein=smoothstep(0.08,0.0,v);
    alb=mix(uColor*(0.9+0.1*snoise(vL*uPS*8.0)),uColor2,vein*0.7); rough=0.32+0.2*vein;
  } else if(uPat==15){ // lâmpada acesa
    float NVv=max(dot(N,V),0.0);
    emit=uEmit*(0.5+1.6*pow(NVv,3.0)); alb=uColor;
  } else if(uPat==16){ // tapete
    vec2 u=vUv; float d=min(min(u.x,1.0-u.x)*uExtra.x,min(u.y,1.0-u.y));
    vec2 c=abs(u-0.5)*vec2(uExtra.x,1.0);
    float med=step(c.x+c.y,0.28)-step(c.x+c.y,0.22)*0.6;
    float motif=step(0.5,fract((u.x*uExtra.x+u.y)*14.0))*step(0.5,fract((u.x*uExtra.x-u.y)*14.0));
    vec3 field=mix(uColor,uColor*0.6,motif*0.5);
    vec3 col=d<0.045?uColor2:(d<0.09?mix(uColor2*0.6,vec3(0.55,0.42,0.2),motif):field);
    col=mix(col,vec3(0.55,0.42,0.2),med*step(0.09,d));
    float wear=smoothstep(0.4,0.9,snoise(vec3(u*6.0,1.0))*0.5+0.5);
    alb=col*(0.85+0.2*snoise(vec3(u*160.0,0.0)))*(1.0+wear*0.25); rough=0.95; sheen=0.25;
  } else if(uPat==17){ // couro
    float n=snoise(vL*45.0)*0.5+0.5; alb=uColor*(0.78+0.3*n); rough=0.55+0.2*n;
  } else if(uPat==18){ // papel antigo com pautas
    float line=smoothstep(0.012,0.0,abs(fract(vUv.y*uExtra.x)-0.5)-0.47);
    float n=snoise(vec3(vUv*7.0,2.0))*0.5+0.5;
    alb=uColor*(0.86+0.14*n)-vec3(0.06,0.07,0.04)*line*0.6; rough=0.9;
  }

  float NV=max(dot(N,V),0.0);
  vec3 F0=mix(vec3(0.04),alb,metal); vec3 diff=alb*(1.0-metal);
  vec3 Fr=F0+(max(vec3(1.0-rough),F0)-F0)*pow(1.0-NV,5.0);
  vec3 amb=mix(uAmbDn,uAmbUp,N.y*0.5+0.5);
  vec3 col=diff*amb*ao;
  col+=(lightsAt(vW,N,V,diff,F0,rough)+sunAt(vW,N,V,diff,F0,rough))*mix(1.0,ao,0.6);
  vec3 R=reflect(-V,N);
  col+=envCol(R,rough)*Fr*(1.0-0.7*rough)*(0.25+0.75*metal)*ao;
  col+=diff*amb*sheen*pow(1.0-NV,2.0)*4.0;
  if(uPat==8) col=min(col,vec3(2.3)); // o giz não brilha: fica abaixo do limiar do bloom
  col+=emit;
  if(uGlass>0.5){
    float fres=pow(1.0-NV,3.0);
    alpha=clamp(uAlpha+fres*0.7,0.0,0.94);
    col=alb*amb*0.3+envCol(R,0.04)*(0.18+1.1*fres)+lightsAt(vW,N,V,vec3(0.0),vec3(0.8),0.05)*1.2+sunAt(vW,N,V,vec3(0.0),vec3(0.8),0.05)+emit;
  }
  col+=vec3(1.0,0.72,0.38)*uHL*(0.10+pow(1.0-NV,2.0)*0.9);
  o=vec4(finish(col,vW),alpha);
}`;

export const mesh = { vs: MESH_VS, fs: MESH_FS };

/* ---------- letras 3D: caixa rasterizada + marcha de raios no campo de distância extrudado ---------- */
export const letters = {
  vs: `uniform mat4 uViewProj; uniform mat4 uModel; uniform vec3 uBoxMin; uniform vec3 uBoxMax;
in vec3 aPos; out vec3 vW;
void main(){ vec3 lp=mix(uBoxMin,uBoxMax,aPos+0.5); vec4 w=uModel*vec4(lp,1.0); vW=w.xyz; gl_Position=uViewProj*w; }`,
  fs: `${NOISE}
${SUN}
${LIGHT}
uniform mat4 uModel; uniform mat4 uInvModel; uniform mat4 uViewProj; uniform vec3 uBoxMin; uniform vec3 uBoxMax;
uniform sampler2D uSDF; uniform vec2 uAtlas; uniform vec2 uCellO; uniform vec2 uInkC; uniform float uCell; uniform float uMPerPx; uniform float uRange;
uniform vec2 uPieceOff; uniform vec4 uSeeds[4]; uniform int uNSeeds; uniform int uSeedIdx;
uniform float uHalfD; uniform float uBevel; uniform int uSteps;
uniform vec3 uColor; uniform vec3 uPatina; uniform vec3 uRaw; uniform float uMetal; uniform float uRough; uniform float uPatAmt; uniform float uHL; uniform float uFade;
in vec3 vW; out vec4 o;
vec2 seed(int i){ vec4 v=uSeeds[i/2]; return (i-(i/2)*2)==0?v.xy:v.zw; }
float glyph2D(vec2 g){
  vec2 px=uInkC+vec2(g.x,-g.y)/uMPerPx;
  vec2 pc=clamp(px,vec2(1.5),vec2(uCell-1.5));
  float extra=length(px-pc)*uMPerPx;
  float s=texture(uSDF,(uCellO+pc)/uAtlas).r;
  return (s-0.5)*2.0*uRange*uMPerPx+extra;
}
float cellD(vec2 g){
  if(uSeedIdx<0) return -1e3;
  vec2 si=seed(uSeedIdx); float d=-1e3;
  for(int j=0;j<8;j++){ if(j>=uNSeeds) break; if(j==uSeedIdx) continue; vec2 sj=seed(j); vec2 n=normalize(sj-si); d=max(d,dot(g-(si+sj)*0.5,n)); }
  return d;
}
float sdf(vec3 p){
  vec2 g=p.xy+uPieceOff;
  float d2=max(glyph2D(g),cellD(g));
  vec2 w=vec2(d2+uBevel,abs(p.z)-uHalfD+uBevel);
  return min(max(w.x,w.y),0.0)+length(max(w,0.0))-uBevel;
}
void main(){
  vec3 ro=(uInvModel*vec4(uCam,1.0)).xyz; vec3 pe=(uInvModel*vec4(vW,1.0)).xyz; vec3 rd=normalize(pe-ro);
  vec3 inv=1.0/rd; vec3 t0=(uBoxMin-ro)*inv, t1=(uBoxMax-ro)*inv; vec3 tn=min(t0,t1), tf=max(t0,t1);
  float ta=max(max(max(tn.x,tn.y),tn.z),0.0), tb=min(min(tf.x,tf.y),tf.z);
  float t=ta; bool hit=false;
  for(int i=0;i<80;i++){
    if(i>=uSteps) break;
    float d=sdf(ro+rd*t);
    if(d<0.0012){ hit=true; break; }
    t+=max(d*0.92,0.0012);
    if(t>tb) break;
  }
  if(!hit) discard;
  vec3 p=ro+rd*t;
  const vec2 k=vec2(1.0,-1.0); float e=0.0015;
  vec3 n=normalize(k.xyy*sdf(p+k.xyy*e)+k.yyx*sdf(p+k.yyx*e)+k.yxy*sdf(p+k.yxy*e)+k.xxx*sdf(p+k.xxx*e));
  vec3 W=(uModel*vec4(p,1.0)).xyz; vec3 N=normalize(mat3(uModel)*n); vec3 V=normalize(uCam-W);
  vec2 g=p.xy+uPieceOff;
  float frac=step(glyph2D(g)+0.004,cellD(g))*step(abs(p.z),uHalfD-0.004);
  float pt=smoothstep(0.25,0.85,snoise(vec3(g*3.2,p.z*3.0+float(uSeedIdx)))*0.5+0.5+smoothstep(0.02,-0.05,glyph2D(g))*0.0);
  float edge=1.0-smoothstep(0.0,0.03,abs(abs(p.z)-uHalfD));
  pt=clamp(pt*uPatAmt+edge*0.0,0.0,1.0);
  vec3 alb=mix(uColor*(0.92+0.1*snoise(vec3(g*40.0,p.z*40.0))),uPatina,pt*0.8);
  float metal=mix(uMetal,0.1,pt); float rough=mix(uRough,0.85,pt);
  alb=mix(alb,uRaw,frac); metal=mix(metal,uMetal*0.6,frac); rough=mix(rough,0.75,frac);
  float NV=max(dot(N,V),0.0);
  vec3 F0=mix(vec3(0.04),alb,metal); vec3 diff=alb*(1.0-metal);
  vec3 Fr=F0+(max(vec3(1.0-rough),F0)-F0)*pow(1.0-NV,5.0);
  vec3 amb=mix(uAmbDn,uAmbUp,N.y*0.5+0.5);
  vec3 col=diff*amb+lightsAt(W,N,V,diff,F0,rough)+sunAt(W,N,V,diff,F0,rough);
  col+=envCol(reflect(-V,N),rough)*Fr*(0.3+0.7*metal);
  col+=vec3(1.0,0.72,0.38)*uHL*(0.08+pow(1.0-NV,2.0)*0.7);
  col=finish(col,W);
  vec4 clip=uViewProj*vec4(W,1.0);
  gl_FragDepth=clamp((clip.z/clip.w)*0.5+0.5,0.0,1.0);
  o=vec4(col*uFade,1.0);
}`
};

/* ---------- telas: tubo de raios catódicos, válvulas Nixie, tela de projeção e placas luminosas ---------- */
export const screen = {
  vs: `uniform mat4 uViewProj; uniform mat4 uModel; in vec3 aPos; in vec3 aNormal; in vec2 aUv; out vec2 vUv; out vec3 vW; out vec3 vN;
void main(){ vec4 w=uModel*vec4(aPos,1.0); vW=w.xyz; vN=normalize(mat3(uModel)*aNormal); vUv=aUv; gl_Position=uViewProj*w; }`,
  fs: `${NOISE}
uniform sampler2D uTex; uniform int uMode; uniform float uTime; uniform float uI; uniform vec3 uTint; uniform vec3 uCam; uniform vec4 uP; uniform vec4 uHaze; uniform float uHL;
in vec2 vUv; in vec3 vW; in vec3 vN; out vec4 o;
void main(){
  vec2 uv=vUv; vec3 col=vec3(0.0); float a=1.0;
  vec3 N=normalize(vN); vec3 V=normalize(uCam-vW); float NV=abs(dot(N,V));
  if(uMode==0){ // tubo de raios catódicos
    vec2 c=uv*2.0-1.0; vec2 cu=c*(1.0+uP.x*dot(c,c)); vec2 u2=cu*0.5+0.5;
    vec2 m=smoothstep(vec2(0.0),vec2(0.025),u2)*smoothstep(vec2(1.0),vec2(0.975),u2);
    vec3 t=texture(uTex,u2).rgb;
    float sa=uP.z>0.0?uP.z:0.22; // intensidade das linhas de varredura (o monitor do lançamento usa pouco)
    float scan=1.0-sa+sa*sin(u2.y*uP.y*6.2831);
    float flick=uP.z>0.0?1.0:0.96+0.04*sin(uTime*57.0)+0.02*snoise(vec3(uTime*3.0,0.0,0.0));
    col=t*uTint*scan*flick*m.x*m.y*(1.0-(uP.z>0.0?0.12:0.35)*dot(c,c));
    col+=uTint*0.012*m.x*m.y;
    float ref=pow(1.0-NV,4.0)*0.25+0.06*smoothstep(0.55,0.95,uv.y)*smoothstep(0.1,0.4,uv.x);
    col+=vec3(0.9,0.8,0.65)*ref;
  } else if(uMode==1){ // válvula Nixie: dígito uP.x, brilho uP.y
    float d=uP.x; vec2 cuv=vec2((min(d,10.0)+uv.x)/11.0,uv.y);
    vec4 t=texture(uTex,cuv); vec4 wires=texture(uTex,vec2((10.0+uv.x)/11.0,uv.y));
    float lit=t.r*step(d,9.5)*uP.y;
    col=vec3(1.0,0.42,0.1)*lit*2.9+vec3(1.0,0.62,0.3)*t.g*uP.y*0.9+vec3(0.20,0.16,0.12)*wires.b*(uP.z>0.0?uP.z:0.35); // uP.z: brilho dos catodos apagados
    a=1.0;
  } else if(uMode==2){ // tela de projeção do auditório
    vec3 t=texture(uTex,uv).rgb;
    vec2 c=uv-0.5; float vig=1.0-dot(c,c)*0.9;
    float gr=snoise(vec3(uv*vec2(420.0,240.0),floor(uTime*18.0)))*0.035;
    float flick=0.97+0.03*sin(uTime*48.0);
    col=(t+gr)*uTint*vig*flick;
  } else { // placa luminosa simples
    vec4 t=texture(uTex,uv); col=t.rgb*uTint; a=t.a;
  }
  col*=uI;
  col+=vec3(1.0,0.72,0.38)*uHL*0.25;
  float dist=length(uCam-vW); col=mix(col,uHaze.rgb,(1.0-exp(-dist*uHaze.w))*0.5);
  o=vec4(col,a);
}`
};

/* ---------- partículas calculadas na GPU ---------- */
export const particles = {
  vs: `${NOISE}
${SUN}
uniform mat4 uViewProj; uniform float uTime; uniform float uFocal; uniform int uMode;
uniform vec3 uA; uniform vec3 uB; uniform vec4 uP; uniform vec3 uColor; uniform float uAmt;
in vec3 aPos; in vec4 aData; out vec4 vCol;
void main(){
  vec3 p=aPos; float size=0.02; vec3 col=uColor; float alpha=0.5;
  if(uMode==0){ // poeira suspensa, visível nos feixes de sol
    vec3 drift=vec3(sin(uTime*0.05+aData.y*6.28)*0.03,uTime*0.006*(0.3+aData.x)-uTime*0.004,cos(uTime*0.045+aData.z*6.28)*0.03);
    p=uA+(fract(aPos+drift)-0.5)*uP.xyz*2.0;
    float s=sunVis(p,false);
    size=0.0025+aData.x*0.005;
    float tw=0.55+0.45*sin(uTime*(0.6+aData.w*1.5)+aData.y*30.0);
    alpha=(0.03+0.9*s)*tw; col=mix(vec3(1.0,0.86,0.66)*0.4,vec3(1.0,0.86,0.62)*1.6,s);
  } else if(uMode==1){ // bolhas num líquido
    float s=fract(aData.x+uTime*uP.z*(0.55+aData.y*0.8));
    float ang=aData.z*6.2831; float rr=uP.x*sqrt(aData.w);
    p=uA+vec3(cos(ang)*rr+sin(uTime*2.0+aData.x*30.0)*0.006,s*uP.y,sin(ang)*rr);
    size=(0.006+aData.y*0.01)*(0.6+0.8*s); alpha=smoothstep(0.0,0.1,s)*smoothstep(1.0,0.85,s)*0.9; col=mix(uColor,vec3(1.0),0.55);
  } else if(uMode==2){ // chama do bico de Bunsen
    float life=fract(aData.x+uTime*(1.6+aData.y*0.8)); float a=aData.z*6.28318; float rr=uP.x*(1.0-life*0.85)*sqrt(aData.w);
    p=uA+vec3(cos(a)*rr+sin(uTime*7.0+aData.x*20.0)*0.004*life,life*uP.y,sin(a)*rr);
    size=0.03*(1.0-life*0.6); alpha=smoothstep(0.0,0.05,life)*(1.0-life)*0.8;
    col=mix(vec3(0.25,0.45,1.0)*1.6,mix(vec3(0.4,0.6,1.0),vec3(1.0,0.6,0.2),uP.w)*1.2,smoothstep(0.0,0.6,life));
  } else if(uMode==3){ // faíscas entre dois eletrodos
    vec3 d=uB-uA; float L=length(d); vec3 dir=d/max(L,1e-3);
    vec3 side=normalize(cross(dir,vec3(0.3,1.0,0.2))); vec3 up2=cross(dir,side);
    float sd=aData.y+uP.w; float tq=floor(uTime*14.0+sd*10.0); float s=aData.x; float env=sin(3.14159*s);
    float amp=uP.x*L*0.2;
    vec2 off=vec2(snoise(vec3(s*7.0,sd*13.0,tq)),snoise(vec3(s*7.0+31.0,sd*7.0,tq)))*amp*env;
    p=uA+dir*L*s+side*off.x+up2*off.y;
    float on=step(uP.z,fract(sin(tq*12.9898+sd*78.233)*43758.5453));
    size=0.012+0.012*aData.z; alpha=on*uP.y*(0.5+0.5*aData.z); col=mix(uColor,vec3(1.0),0.5);
  } else if(uMode==4){ // vapor
    float life=fract(aData.x+uTime*0.12*(0.6+aData.y));
    float a=aData.z*6.2831;
    p=uA+vec3(cos(a)*0.05*life*uP.x+snoise(vec3(aData.xy*9.0,uTime*0.2))*0.08*life,life*uP.y,sin(a)*0.05*life*uP.x);
    size=(0.04+0.16*life)*uP.z; alpha=smoothstep(0.0,0.15,life)*(1.0-life)*0.16; col=vec3(0.85,0.82,0.78);
  } else if(uMode==5){ // estrelas na cúpula
    p=uA+aPos*uP.x; size=0.03+aData.x*0.05;
    alpha=0.3+0.7*aData.x*(0.6+0.4*sin(uTime*(0.5+aData.y*2.0)+aData.z*30.0)); col=mix(vec3(0.75,0.82,1.0),vec3(1.0,0.86,0.7),aData.w)*1.4;
  } else if(uMode==6){ // disco de acreção
    float r=mix(uP.x,uP.y,aData.x*aData.x); float w=0.9/pow(r/uP.x,1.5);
    float a=aData.y*6.2831+uTime*w*uP.z;
    p=uA+vec3(cos(a)*r,(aData.z-0.5)*0.012*r,sin(a)*r);
    float hot=1.0-aData.x; size=0.006+0.01*hot; alpha=0.35+0.65*hot;
    col=mix(vec3(1.0,0.35,0.08),vec3(1.0,0.9,0.7),hot)*(1.2+1.6*hot);
  } else if(uMode==7){ // limalha seguindo linhas de campo de um ímã (dipolo)
    float k=aData.x; float s=fract(aData.y+uTime*0.08*uP.z);
    float th=mix(0.25,3.14159-0.25,s); float L=uP.x*(0.5+k*1.2);
    float r=L*sin(th)*sin(th); float ph=aData.z*6.2831;
    p=uA+vec3(r*cos(th)*1.0,r*sin(th)*cos(ph)*0.35,r*sin(th)*sin(ph)*0.35).yxz;
    p=uA+vec3(r*sin(th)*cos(ph)*0.4,r*cos(th),r*sin(th)*sin(ph)*0.4);
    size=0.006; alpha=0.35*sin(3.14159*s); col=uColor;
  } else if(uMode==9){ // poeira no feixe do projetor (cone de uA até uB)
    vec3 ax=uB-uA; float L=length(ax); vec3 dir=ax/L;
    vec3 s1=normalize(cross(dir,vec3(0.0,1.0,0.0))); vec3 s2=cross(dir,s1);
    float t=fract(aData.x+uTime*0.003*(0.5+aData.y));
    float ang=aData.z*6.2831; float rr=sqrt(aData.w)*uP.x*t;
    p=uA+dir*L*t+(s1*cos(ang)+s2*sin(ang))*rr+vec3(sin(uTime*0.3+aData.y*20.0),cos(uTime*0.23+aData.x*17.0),0.0)*0.04;
    size=0.004+aData.y*0.006; alpha=(0.15+0.85*(1.0-sqrt(aData.w)))*0.5*smoothstep(0.03,0.2,t); col=uColor;
  } else if(uMode==8){ // pontos controlados pela CPU (pó de giz, faíscas soltas)
    size=aData.x; alpha=aData.y; col=uColor*aData.z;
  }
  vec4 c=uViewProj*vec4(p,1.0); gl_Position=c;
  float dist=max(c.w,0.05);
  float px=size*uFocal/dist;
  gl_PointSize=clamp(px,1.0,48.0);
  float soften=clamp(px,0.0,1.0);
  vCol=vec4(col,alpha*uAmt*mix(0.3,1.0,soften));
}`,
  fs: `in vec4 vCol; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; float a=exp(-r*3.0); o=vec4(vCol.rgb,vCol.a*a); }`
};

/* ---------- halos de luz (billboards instanciados) ---------- */
export const glow = {
  vs: `uniform mat4 uViewProj; uniform vec3 uRight; uniform vec3 uUp; uniform vec3 uCam;
in vec2 aPos; in vec3 aGPos; in vec2 aGSz; in vec3 aGCol; out vec2 vQ; out vec3 vCol;
void main(){ vec3 p=aGPos+(uRight*aPos.x+uUp*aPos.y)*aGSz.x; vQ=aPos; float d=length(uCam-aGPos); vCol=aGCol*aGSz.y*smoothstep(0.3,1.2,d); gl_Position=uViewProj*vec4(p,1.0); }`,
  fs: `in vec2 vQ; in vec3 vCol; out vec4 o; void main(){ float r=dot(vQ,vQ); if(r>1.0) discard; float a=exp(-r*5.0)*0.8+exp(-r*28.0)*1.2; o=vec4(vCol*a,1.0); }`
};

/* ---------- sombras de contato (manchas suaves sob os objetos) ---------- */
export const decal = {
  vs: `uniform mat4 uViewProj; in vec2 aPos; in vec4 aDPos; in vec4 aDSz; out vec2 vQ; out float vS;
void main(){ float c=cos(aDPos.w), s=sin(aDPos.w); vec2 q=aPos*aDSz.xy; vec2 r=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
  vQ=aPos; vS=aDSz.z; gl_Position=uViewProj*vec4(aDPos.x+r.x,aDPos.y,aDPos.z+r.y,1.0); }`,
  fs: `in vec2 vQ; in float vS; out vec4 o; void main(){ float r=length(vQ); float a=vS*(1.0-smoothstep(0.15,1.0,r)); o=vec4(0.0,0.0,0.0,a); }`
};

/* ---------- pós-processamento: brilho, desfoque e composição com aspecto de película ---------- */
export const post = {
  vs: basePost.vs, copy: basePost.copy, bright: basePost.bright, blur: basePost.blur,
  composite: `${NOISE}
uniform sampler2D uTex; uniform sampler2D uBloom; uniform float uBloomGain; uniform float uExposure; uniform float uTime; uniform float uFade;
uniform float uGrain; uniform float uSat; uniform float uVig; uniform float uCA; uniform float uContrast;
in vec2 vUv; out vec4 o;
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}
void main(){
  vec2 uv=vUv; vec2 cc=uv-0.5; vec3 c;
  if(uCA>0.0){ vec2 k=cc*dot(cc,cc)*uCA*0.03; c=vec3(texture(uTex,uv+k).r,texture(uTex,uv).g,texture(uTex,uv-k).b); }
  else c=texture(uTex,uv).rgb;
  c+=texture(uBloom,uv).rgb*uBloomGain;
  if(any(isnan(c))||any(isinf(c))) c=vec3(0.0);
  c=aces(max(c,0.0)*uExposure);
  float l=dot(c,vec3(0.299,0.587,0.114));
  c=mix(c*vec3(0.93,0.99,1.02),c*vec3(1.05,1.0,0.9),smoothstep(0.05,0.65,l));
  c=mix(vec3(l),c,uSat);
  c=mix(vec3(0.5),c,uContrast);
  c*=1.0-dot(cc,cc)*uVig;
  c=pow(max(c,0.0),vec3(1.0/2.2));
  c+=(hash13(vec3(gl_FragCoord.xy,floor(uTime*24.0)))-0.5)*uGrain;
  o=vec4(c*uFade,1.0);
}`
};
