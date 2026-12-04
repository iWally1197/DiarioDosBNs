/* Diário dos BNs — Laboratório de Experimentos Atômicos: peças 3D do laboratório.
   Monta malhas estáticas (caixas, cilindros, anéis, perfis de revolução, cabos) num único buffer por material:
   uma passada opaca com luz das luminárias do teto e uma passada de vidro (transparência por Fresnel).
   Escala: 1 unidade = 10 cm. O tampo da bancada fica em y = topo (cada estação escolhe). */
import { LIGHT } from '../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261203-1';

export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/* materiais: brilho, metal, padrão (0 liso, 1 laminado, 2 piso, 3 metal escovado, 4 parede, 5 resina preta,
   6 madeira, 7 borracha, 8 cerâmica), emissão */
export const MAT = {
  liso: { gloss: 0.35, metal: 0, pattern: 0 },
  plastico: { gloss: 0.45, metal: 0, pattern: 7 },
  borracha: { gloss: 0.1, metal: 0, pattern: 7 },
  metal: { gloss: 0.75, metal: 1, pattern: 3 },
  cromo: { gloss: 0.95, metal: 1, pattern: 0 },
  latao: { gloss: 0.7, metal: 1, pattern: 3 },
  chumbo: { gloss: 0.25, metal: 0.6, pattern: 3 },
  ouro: { gloss: 0.9, metal: 1, pattern: 0 },
  laminado: { gloss: 0.3, metal: 0, pattern: 1 },
  piso: { gloss: 0.35, metal: 0, pattern: 2 },
  parede: { gloss: 0.08, metal: 0, pattern: 4 },
  resina: { gloss: 0.55, metal: 0, pattern: 5 },
  madeira: { gloss: 0.3, metal: 0, pattern: 6 },
  ceramica: { gloss: 0.5, metal: 0, pattern: 8 },
  luz: (k = 1.6) => ({ gloss: 0, metal: 0, pattern: 0, emit: k })
};

/* ---------------- vetores ---------------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function base(eixo) {
  const w = norm(eixo);
  const t = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(t, w)), v = cross(w, u);
  return { u, v, w };
}
export { sub, add, mul, cross, norm };

export class Malha {
  constructor() { this.P = []; this.N = []; this.C = []; this.M = []; this.I = []; }
  v(p, n, c, m) {
    this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(c[0], c[1], c[2]);
    this.M.push(m.gloss ?? 0.3, m.metal ?? 0, m.pattern ?? 0, m.emit ?? 0);
    return this.P.length / 3 - 1;
  }
  tri(a, b, c) { this.I.push(a, b, c); }
  quad(a, b, c, d, n, cor, mat) {
    const i = this.v(a, n, cor, mat), j = this.v(b, n, cor, mat), k = this.v(c, n, cor, mat), l = this.v(d, n, cor, mat);
    this.I.push(i, j, k, i, k, l);
  }
  /* caixa alinhada (com giro opcional em torno de y) */
  box(c, s, cor, mat, { rotY = 0 } = {}) {
    const [hx, hy, hz] = [s[0] / 2, s[1] / 2, s[2] / 2], co = Math.cos(rotY), si = Math.sin(rotY);
    const R = (p) => [c[0] + p[0] * co + p[2] * si, c[1] + p[1], c[2] - p[0] * si + p[2] * co];
    const RN = (p) => [p[0] * co + p[2] * si, p[1], -p[0] * si + p[2] * co];
    const F = [
      [[1, 0, 0], [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]]],
      [[-1, 0, 0], [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]]],
      [[0, 1, 0], [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]]],
      [[0, -1, 0], [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]]],
      [[0, 0, 1], [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]]],
      [[0, 0, -1], [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]]]
    ];
    for (const [n, q] of F) this.quad(R(q[0]), R(q[1]), R(q[2]), R(q[3]), RN(n), cor, mat);
    return this;
  }
  /* perfil de revolução ao longo de a → b: perfil = [[t (0–1), raio], …] */
  lathe(a, b, perfil, cor, mat, { seg = 40, tampas = false } = {}) {
    const { u, v } = base(sub(b, a)), eixo = sub(b, a), L = Math.hypot(...eixo), w = norm(eixo);
    const ring = (t, r) => { const c = add(a, mul(eixo, t)); return Array.from({ length: seg + 1 }, (_, i) => { const ang = i / seg * Math.PI * 2; const d = add(mul(u, Math.cos(ang)), mul(v, Math.sin(ang))); return { p: add(c, mul(d, r)), d }; }); };
    const rings = perfil.map(([t, r]) => ring(t, r));
    for (let k = 0; k < perfil.length - 1; k++) {
      const [t0, r0] = perfil[k], [t1, r1] = perfil[k + 1];
      const dr = r1 - r0, dt = (t1 - t0) * L;
      const len = Math.hypot(dr, dt) || 1;
      const ids0 = [], ids1 = [];
      for (let i = 0; i <= seg; i++) {
        const n0 = norm(add(mul(rings[k][i].d, dt / len), mul(w, -dr / len)));
        ids0.push(this.v(rings[k][i].p, n0, cor, mat)); ids1.push(this.v(rings[k + 1][i].p, n0, cor, mat));
      }
      for (let i = 0; i < seg; i++) this.I.push(ids0[i], ids0[i + 1], ids1[i + 1], ids0[i], ids1[i + 1], ids1[i]);
    }
    if (tampas) { this.anel(a, mul(w, -1), perfil[0][1], 0, cor, mat, { seg }); this.anel(b, w, perfil[perfil.length - 1][1], 0, cor, mat, { seg }); }
    return this;
  }
  cilindro(a, b, r, cor, mat, { r2 = r, seg = 32, tampas = true } = {}) { return this.lathe(a, b, [[0, r], [1, r2]], cor, mat, { seg, tampas }); }
  /* anel plano (ou disco, se rIn = 0) com a face voltada para n; os dois lados ficam visíveis */
  anel(c, n, rOut, rIn, cor, mat, { seg = 48, doisLados = true } = {}) {
    const { u, v, w } = base(n);
    const lado = (nn, inv) => {
      const ids = [];
      for (let i = 0; i <= seg; i++) {
        const ang = i / seg * Math.PI * 2, d = add(mul(u, Math.cos(ang)), mul(v, Math.sin(ang)));
        ids.push([this.v(add(c, mul(d, rOut)), nn, cor, mat), this.v(add(c, mul(d, rIn)), nn, cor, mat)]);
      }
      for (let i = 0; i < seg; i++) {
        const [a0, b0] = ids[i], [a1, b1] = ids[i + 1];
        if (inv) this.I.push(a0, a1, b1, a0, b1, b0); else this.I.push(a0, b1, a1, a0, b0, b1);
      }
    };
    lado(w, false);
    if (doisLados) lado(mul(w, -1), true);
    return this;
  }
  esfera(c, r, cor, mat, { seg = 24, aneis = 14, sy = 1 } = {}) {
    const ids = [];
    for (let y = 0; y <= aneis; y++) {
      const th = y / aneis * Math.PI, row = [];
      for (let x = 0; x <= seg; x++) {
        const ph = x / seg * Math.PI * 2;
        const n = [Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)];
        row.push(this.v([c[0] + n[0] * r, c[1] + n[1] * r * sy, c[2] + n[2] * r], norm([n[0], n[1] / sy, n[2]]), cor, mat));
      }
      ids.push(row);
    }
    for (let y = 0; y < aneis; y++) for (let x = 0; x < seg; x++) this.I.push(ids[y][x], ids[y + 1][x], ids[y][x + 1], ids[y + 1][x], ids[y + 1][x + 1], ids[y][x + 1]);
    return this;
  }
  toro(c, n, R, r, cor, mat, { seg = 48, lados = 12 } = {}) {
    const { u, v, w } = base(n), ids = [];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, d = add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), row = [];
      for (let j = 0; j <= lados; j++) {
        const b = j / lados * Math.PI * 2, nn = add(mul(d, Math.cos(b)), mul(w, Math.sin(b)));
        row.push(this.v(add(c, add(mul(d, R), mul(nn, r))), nn, cor, mat));
      }
      ids.push(row);
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < lados; j++) this.I.push(ids[i][j], ids[i + 1][j], ids[i][j + 1], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
    return this;
  }
  /* cabo: um tubo que segue uma curva (pontos) */
  cabo(pts, r, cor, mat = MAT.borracha, { lados = 8 } = {}) {
    const rows = [];
    for (let i = 0; i < pts.length; i++) {
      const t = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
      const { u, v } = base(t), row = [];
      for (let j = 0; j <= lados; j++) { const a = j / lados * Math.PI * 2, d = add(mul(u, Math.cos(a)), mul(v, Math.sin(a))); row.push(this.v(add(pts[i], mul(d, r)), d, cor, mat)); }
      rows.push(row);
    }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < lados; j++) this.I.push(rows[i][j], rows[i + 1][j], rows[i][j + 1], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
    return this;
  }
  /* curva suave entre dois pontos que cai pela gravidade (para cabos sobre a bancada) */
  static catenaria(a, b, queda = 0.4, n = 24) {
    return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const p = add(a, mul(sub(b, a), t)); p[1] -= Math.sin(Math.PI * t) * queda; return p; });
  }
  build(E) {
    if (!this.I.length) return null;
    return E.geometry({ attributes: { aPos: { data: new Float32Array(this.P), size: 3 }, aNor: { data: new Float32Array(this.N), size: 3 }, aCol: { data: new Float32Array(this.C), size: 3 }, aMat: { data: new Float32Array(this.M), size: 4 } }, index: this.I });
  }
  get triangulos() { return this.I.length / 3; }
}

/* ---------------- sombreadores ---------------- */
const VS = `in vec3 aPos; in vec3 aNor; in vec3 aCol; in vec4 aMat; uniform mat4 uViewProj; uniform mat4 uModel;
out vec3 vN; out vec3 vW; out vec3 vCol; out vec4 vMat;
void main(){ vec4 w = uModel * vec4(aPos, 1.0); vW = w.xyz; vN = mat3(uModel) * aNor; vCol = aCol; vMat = aMat; gl_Position = uViewProj * w; }`;
const COMUM = `
uniform vec3 uLamp[3]; uniform vec3 uLampCol[3]; uniform float uAmb;
${LIGHT}
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
vec3 ceu(vec3 R){ float k = 0.5 + 0.5 * R.y; return mix(vec3(0.16, 0.15, 0.14), vec3(0.62, 0.64, 0.68), k) + vec3(1.0, 0.97, 0.9) * pow(max(R.y, 0.0), 24.0) * 1.6; }
vec3 iluminar(vec3 base, vec3 N, vec3 W, float gloss, float metal){
  vec3 V = normalize(uCam - W);
  float hemi = 0.5 + 0.5 * N.y;
  vec3 col = base * mix(vec3(0.07, 0.068, 0.066), vec3(0.24, 0.25, 0.28), hemi) * uAmb * (1.0 - 0.7 * metal);
  vec3 F0 = mix(vec3(0.04), base, metal);
  for (int i = 0; i < 3; i++) {
    vec3 L = uLamp[i] - W; float d = length(L); L /= d;
    float att = 1.0 / (1.0 + 0.0011 * d * d);
    float ndl = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float sp = pow(max(dot(N, H), 0.0), mix(6.0, 220.0, gloss)) * mix(0.15, 2.4, gloss);
    col += uLampCol[i] * att * (base * ndl * (1.0 - 0.9 * metal) + F0 * sp * ndl);
  }
  float fr = pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 Fr = F0 + (1.0 - F0) * fr * gloss;
  col += ceu(reflect(-V, N)) * Fr * mix(0.18, 0.9, metal) * (0.3 + 0.7 * gloss);
  return col;
}`;
const FS = `in vec3 vN; in vec3 vW; in vec3 vCol; in vec4 vMat; out vec4 o;
${COMUM}
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 base = toLin(vCol); float gloss = vMat.x, metal = vMat.y, pat = vMat.z, emit = vMat.w;
  vec3 W = vW;
  if (pat > 0.5 && pat < 1.5) { base *= 0.94 + 0.08 * n2(W.xz * 9.0) + 0.04 * n2(W.xz * 41.0); }
  else if (pat < 2.5 && pat > 1.5) { vec2 g = abs(fract(W.xz / 6.0) - 0.5); float l = smoothstep(0.485, 0.497, max(g.x, g.y)); base *= (0.92 + 0.1 * n2(floor(W.xz / 6.0) * 3.1)) * (1.0 - 0.45 * l) * (0.95 + 0.05 * n2(W.xz * 5.0)); }
  else if (pat < 3.5 && pat > 2.5) { base *= 0.9 + 0.12 * n2(vec2(W.x * 2.0, (W.y + W.z) * 160.0)); gloss *= 0.9 + 0.1 * n2(W.xy * 80.0); }
  else if (pat < 4.5 && pat > 3.5) { base *= 0.95 + 0.05 * n2(W.xy * 3.0) + 0.03 * n2(W.xy * 30.0); }
  else if (pat < 5.5 && pat > 4.5) { base *= 0.85 + 0.3 * step(0.93, h2(floor(W.xz * 60.0))); }
  else if (pat < 6.5 && pat > 5.5) { float v = sin((W.x + n2(W.xz * vec2(0.8, 6.0)) * 0.9) * 26.0) * 0.5 + 0.5; base *= 0.82 + 0.22 * v; }
  else if (pat < 7.5 && pat > 6.5) { base *= 0.97 + 0.04 * n2(W.xy * 70.0 + W.zz * 50.0); }
  vec3 c = iluminar(base, N, W, gloss, metal) + base * emit * 1.4;
  o = finish(c, 1.0);
}`;
const FS_VIDRO = `in vec3 vN; in vec3 vW; in vec3 vCol; in vec4 vMat; uniform float uAlpha; out vec4 o;
${COMUM}
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(uCam - vW); if (dot(N, V) < 0.0) N = -N;
  float c = max(dot(N, V), 0.0);
  float fr = 0.04 + 0.96 * pow(1.0 - c, 5.0);
  vec3 tint = toLin(vCol);
  vec3 col = tint * 0.08 + ceu(reflect(-V, N)) * fr * 0.9;
  for (int i = 0; i < 3; i++) { vec3 L = normalize(uLamp[i] - vW); vec3 H = normalize(L + V); col += uLampCol[i] * pow(max(dot(N, H), 0.0), 260.0) * 3.0; }
  col += toLin(vCol) * vMat.w * 0.8;
  float a = clamp(uAlpha * (0.35 + 0.65 * (1.0 - c)) + fr * 0.6, 0.0, 0.92);
  o = finish(col, a);
}`;
const cache = new WeakMap();
function progs(E) {
  if (!cache.has(E)) cache.set(E, { solido: E.program(VS, FS), vidro: E.program(VS, FS_VIDRO) });
  return cache.get(E);
}

/* luminárias do teto (posições no espaço do laboratório, unidades de 10 cm) */
export const LUZ = { lamp: [-9, 22, 6, 9, 22, 4, 0, 14, 16], cor: [1.05, 1.0, 0.92, 0.95, 0.95, 1.0, 0.55, 0.55, 0.6], amb: 1 };

/* conjunto pronto para desenhar: uma malha opaca e uma de vidro */
export class Peca {
  constructor(E, { solido, vidro }) { this.E = E; this.s = solido?.build(E); this.g = vidro?.build(E); this.tri = (solido?.triangulos || 0) + (vidro?.triangulos || 0); }
  uniforms(r, model) { return { ...r.common, uModel: model, uLamp: LUZ.lamp, uLampCol: LUZ.cor, uAmb: LUZ.amb }; }
  solido(r, model) { if (this.s) this.E.draw(this.s, progs(this.E).solido, this.uniforms(r, model), { cull: 'none' }); }
  vidro(r, model, alpha = 0.12) { if (this.g) this.E.draw(this.g, progs(this.E).vidro, { ...this.uniforms(r, model), uAlpha: alpha }, { blend: 'alpha', depthWrite: false, cull: 'none' }); }
  release() { if (this.s) this.E.release(this.s); if (this.g) this.E.release(this.g); }
}

/* ---------------- a sala: piso, paredes, bancada com gavetas, prateleira com vidraria ---------------- */
const C = { piso: hex('#9aa0a6'), parede: hex('#e4e2dc'), rodape: hex('#5d6168'), tampo: hex('#22252a'), movel: hex('#d9dcdf'), puxador: hex('#b9bec4'), prateleira: hex('#c9ccd0'), azulejo: hex('#f1f2f0') };
export function sala(m, v, { topo = 0, largura = 30, fundo = -5.2, frente = 4.2, prateleira = true } = {}) {
  const yPiso = topo - 9.2;
  m.box([0, yPiso - 0.2, 0], [160, 0.4, 120], C.piso, MAT.piso);
  m.box([0, yPiso + 15, fundo - 2.2], [160, 32, 0.4], C.parede, MAT.parede);
  m.box([-60, yPiso + 15, 0], [0.4, 32, 120], C.parede, MAT.parede);
  m.box([0, yPiso + 0.4, fundo - 1.95], [160, 0.8, 0.1], C.rodape, MAT.liso);
  // azulejos atrás da bancada
  m.box([0, topo + 2.4, fundo - 1.95], [largura + 2, 4.8, 0.08], C.azulejo, { gloss: 0.6, metal: 0, pattern: 2 });
  // bancada: tampo de resina, armários com gavetas e puxadores
  const prof = frente - fundo + 2;
  const zc = (frente + fundo) / 2 - 0.9;
  m.box([0, topo - 0.2, zc], [largura, 0.4, prof], C.tampo, MAT.resina);
  m.box([0, topo - 4.8, zc - 0.3], [largura - 0.6, 8.8, prof - 1.2], C.movel, MAT.liso);
  m.box([0, yPiso + 0.35, zc - 0.1], [largura - 1.2, 0.7, prof - 1.4], C.rodape, MAT.liso);
  const portas = Math.max(2, Math.round(largura / 6));
  for (let i = 0; i < portas; i++) {
    const x = -largura / 2 + (i + 0.5) * largura / portas, wd = largura / portas - 0.25;
    const zf = zc - 0.3 + (prof - 1.2) / 2 + 0.05;
    m.box([x, topo - 1.6, zf], [wd, 2.2, 0.12], C.movel, { gloss: 0.4, metal: 0, pattern: 0 });
    m.box([x, topo - 6.0, zf], [wd, 6.0, 0.12], C.movel, { gloss: 0.4, metal: 0, pattern: 0 });
    m.box([x, topo - 1.2, zf + 0.12], [wd * 0.35, 0.18, 0.18], C.puxador, MAT.metal);
    m.box([x + wd * 0.38, topo - 4.0, zf + 0.12], [0.18, 1.4, 0.18], C.puxador, MAT.metal);
  }
  if (prateleira) {
    const yp = topo + 7.5, zp = fundo - 0.9;
    m.box([0, yp, zp], [largura * 0.8, 0.25, 2.2], C.prateleira, MAT.laminado);
    for (const x of [-largura * 0.36, largura * 0.36]) m.box([x, yp - 0.9, zp - 0.8], [0.25, 1.8, 0.4], C.puxador, MAT.metal);
    // vidraria e frascos (enfeite, sem função)
    const frascos = [[-11, 'b'], [-9.6, 'e'], [-8.2, 'b'], [-6.5, 'f'], [5.5, 'r'], [7.2, 'b'], [8.6, 'e'], [10.4, 'r']];
    for (const [x, tipo] of frascos) {
      if (x < -largura * 0.4 || x > largura * 0.4) continue;
      const y0 = yp + 0.13;
      if (tipo === 'b') v.lathe([x, y0, zp], [x, y0 + 1.5, zp], [[0, 0.55], [0.94, 0.55], [1, 0.6]], hex('#dfe9f2'), MAT.liso, { seg: 24, tampas: false }).anel([x, y0 + 0.01, zp], [0, 1, 0], 0.55, 0, hex('#dfe9f2'), MAT.liso, { seg: 24 });
      if (tipo === 'e') v.lathe([x, y0, zp], [x, y0 + 1.8, zp], [[0, 0.7], [0.1, 0.72], [0.55, 0.26], [0.62, 0.22], [1, 0.22]], hex('#e5eef6'), MAT.liso, { seg: 24 });
      if (tipo === 'f') { v.esfera([x, y0 + 0.75, zp], 0.75, hex('#e5eef6'), MAT.liso, { seg: 20, aneis: 12 }); v.cilindro([x, y0 + 1.4, zp], [x, y0 + 2.3, zp], 0.18, hex('#e5eef6'), MAT.liso, { seg: 16, tampas: false }); }
      if (tipo === 'r') { m.cilindro([x, y0, zp], [x, y0 + 1.6, zp], 0.42, hex(x > 8 ? '#8c5a2b' : '#2f5f8a'), { gloss: 0.6, metal: 0, pattern: 0 }, { seg: 20 }); m.cilindro([x, y0 + 1.6, zp], [x, y0 + 1.95, zp], 0.25, hex('#202326'), MAT.plastico, { seg: 16 }); m.box([x, y0 + 0.8, zp + 0.43], [0.55, 0.7, 0.02], hex('#f3efe4'), MAT.liso); }
    }
  }
  // luminárias (painéis acesos no teto)
  for (const [x, z] of [[-9, 6], [9, 4]]) m.box([x, topo + 22.4, z], [7, 0.15, 2.4], [1, 0.98, 0.94], MAT.luz(2.2));
}

/* placa de identificação com o nome do equipamento (moldura) — o texto vai num rótulo HTML */
export function placa(m, c, w = 3, h = 0.8) {
  m.box(c, [w, h, 0.06], hex('#1c2027'), MAT.plastico);
  m.box([c[0], c[1], c[2] + 0.035], [w - 0.12, h - 0.12, 0.01], hex('#2b313b'), { gloss: 0.6, metal: 0, pattern: 0 });
}
/* fonte de alimentação de bancada: caixa, painel, mostradores e bornes */
export function fonte(m, c, { w = 3.2, h = 1.6, d = 2.2, cor = '#cfd3d8', visor = '#0c2a1c', rotY = 0 } = {}) {
  m.box([c[0], c[1] + h / 2, c[2]], [w, h, d], hex(cor), MAT.liso, { rotY });
  const s = Math.sin(rotY), co = Math.cos(rotY);
  const f = (dx, dy, dz = 0) => [c[0] + dx * co + (d / 2 + 0.03 + dz) * s, c[1] + dy, c[2] - dx * s + (d / 2 + 0.03 + dz) * co];
  m.box(f(-w * 0.22, h * 0.68), [w * 0.42, h * 0.32, 0.04], hex(visor), MAT.luz(0.35), { rotY });
  for (const dx of [w * 0.12, w * 0.3]) m.cilindro(f(dx, h * 0.62), f(dx, h * 0.62, 0.22), 0.16, hex('#2a2d33'), MAT.plastico, { seg: 18 });
  for (const [dx, cc] of [[-w * 0.3, '#c62d2d'], [-w * 0.12, '#1d1f22'], [w * 0.12, '#c62d2d'], [w * 0.3, '#1d1f22']]) m.cilindro(f(dx, h * 0.22), f(dx, h * 0.22, 0.18), 0.09, hex(cc), MAT.plastico, { seg: 12 });
  m.box([c[0], c[1] + 0.06, c[2]], [w + 0.1, 0.12, d + 0.1], hex('#2a2d33'), MAT.borracha, { rotY });
}
