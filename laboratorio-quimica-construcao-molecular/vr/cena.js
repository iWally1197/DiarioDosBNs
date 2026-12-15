/* Diário dos BNs — Construção molecular VR: o ambiente (sala, mesa, área de trabalho) e o ponto branco da mira.
   Tudo em metros, no mesmo contexto WebGL2 do palco. Os átomos continuam sendo desenhados pelo palco
   (render/palco.js), sobre o tampo, pela matriz da bancada. */
import { m4 } from '../../cosmos/engine.js';

/* medidas da mesa (m); o aluno começa em (0, 0, 0) olhando para −z */
export const MESA = { largura: 1.6, profundidade: 0.9, z: -0.75, alturaEmPe: 0.9, alturaSentado: 0.72, espessura: 0.04 };
export const AREA = { largura: 1.1, profundidade: 0.5, z: -0.56 }; // área de trabalho (frente da mesa)
export const SALA = { meiaLargura: 3.2, fundo: -3.4, frente: 2.4, altura: 3.0 };

const CAIXA_VS = `in vec3 aPos; in vec3 aNor; uniform mat4 uViewProj; uniform mat4 uModel; out vec3 vN; out vec3 vW;
void main(){ vec4 w = uModel * vec4(aPos, 1.0); vW = w.xyz; vN = normalize(mat3(uModel) * aNor); gl_Position = uViewProj * w; }`;
const CAIXA_FS = `in vec3 vN; in vec3 vW; uniform vec3 uCor; uniform float uLuz; uniform vec3 uCam; uniform float uGrade; out vec4 o;
void main(){
  vec3 n = normalize(vN);
  float hemi = 0.5 + 0.5 * n.y;
  float dif = max(dot(n, normalize(vec3(-0.35, 1.0, 0.45))), 0.0);
  vec3 c = uCor * (0.32 + 0.38 * hemi + 0.42 * dif);
  if (uGrade > 0.0) { // grade suave (piso e área de trabalho)
    vec2 p = vW.xz / uGrade; vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p);
    c += vec3(0.55, 0.6, 0.7) * (1.0 - min(min(g.x, g.y), 1.0)) * 0.06;
  }
  float d = length(vW - uCam);
  c = mix(c, vec3(0.06, 0.065, 0.075), smoothstep(5.0, 9.0, d) * 0.6);
  o = vec4(pow(c * uLuz, vec3(1.0 / 1.15)), 1.0);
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

function cuboDados() {
  const pos = [], nor = [], idx = [];
  const faces = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, -1], [1, 0, 0]], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
  for (const [n, u, w] of faces) {
    const b = pos.length / 3;
    for (const [su, sw] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(0.5 * (n[0] + u[0] * su + w[0] * sw), 0.5 * (n[1] + u[1] * su + w[1] * sw), 0.5 * (n[2] + u[2] * su + w[2] * sw));
      nor.push(...n);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx };
}

export class CenaVR {
  constructor(E) { this.criar(E); this.luz = 1; this.sentado = false; }
  criar(E) {
    this.E = E;
    const d = cuboDados();
    this.cubo = E.geometry({ attributes: { aPos: { data: d.pos, size: 3 }, aNor: { data: d.nor, size: 3 } }, index: d.idx });
    this.pCaixa = E.program(CAIXA_VS, CAIXA_FS);
    this.pMira = E.program(MIRA_VS, MIRA_FS);
    this.pVeu = E.program(VEU_VS, VEU_FS);
    this.pAnel = E.program(VEU_VS, ANEL_FS);
    this.montarPecas();
  }
  /** depois de perder o contexto, o palco cria outro motor: refaz os recursos nele */
  recriar(E) { this.criar(E); }

  get alturaMesa() { return this.sentado ? MESA.alturaSentado : MESA.alturaEmPe; }
  /** altura do tampo e da área de trabalho onde fica a origem da bancada química */
  get centroBancada() { return [0, this.alturaMesa + 0.0008, AREA.z]; }

  montarPecas() {
    const h = this.alturaMesa, M = MESA, S = SALA;
    const caixa = (c, s, cor, grade = 0) => ({ model: m4.compose(c, 0, 0, s), cor, grade });
    const pernas = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => caixa([sx * (M.largura / 2 - 0.07), (h - M.espessura) / 2, M.z + sz * (M.profundidade / 2 - 0.07)], [0.05, h - M.espessura, 0.05], [0.2, 0.21, 0.24])));
    const meio = (S.frente + S.fundo) / 2, comp = S.frente - S.fundo;
    this.pecas = [
      caixa([0, -0.01, meio], [S.meiaLargura * 2, 0.02, comp], [0.15, 0.155, 0.17], 0.5), // piso
      caixa([0, S.altura / 2, S.fundo], [S.meiaLargura * 2, S.altura, 0.04], [0.19, 0.2, 0.225]), // parede do fundo
      caixa([-S.meiaLargura, S.altura / 2, meio], [0.04, S.altura, comp], [0.17, 0.18, 0.2]),
      caixa([S.meiaLargura, S.altura / 2, meio], [0.04, S.altura, comp], [0.17, 0.18, 0.2]),
      caixa([0, S.altura / 2, S.frente], [S.meiaLargura * 2, S.altura, 0.04], [0.17, 0.18, 0.2]),
      caixa([0, S.altura, meio], [S.meiaLargura * 2, 0.04, comp], [0.11, 0.115, 0.13]), // teto
      caixa([0, 0.06, S.fundo + 0.03], [S.meiaLargura * 2, 0.12, 0.03], [0.27, 0.24, 0.19]), // rodapé
      caixa([0, S.altura - 0.03, -1.0], [1.6, 0.03, 0.5], [1.4, 1.36, 1.25]), // luminária
      caixa([0, h - M.espessura / 2, M.z], [M.largura, M.espessura, M.profundidade], [0.33, 0.3, 0.27]), // tampo
      caixa([0, h - M.espessura / 2 - 0.004, M.z + M.profundidade / 2 + 0.006], [M.largura + 0.012, M.espessura + 0.008, 0.012], [0.62, 0.48, 0.25]), // borda de latão
      caixa([0, h + 0.0002, AREA.z], [AREA.largura, 0.0004, AREA.profundidade], [0.12, 0.13, 0.15], 0.05), // área de trabalho
      ...pernas
    ];
    this.alturaMontada = h;
  }

  /** limites da área de trabalho no mundo (m) */
  dentroDaMesa(p, folga = 0) {
    return Math.abs(p[0]) <= MESA.largura / 2 + folga && Math.abs(p[2] - MESA.z) <= MESA.profundidade / 2 + folga;
  }

  desenharOlho(olho) {
    if (this.alturaMontada !== this.alturaMesa) this.montarPecas();
    const E = this.E;
    for (const p of this.pecas) E.draw(this.cubo, this.pCaixa, { uViewProj: olho.viewProj, uModel: p.model, uCor: p.cor, uLuz: this.luz, uCam: olho.pos, uGrade: p.grade }, { cull: 'back' });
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
