/* Diário dos BNs — shaders GLSL ES 3.00 do Laboratório de Relatividade Geral.
   O desenho só lê o estado calculado pela física; nada aqui calcula trajetórias. */

const RUIDO = `
float hash(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ruido(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*ruido(p); p*=2.03; a*=0.5; } return s; }`;

/* Céu: estrelas distantes como pontos, sempre atrás de tudo. */
export const ceu = {
  vs: `in vec3 aDir; in vec3 aCor; in float aTam;
uniform mat4 uViewProj; uniform vec3 uCam; uniform float uPx; uniform float uBrilho;
out vec3 vCor;
void main(){ vec4 c=uViewProj*vec4(uCam+aDir*900.0,1.0); gl_Position=c.xyww; gl_PointSize=aTam*uPx; vCor=aCor*uBrilho; }`,
  fs: `in vec3 vCor; out vec4 o;
void main(){ vec2 d=gl_PointCoord*2.0-1.0; float a=exp(-3.0*dot(d,d)); o=vec4(vCor*a,1.0); }`
};

/* Nebulosas e galáxias distantes (fundo) e elementos de cenário: manchas suaves em quadrados virados para a câmera. */
export const mancha = {
  vs: `in vec2 aPos; uniform mat4 uViewProj; uniform vec3 uCentro; uniform vec3 uDir; uniform vec3 uCamDir; uniform vec3 uCam;
uniform float uTam; uniform float uFundo; uniform vec3 uDireita; uniform vec3 uCima; out vec2 vUv;
void main(){ vec3 c = uFundo>0.5 ? uCam+uDir*800.0 : uCentro; vec3 p=c+(uDireita*aPos.x+uCima*aPos.y)*uTam; vUv=aPos;
  vec4 q=uViewProj*vec4(p,1.0); gl_Position = uFundo>0.5 ? q.xyww : q; }`,
  fs: `${RUIDO}
in vec2 vUv; uniform vec3 uCor; uniform vec3 uCor2; uniform float uTipo; uniform float uSemente; uniform float uAlfa; out vec4 o;
void main(){ float r=length(vUv); if(r>1.0) discard; vec3 p=vec3(vUv*2.2,uSemente);
  float a; vec3 cor;
  if(uTipo<0.5){ // nebulosa
    float n=fbm(p+vec3(0.0,0.0,uSemente)); a=smoothstep(1.0,0.2,r)*smoothstep(0.35,0.75,n); cor=mix(uCor,uCor2,fbm(p*1.7)); }
  else if(uTipo<1.5){ // galáxia espiral
    float ang=atan(vUv.y,vUv.x), braco=0.5+0.5*cos(2.0*ang-6.0*r+uSemente);
    a=exp(-4.0*r*r)*(0.35+0.65*braco)+exp(-60.0*r*r); cor=mix(uCor2,uCor,exp(-8.0*r*r)); }
  else { // aglomerado: muitos pontos
    float s=step(0.985,hash(floor(vec3(vUv*60.0,uSemente)))); a=s*exp(-3.0*r*r)+0.15*exp(-6.0*r*r); cor=uCor; }
  o=vec4(cor*a*uAlfa, a*uAlfa); }`
};

/* Malha do espaço-tempo: linhas com posição e cor por vértice. */
export const grade = {
  vs: `in vec3 aPos; in vec3 aCor; uniform mat4 uViewProj; out vec3 vCor; out float vBorda;
void main(){ vCor=aCor; vBorda=max(abs(aPos.x),abs(aPos.z))/10.0; gl_Position=uViewProj*vec4(aPos,1.0); }`,
  fs: `in vec3 vCor; in float vBorda; uniform float uAlfa; out vec4 o;
void main(){ float a=min(1.0,uAlfa*smoothstep(1.02,0.75,vBorda)); o=vec4(min(vCor*1.18+0.03,vec3(1.0)),a); }`
};

/* Corpos: esfera com luz das estrelas, superfície procedural por tipo e realces (seleção, fantasma). */
export const corpo = {
  vs: `in vec3 aPos; uniform mat4 uViewProj; uniform mat4 uModel; out vec3 vN; out vec3 vP; out vec3 vLocal;
void main(){ vLocal=aPos; vec4 w=uModel*vec4(aPos,1.0); vP=w.xyz; vN=normalize(mat3(uModel)*aPos); gl_Position=uViewProj*w; }`,
  fs: `${RUIDO}
in vec3 vN; in vec3 vP; in vec3 vLocal;
uniform vec3 uCam; uniform vec3 uCor; uniform float uEmissivo; uniform float uTipo; uniform float uSemente;
uniform vec3 uLuzPos[4]; uniform vec3 uLuzCor[4]; uniform int uNLuz;
uniform float uRealce; uniform float uFantasma; uniform vec3 uCorFantasma; uniform float uExposicao;
out vec4 o;
void main(){
  vec3 n=normalize(vN), v=normalize(uCam-vP); float fres=pow(1.0-max(dot(n,v),0.0),3.0);
  vec3 base=uCor; float lat=vLocal.y;
  if(uTipo>0.5&&uTipo<1.5){ float b=sin(lat*18.0+3.0*fbm(vLocal*3.0+uSemente)); base*=0.82+0.18*b; }          // gigante gasoso: faixas
  else if(uTipo>1.5&&uTipo<2.5){ base*=0.9+0.1*sin(lat*9.0+fbm(vLocal*2.0)); }                                   // gigante de gelo
  else if(uTipo<0.5||uTipo>5.5){ float m=fbm(vLocal*4.0+uSemente); base*=0.7+0.45*m; }                           // rochoso, lua, asteroide
  vec3 cor;
  bool emite=false;
  if(uTipo>2.5&&uTipo<3.5){ // estrela: emissão com escurecimento do limbo e granulação
    float mu=max(dot(n,v),0.0); float g=0.85+0.15*fbm(vLocal*12.0+uSemente);
    cor=base*(0.45+0.55*mu)*g*uExposicao*1.4; emite=true; }
  else if(uTipo>3.5&&uTipo<4.5){ cor=vec3(0.0); } // horizonte de eventos: nenhuma luz sai
  else if(uTipo>4.5&&uTipo<5.5){ cor=base*(0.75+0.25*max(dot(n,v),0.0))*1.3*uExposicao; emite=true; } // anã branca / estrela de nêutrons
  else {
    // ambiente hemisférico frio (céu estrelado em cima, mais escuro embaixo) + preenchimento suave vindo do observador
    vec3 luz=mix(vec3(0.028,0.032,0.046),vec3(0.07,0.08,0.115),0.5+0.5*n.y);
    luz+=vec3(0.10,0.105,0.125)*pow(max(dot(n,v),0.0),2.0);
    vec3 esp=vec3(0.0);
    float brilhoSup = uTipo<0.5||uTipo>5.5 ? 0.12 : (uTipo<1.5 ? 0.18 : 0.3); // rocha fosca; gases e gelo mais lisos
    for(int i=0;i<4;i++){ if(i>=uNLuz) break; vec3 l=normalize(uLuzPos[i]-vP);
      float nl=dot(n,l), dif=max((nl+0.12)/1.12,0.0);              // terminador levemente suavizado
      luz+=uLuzCor[i]*1.35*dif;
      esp+=uLuzCor[i]*brilhoSup*pow(max(dot(n,normalize(l+v)),0.0),28.0)*step(0.0,nl); }
    // contorno: atmosfera fina nos planetas, borda discreta nas luas e asteroides
    vec3 aro = uTipo<2.5 ? mix(base,vec3(0.55,0.75,1.0),0.4)*0.45 : base*0.22;
    cor=(base*luz + esp + aro*fres)*uExposicao;
  }
  // saída na tela: compressão suave dos brilhos fortes e codificação sRGB (as cores são lineares)
  if(uTipo<3.5||uTipo>4.5){
    cor = emite ? cor : cor/(1.0+0.35*max(max(cor.r,cor.g),cor.b));
    cor = pow(max(cor,vec3(0.0)),vec3(1.0/2.2));
  }
  cor+=uRealce*vec3(0.35,0.85,1.0)*fres*1.6;
  float a=1.0;
  if(uFantasma>0.5){ cor=mix(cor,uCorFantasma,0.35)+uCorFantasma*fres*1.4; a=0.55+0.4*fres; }
  o=vec4(cor,a);
}`
};

/* Ergosfera de Kerr: superfície r = M + √(M² − a²cos²θ) (eixo de rotação = y da cena), translúcida. */
export const ergosfera = {
  vs: `in vec3 aPos; uniform mat4 uViewProj; uniform vec3 uCentro; uniform float uRH; uniform float uChi; out vec3 vN; out vec3 vP;
void main(){ float c=aPos.y; float rp=1.0+sqrt(1.0-uChi*uChi); float rE=1.0+sqrt(1.0-uChi*uChi*c*c);
  vec3 p=uCentro+aPos*uRH*rE/rp; vP=p; vN=aPos; gl_Position=uViewProj*vec4(p,1.0); }`,
  fs: `in vec3 vN; in vec3 vP; uniform vec3 uCam; out vec4 o;
void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(uCam-vP))),2.0); o=vec4(vec3(0.66,0.5,1.0)*(0.32+1.0*f),0.14+0.5*f); }`
};

/* Brilho das estrelas, anel de fótons e disco de acreção (ilustrativos): quadrados virados para a câmera ou no plano. */
export const brilho = {
  vs: `in vec2 aPos; uniform mat4 uViewProj; uniform vec3 uCentro; uniform vec3 uDireita; uniform vec3 uCima; uniform float uTam; out vec2 vUv;
void main(){ vUv=aPos; gl_Position=uViewProj*vec4(uCentro+(uDireita*aPos.x+uCima*aPos.y)*uTam,1.0); }`,
  fs: `${RUIDO}
in vec2 vUv; uniform vec3 uCor; uniform float uTipo; uniform float uInterno; uniform float uTempo; uniform float uIntens; out vec4 o;
void main(){ float r=length(vUv); if(r>1.0) discard; float a;
  // tipos 0 e 1 são somados à imagem (mistura aditiva): alfa = 1
  if(uTipo<0.5){ a=exp(-9.0*max(r-uInterno,0.0)/(1.0-uInterno+1e-3))*smoothstep(1.0,0.6,r)*step(uInterno*0.98,r); o=vec4(uCor*a*uIntens,1.0); return; } // brilho de estrela
  if(uTipo<1.5){ a=exp(-pow((r-uInterno)/0.022,2.0)); o=vec4(uCor*a*uIntens,1.0); return; } // anel de fótons
  // disco de acreção ilustrativo: do raio interno (ISCO) à borda, mais quente por dentro
  if(r<uInterno) discard;
  float x=(r-uInterno)/(1.0-uInterno); float ang=atan(vUv.y,vUv.x);
  float n=0.6+0.4*fbm(vec3(cos(ang-uTempo/(0.2+r))*4.0*r, sin(ang-uTempo/(0.2+r))*4.0*r, r*6.0));
  vec3 quente=vec3(1.0,0.9,0.7), frio=vec3(0.88,0.27,0.06);
  a=smoothstep(0.0,0.08,x)*smoothstep(1.0,0.5,x)*n;
  vec3 c=mix(quente,frio,pow(x,0.6))*uIntens*(1.0+0.35*exp(-x*8.0)); // borda interna mais brilhante
  o=vec4(c, min(1.0,a*0.95+0.25*exp(-x*5.0)*smoothstep(0.0,0.08,x))); }`
};

/* Linhas: rastros, trajetórias de sondas, setas de velocidade, marcadores do posicionamento. */
export const linha = {
  vs: `in vec3 aPos; in vec4 aCor; uniform mat4 uViewProj; out vec4 vCor; void main(){ vCor=aCor; gl_Position=uViewProj*vec4(aPos,1.0); }`,
  fs: `in vec4 vCor; out vec4 o; void main(){ o=vCor; }`
};
