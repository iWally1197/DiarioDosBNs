/* Diário dos BNs — Construção molecular VR: o fundo do laboratório em volta do aluno, o anel do teleporte,
   o véu de conforto e o ponto branco da mira. Tudo em metros, no mesmo contexto WebGL2 do palco. Os átomos e a
   grade continuam sendo desenhados pelo palco (render/palco.js), pela matriz da bancada. */
import { m4 } from '../../cosmos/engine.js';
import { programaVR } from './painel.js?v=construcao-20261221-4';

/* O ambiente do VR é o MESMO espaço do laboratório do computador: o fundo escuro em degradê do palco e a grade
   da bancada (desenhada pelo próprio palco, em pintarPiso). Não há sala, mesa nem móveis. */
/* céu: o degradê do fundo do palco (render/palco.js), agora em volta do aluno, pela direção do olhar */
const CEU_VS = `in vec2 aPos; out vec2 vP; void main(){ vP = aPos; gl_Position = vec4(aPos, 0.9999, 1.0); }`;
const CEU_FS = `in vec2 vP; uniform mat4 uInv; uniform float uLuz; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec4 a = uInv * vec4(vP, -1.0, 1.0), b = uInv * vec4(vP, 1.0, 1.0);
  vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
  float t = clamp(d.y * 0.75 + 0.5, 0.0, 1.0);
  vec3 c = mix(vec3(0.062, 0.066, 0.074), vec3(0.15, 0.158, 0.175), t * t);
  o = vec4(c * uLuz + (h(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;
const MIRA_VS = `in vec2 aPos; uniform mat4 uViewProj; uniform vec3 uC; uniform vec3 uR; uniform vec3 uU; out vec2 vP;
void main(){ vP = aPos; gl_Position = uViewProj * vec4(uC + uR * aPos.x + uU * aPos.y, 1.0); }`;
/* ponto branco com contorno escuro (visível em qualquer fundo); anel quando há algo na mira */
const MIRA_FS = `in vec2 vP; uniform float uPonto; uniform float uAnel; uniform float uCheio; out vec4 o;
void main(){
  float d = length(vP), aa = fwidth(d) * 1.2;
  float ponto = 1.0 - smoothstep(uPonto - aa, uPonto + aa, d);
  float borda = 1.0 - smoothstep(uPonto * 1.55 - aa, uPonto * 1.55 + aa, d);
  vec4 c = vec4(0.0, 0.0, 0.0, 0.55 * borda);
  c = mix(c, vec4(1.0), ponto);
  if (uAnel > 0.0) {
    float e = uAnel * 0.16;
    float anel = smoothstep(uAnel - e - aa, uAnel - e + aa, d) * (1.0 - smoothstep(uAnel + e - aa, uAnel + e + aa, d));
    float sombra = smoothstep(uAnel - e * 2.2 - aa, uAnel - e * 2.2 + aa, d) * (1.0 - smoothstep(uAnel + e * 2.2 - aa, uAnel + e * 2.2 + aa, d));
    c = mix(c, vec4(0.0, 0.0, 0.0, 0.45), sombra * (1.0 - c.a));
    c = mix(c, vec4(1.0, 0.88, 0.55, 1.0), anel * (0.55 + 0.45 * uCheio));
  }
  if (c.a < 0.01) discard;
  o = c;
}`;

/* faixa escura nas bordas da visão (vinheta de conforto) e escurecimento total (teleporte) */
const VEU_VS = `in vec2 aPos; uniform mat4 uViewProj; uniform vec3 uC; uniform vec3 uR; uniform vec3 uU; out vec2 vP;
void main(){ vP = aPos; gl_Position = uViewProj * vec4(uC + uR * aPos.x + uU * aPos.y, 1.0); }`;
const VEU_FS = `in vec2 vP; uniform float uForca; uniform float uCheio; out vec4 o;
void main(){ float r = length(vP); float a = max(uCheio, smoothstep(0.17, 0.47, r) * uForca * 0.92); if (a < 0.004) discard; o = vec4(0.0, 0.0, 0.0, a); }`;
/* anel deitado no piso: pontos de teleporte e destino na mira */
const ANEL_FS = `in vec2 vP; uniform vec4 uCor; uniform float uMira; out vec4 o;
void main(){ float d = length(vP), aa = fwidth(d) * 1.5;
  float anel = smoothstep(0.78 - aa, 0.78 + aa, d) * (1.0 - smoothstep(0.92 - aa, 0.92 + aa, d));
  float miolo = (1.0 - smoothstep(0.7 - aa, 0.7 + aa, d)) * (0.12 + 0.25 * uMira);
  float a = max(anel, miolo) * uCor.a; if (a < 0.01) discard; o = vec4(uCor.rgb, a); }`;

export class CenaVR {
  constructor(E) { this.criar(E); }
  criar(E) {
    this.E = E;
    this.pCeu = programaVR(E, CEU_VS, CEU_FS);
    this.pMira = programaVR(E, MIRA_VS, MIRA_FS);
    this.pVeu = programaVR(E, VEU_VS, VEU_FS);
    this.pAnel = programaVR(E, VEU_VS, ANEL_FS);
  }
  recriar(E) { this.criar(E); }
  /** fundo do espaço digital: desenhado DEPOIS do chão, só onde o chão não cobre (metade dos pixels a menos) */
  /** luz: brilho do fundo (configurações; 1 = o mesmo do laboratório) */
  desenharCeu(olho, luz = 1) {
    this.E.draw(this.E.quad, this.pCeu, { uInv: m4.invert(olho.viewProj), uLuz: luz }, { depthTest: true, depthWrite: false, cull: 'none' });
  }

  /** anel no piso (raio em m); `mira` acende o miolo */
  desenharAnel(olho, c, raio, cor, mira = false) {
    this.E.draw(this.E.quad, this.pAnel, { uViewProj: olho.viewProj, uC: [c[0], 0.006, c[2]], uR: [raio, 0, 0], uU: [0, 0, raio], uCor: cor, uMira: mira ? 1 : 0 }, { blend: 'alpha', depthTest: true, depthWrite: false, cull: 'none' });
  }
  /** véu preso à cabeça: forca = vinheta nas bordas (0..1); cheio = escurecimento total (0..1) */
  desenharVeu(olho, cabeca, { forca = 0, cheio = 0 }) {
    if (forca < 0.004 && cheio < 0.004) return;
    const d = 0.12, k = d * 2.2;
    const c = [0, 1, 2].map((i) => olho.pos[i] + cabeca.fwd[i] * d);
    this.E.draw(this.E.quad, this.pVeu, { uViewProj: olho.viewProj, uC: c, uR: cabeca.right.map((x) => x * k), uU: cabeca.up.map((x) => x * k), uForca: forca, uCheio: cheio }, { blend: 'alpha', depthTest: false, depthWrite: false, cull: 'none' });
  }

  /** ponto branco no centro da visão: desenhado no mundo, na distância do que está na mira, com tamanho angular fixo */
  desenharMira(olho, { cabeca, raio = null, dist = 2, alvo = false, segurando = false }) {
    const ang = Math.tan(0.026); // meia-largura do quadrado ≈ 1,5°: ponto de ≈ 0,7° (uns 4 px no celular), anel de ≈ 2,3°
    const r = raio || { origin: cabeca.pos, dir: cabeca.fwd }; // sem controle rastreado, a mira é o centro da visão
    const c = [r.origin[0] + r.dir[0] * dist, r.origin[1] + r.dir[1] * dist, r.origin[2] + r.dir[2] * dist];
    const s = Math.hypot(c[0] - cabeca.pos[0], c[1] - cabeca.pos[1], c[2] - cabeca.pos[2]) * ang;
    const R = cabeca.right.map((x) => x * s), U = cabeca.up.map((x) => x * s);
    this.E.draw(this.E.quad, this.pMira, { uViewProj: olho.viewProj, uC: c, uR: R, uU: U, uPonto: 0.24, uAnel: alvo || segurando ? 0.78 : 0, uCheio: segurando ? 1 : 0 }, { blend: 'alpha', depthTest: false, depthWrite: false, cull: 'none' });
  }
}
