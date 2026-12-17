/* Diário dos BNs — Laboratório de Pilhas: solução translúcida dentro do béquer.
   A cor segue a lei de Beer-Lambert: a luz que atravessa a solução perde intensidade em exp(−k·ε·c·espessura).
   A espessura é calculada no sombreador (raio da câmera × cilindro do líquido), então a cor fica mais forte
   onde se olha através de mais solução — como num béquer real. ε (absortividade visual) vem de dados.js. uOff desloca o líquido inteiro (vista explodida da evolução das pilhas). */
import { LIGHT } from '../../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261203-1';

const VS = `in vec3 aPos; in vec3 aNor; uniform mat4 uViewProj; uniform vec3 uOff; out vec3 vW; out vec3 vN;
void main(){ vW = aPos + uOff; vN = aNor; gl_Position = uViewProj * vec4(vW, 1.0); }`;
const FS = `in vec3 vW; in vec3 vN; out vec4 o;
uniform vec2 uC; uniform float uR; uniform vec2 uY; uniform vec3 uK; uniform vec3 uCor; uniform float uSel; uniform vec3 uOff;
${LIGHT}
void main(){
  vec3 d = normalize(vW - uCam);
  // interseção do raio com o cilindro vertical (eixo em uC, raio uR) entre as alturas uY.x e uY.y
  vec2 oc = uCam.xz - (uC + uOff.xz); vec2 dd = d.xz;
  float a = dot(dd, dd), b = dot(oc, dd), c = dot(oc, oc) - uR * uR, h = b * b - a * c;
  float t0 = 0.0, t1 = 0.0;
  if (h > 0.0 && a > 1e-6) { float s = sqrt(h); t0 = (-b - s) / a; t1 = (-b + s) / a; }
  else if (c < 0.0) { t0 = -1e5; t1 = 1e5; }
  if (abs(d.y) > 1e-5) { float ya = (uY.x + uOff.y - uCam.y) / d.y, yb = (uY.y + uOff.y - uCam.y) / d.y; t0 = max(t0, min(ya, yb)); t1 = min(t1, max(ya, yb)); }
  float tIn = max(t0, dot(vW - uCam, d) - 0.02);
  float esp = max(t1 - tIn, 0.0);
  vec3 tr = exp(-uK * esp);
  float alpha = clamp(1.0 - (tr.r + tr.g + tr.b) / 3.0, 0.0, 0.9);
  vec3 N = normalize(vN); vec3 V = -d;
  float fres = pow(1.0 - abs(dot(N, V)), 4.0);
  vec3 H = normalize(uL1 + V);
  float spec = pow(max(dot(N, H), 0.0), 120.0) * (N.y > 0.5 ? 1.6 : 0.5);
  vec3 col = toLin(uCor) * (0.55 + 0.35 * max(dot(N, uL1), 0.0)) + vec3(spec) + vec3(0.9, 0.95, 1.0) * fres * 0.25;
  col += vec3(1.0, 0.9, 0.5) * uSel * 0.18;
  float topo = N.y > 0.5 ? 0.16 : 0.0;   // a superfície da solução fica visível mesmo quando ela é incolor
  o = finish(col, clamp(alpha + topo + fres * 0.3 + spec * 0.5 + uSel * 0.1, 0.0, 0.95));
}`;

const cache = new WeakMap();
const prog = (E) => { if (!cache.has(E)) cache.set(E, E.program(VS, FS)); return cache.get(E); };

/* cilindro do líquido: parede lateral + superfície de cima (normal para cima) */
function geometria(E, cx, cz, r, y0, y1, seg = 64) {
  const P = [], N = [], I = [];
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
    P.push(cx + x * r, y0, cz + z * r, cx + x * r, y1, cz + z * r); N.push(x, 0, z, x, 0, z);
  }
  for (let i = 0; i < seg; i++) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  const c0 = P.length / 3;
  P.push(cx, y1, cz); N.push(0, 1, 0);
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; P.push(cx + Math.cos(a) * r, y1, cz + Math.sin(a) * r); N.push(0, 1, 0); }
  for (let i = 0; i < seg; i++) I.push(c0, c0 + 1 + i, c0 + 2 + i);
  return E.geometry({ attributes: { aPos: { data: new Float32Array(P), size: 3 }, aNor: { data: new Float32Array(N), size: 3 } }, index: I });
}

export class Liquido {
  constructor(E, { cx, cz = 0, r, y0, y1 }) { this.E = E; this.cfg = { cx, cz, r, y0, y1 }; this.g = geometria(E, cx, cz, r, y0, y1); this.k = [0.075, 0.04, 0.022]; this.cor = [0.8, 0.88, 0.95]; this.sel = 0; this.off = [0, 0, 0]; }
  /** cor: sRGB do íon (null = incolor) · eps: absortividade visual (cm⁻¹ por mol/L) · c: mol/L */
  tingir(cor, eps, c) {
    const agua = [0.075, 0.04, 0.022];
    if (!cor) { this.k = agua; this.cor = [0.82, 0.9, 0.97]; return; }
    const lin = cor.map((v) => v ** 2.2);
    this.k = lin.map((v, i) => agua[i] + eps * c * (1 - v) * 1.6);
    const forca = Math.min(1, eps * c * 2.2);
    this.cor = [0.82, 0.9, 0.97].map((w, i) => w + (cor[i] - w) * forca);
  }
  draw(r) {
    const { cx, cz, r: R, y0, y1 } = this.cfg;
    this.E.draw(this.g, prog(this.E), { ...r.common, uC: [cx, cz], uR: R, uY: [y0, y1], uK: this.k, uCor: this.cor, uSel: this.sel, uOff: this.off }, { blend: 'alpha', depthWrite: false, cull: 'none' }); // faces de trás quase não somam: a espessura começa no fragmento
  }
  release() { this.E.release(this.g); }
}
