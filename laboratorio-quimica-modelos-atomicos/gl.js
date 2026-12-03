/* Diário dos BNs — Laboratório de Modelos Atômicos: recursos gráficos comuns aos seis modelos.
   Programas e conjuntos dinâmicos (esferas, sinais, órbitas, meio translúcido, faixas) sobre o motor
   WebGL2 do site (/cosmos/engine.js). Cada modelo só descreve o que desenhar. */
import { m4 } from '../cosmos/engine.js';

export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const COLORS = {
  proton: '#d2604f', neutron: '#97a3b6', electron: '#6cc8ff', positive: '#f08a64', dalton: '#8f7357',
  oxygen: '#e06a5a', carbon: '#4f5663', alpha: '#ffd166', gold: '#e3b65e', select: '#ffe08a'
};

const LIGHT = `
uniform vec3 uL1; uniform vec3 uL2; uniform vec3 uCam; uniform float uFade; uniform vec3 uBg;
vec3 toLin(vec3 c){ return pow(c, vec3(2.2)); }
vec3 tone(vec3 x){ x = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14); return pow(clamp(x, 0.0, 1.0), vec3(1.0 / 2.2)); }
vec3 shade(vec3 base, vec3 N, vec3 W, float gloss, float ao, float emit){
  vec3 V = normalize(uCam - W);
  float ndl = dot(N, uL1);
  float wrap = max((ndl + 0.3) / 1.3, 0.0);
  float back = max(dot(N, uL2), 0.0);
  vec3 H = normalize(uL1 + V);
  float spec = pow(max(dot(N, H), 0.0), mix(14.0, 110.0, gloss)) * mix(0.08, 0.7, gloss);
  float hemi = 0.5 + 0.5 * N.y;
  vec3 amb = mix(vec3(0.05, 0.055, 0.08), vec3(0.17, 0.19, 0.25), hemi);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 col = base * (amb + wrap * vec3(1.05, 1.0, 0.94) + back * 0.22 * vec3(0.5, 0.62, 0.95)) * ao;
  col += spec * ao * vec3(1.0, 0.98, 0.95);
  col += fres * 0.14 * (base + 0.25);
  col += base * emit;
  return col;
}
vec4 finish(vec3 c, float a){ return vec4(mix(uBg, tone(c), uFade), a * uFade); }`;

const BG_VS = `in vec2 aPos; out vec2 vP; void main(){ vP = aPos; gl_Position = vec4(aPos, 0.999, 1.0); }`;
const BG_FS = `in vec2 vP; uniform float uAspect; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ vec2 p = vP; p.x *= uAspect; float r = length(p * vec2(0.8, 1.0));
  vec3 c = mix(vec3(0.075, 0.095, 0.15), vec3(0.018, 0.022, 0.04), smoothstep(0.0, 1.5, r));
  o = vec4(c + (h(gl_FragCoord.xy) - 0.5) / 255.0, 1.0); }`;
export const BG_RGB = [0.05, 0.062, 0.1];

const SPH_VS = `in vec3 aPos; in vec3 iPos; in float iRad; in vec3 iCol; in vec2 iFx;
uniform mat4 uViewProj; uniform mat4 uModel;
out vec3 vN; out vec3 vW; out vec3 vCol; out vec2 vFx; out vec3 vL;
void main(){ vec4 w = uModel * vec4(iPos + aPos * iRad, 1.0); vN = normalize(mat3(uModel) * aPos); vW = w.xyz; vCol = iCol; vFx = iFx; vL = aPos;
  gl_Position = uViewProj * w; }`;
const SPH_FS = `in vec3 vN; in vec3 vW; in vec3 vCol; in vec2 vFx; in vec3 vL; uniform float uGloss; uniform vec4 uClip; uniform vec3 uCap; uniform float uGrain; out vec4 o;
${LIGHT}
float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  if (uClip.w > 0.5 && dot(vL, uClip.xyz) > 0.0) discard;
  vec3 base = toLin(vCol);
  if (uGrain > 0.0) { float g = vnoise(vL * 7.0) * 0.6 + vnoise(vL * 23.0) * 0.4; base *= 1.0 + uGrain * (g - 0.5); }
  if (!gl_FrontFacing) { // face de corte: interior uniforme
    vec3 n = normalize(mat3(1.0) * (-uClip.xyz));
    vec3 cap = toLin(uCap); if (uGrain > 0.0) cap *= 1.0 + uGrain * (vnoise(vL * 9.0) - 0.5);
    o = finish(cap * (0.55 + 0.45 * max(dot(n, uL1), 0.0)), 1.0); return; }
  vec3 c = shade(base, normalize(vN), vW, uGloss, 1.0, vFx.x);
  c += vec3(1.0, 0.85, 0.45) * vFx.y * 0.35;
  o = finish(c, 1.0);
}`;

const BB_VS = `in vec2 aCorner; in vec3 iPos; in float iSize; in vec4 iCol; in float iShape;
uniform mat4 uViewProj; uniform mat4 uModel; uniform vec3 uRight; uniform vec3 uUp;
out vec2 vC; out vec4 vCol; out float vShape;
void main(){ vec3 c = (uModel * vec4(iPos, 1.0)).xyz; vC = aCorner; vCol = iCol; vShape = iShape;
  gl_Position = uViewProj * vec4(c + (uRight * aCorner.x + uUp * aCorner.y) * iSize, 1.0); }`;
const BB_FS = `in vec2 vC; in vec4 vCol; in float vShape; uniform float uFade; out vec4 o;
void main(){
  float a;
  if (vShape < 0.5) { float d = dot(vC, vC); if (d > 1.0) discard; a = exp(-d * 4.0) * (1.0 - d); }
  else if (vShape < 1.5) { vec2 q = abs(vC); float bar = min(max(q.x - 0.62, q.y - 0.14), max(q.x - 0.14, q.y - 0.62)); a = 1.0 - smoothstep(-0.04, 0.04, bar); }
  else if (vShape < 2.5) { vec2 q = abs(vC); float bar = max(q.x - 0.62, q.y - 0.14); a = 1.0 - smoothstep(-0.04, 0.04, bar); }
  else { float d = abs(length(vC) - 0.8); a = 1.0 - smoothstep(0.06, 0.14, d); }
  if (a < 0.01) discard;
  o = vec4(vCol.rgb, vCol.a * a * uFade);
}`;

/* órbita circular ou elíptica como um tubo fino; o núcleo fica num dos focos */
const ORB_VS = `in vec2 aUV; uniform mat4 uViewProj; uniform mat4 uM; uniform float uA; uniform float uB; uniform float uC; uniform float uTube;
out float vU; out vec3 vN; out vec3 vW;
void main(){
  float u = aUV.x * 6.28318530718, v = aUV.y * 6.28318530718;
  vec3 p = vec3(uA * cos(u) - uC, 0.0, uB * sin(u));
  vec3 t = normalize(vec3(-uA * sin(u), 0.0, uB * cos(u)));
  vec3 side = normalize(cross(t, vec3(0.0, 1.0, 0.0)));
  vec3 n = side * cos(v) + vec3(0.0, 1.0, 0.0) * sin(v);
  vec4 w = uM * vec4(p + n * uTube, 1.0);
  vN = mat3(uM) * n; vW = w.xyz; vU = u;
  gl_Position = uViewProj * w;
}`;
const ORB_FS = `in float vU; in vec3 vN; in vec3 vW; uniform vec3 uCam; uniform vec3 uColor; uniform float uAlpha; uniform float uDash; uniform float uFade;
uniform float uHead; uniform float uTrail; out vec4 o;
void main(){
  if (uDash > 0.5 && fract(vU / 6.28318530718 * uDash) > 0.55) discard;
  vec3 V = normalize(uCam - vW);
  float rim = 1.0 - abs(dot(normalize(vN), V));
  float d = mod(uHead - vU, 6.28318530718);
  float trail = uTrail > 0.0 ? exp(-d / 0.9) * uTrail : 0.0;
  float a = uAlpha * (0.55 + 0.45 * rim) + trail * 0.6;
  o = vec4(uColor * (0.9 + trail), clamp(a, 0.0, 1.0) * uFade);
}`;

/* meio translúcido esférico: a opacidade depende da espessura atravessada (aspecto volumétrico) */
const MED_VS = `in vec3 aPos; uniform mat4 uViewProj; uniform mat4 uModel; uniform float uR; out vec3 vW;
void main(){ vec4 w = uModel * vec4(aPos * uR, 1.0); vW = w.xyz; gl_Position = uViewProj * w; }`;
const MED_FS = `in vec3 vW; uniform vec3 uCam; uniform vec3 uCenter; uniform float uR; uniform vec3 uColor; uniform float uDensity; uniform float uRim; uniform float uFade; out vec4 o;
void main(){
  vec3 d = normalize(vW - uCam);
  vec3 oc = uCam - uCenter;
  float b = dot(oc, d), c = dot(oc, oc) - uR * uR, h = b * b - c;
  float thick = h > 0.0 ? 2.0 * sqrt(h) : 0.0;
  float a = 1.0 - exp(-uDensity * thick / uR);
  vec3 n = normalize(vW - uCenter);
  float rim = pow(1.0 - abs(dot(n, -d)), 2.5);
  vec3 col = uColor * (0.75 + 0.5 * a) + uColor * rim * uRim;
  o = vec4(col, clamp(a + rim * uRim * 0.35, 0.0, 1.0) * uFade);
}`;

/* faixas voltadas para a câmera (trajetórias e fótons), montadas no processador a cada quadro */
const RIB_VS = `in vec3 aPos; in vec4 aCol; uniform mat4 uViewProj; out vec4 vCol; void main(){ vCol = aCol; gl_Position = uViewProj * vec4(aPos, 1.0); }`;
const RIB_FS = `in vec4 vCol; uniform float uFade; out vec4 o; void main(){ o = vec4(vCol.rgb, vCol.a * uFade); }`;

const TEX_VS = `in vec2 aPos; out vec2 vUv; void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;
const TEX_FS = `in vec2 vUv; uniform sampler2D uTex; uniform float uFade; out vec4 o; void main(){ vec4 c = texture(uTex, vUv); o = c * uFade; }`;

const cache = new WeakMap();
export function programs(E) {
  if (cache.has(E)) return cache.get(E);
  const P = {
    bg: E.program(BG_VS, BG_FS), sphere: E.program(SPH_VS, SPH_FS), bb: E.program(BB_VS, BB_FS),
    orbit: E.program(ORB_VS, ORB_FS), medium: E.program(MED_VS, MED_FS), ribbon: E.program(RIB_VS, RIB_FS), tex: E.program(TEX_VS, TEX_FS)
  };
  cache.set(E, P);
  return P;
}
export { LIGHT };

/* ---------- geometrias ---------- */
export function sphereData(seg = 28, ring = 18) {
  const pos = [], idx = [];
  for (let y = 0; y <= ring; y++) {
    const th = y / ring * Math.PI;
    for (let x = 0; x <= seg; x++) { const ph = x / seg * Math.PI * 2; pos.push(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)); }
  }
  for (let y = 0; y < ring; y++) for (let x = 0; x < seg; x++) { const a = y * (seg + 1) + x, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return { pos: new Float32Array(pos), idx };
}
const SPHERES = { hi: sphereData(40, 26), mid: sphereData(24, 16), lo: sphereData(14, 9) };
function tubeUV(seg = 240, tube = 8) {
  const uv = [], idx = [];
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= tube; j++) uv.push(i / seg, j / tube);
  for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) { const a = i * (tube + 1) + j, b = a + tube + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return { uv: new Float32Array(uv), idx };
}

function upload(E, geo, name, data) {
  const gl = E.gl, b = geo.buffers[name];
  gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
}

/* conjunto de esferas instanciadas e atualizáveis */
export class SphereSet {
  constructor(E, max, detail = 'mid') {
    this.E = E; this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.rad = new Float32Array(max); this.col = new Float32Array(max * 3); this.fx = new Float32Array(max * 2);
    const s = SPHERES[detail];
    this.geo = E.geometry({ attributes: { aPos: { data: s.pos, size: 3 }, iPos: { data: this.pos, size: 3, divisor: 1 }, iRad: { data: this.rad, size: 1, divisor: 1 }, iCol: { data: this.col, size: 3, divisor: 1 }, iFx: { data: this.fx, size: 2, divisor: 1 } }, index: s.idx, instanceCount: 0 });
  }
  clear() { this.n = 0; }
  add(p, r, c, emit = 0, hi = 0) {
    const i = this.n++;
    this.pos.set(p, i * 3); this.rad[i] = r; this.col.set(c, i * 3); this.fx[i * 2] = emit; this.fx[i * 2 + 1] = hi;
    return i;
  }
  flush() { for (const k of ['iPos', 'iRad', 'iCol', 'iFx']) upload(this.E, this.geo, k, { iPos: this.pos, iRad: this.rad, iCol: this.col, iFx: this.fx }[k]); }
  draw(r, model, { gloss = 0.7, clip = null, cap = [0.8, 0.7, 0.5], grain = 0 } = {}) {
    if (!this.n) return;
    this.flush();
    r.E.draw(this.geo, r.P.sphere, { ...r.common, uModel: model, uGloss: gloss, uClip: clip ? [...clip, 1] : [0, 0, 0, 0], uCap: cap, uGrain: grain }, { cull: clip ? 'none' : 'back', instances: this.n });
  }
  release() { this.E.release(this.geo); }
}

/* sinais e brilhos (0 brilho, 1 “+”, 2 “−”, 3 anel) */
export class BillboardSet {
  constructor(E, max) {
    this.E = E; this.n = 0;
    this.pos = new Float32Array(max * 3); this.size = new Float32Array(max); this.col = new Float32Array(max * 4); this.shape = new Float32Array(max);
    this.geo = E.geometry({ attributes: { aCorner: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 }, iPos: { data: this.pos, size: 3, divisor: 1 }, iSize: { data: this.size, size: 1, divisor: 1 }, iCol: { data: this.col, size: 4, divisor: 1 }, iShape: { data: this.shape, size: 1, divisor: 1 } }, mode: E.gl.TRIANGLE_STRIP, count: 4, instanceCount: 0 });
  }
  clear() { this.n = 0; }
  add(p, size, rgba, shape = 0) { const i = this.n++; this.pos.set(p, i * 3); this.size[i] = size; this.col.set(rgba, i * 4); this.shape[i] = shape; }
  draw(r, model, { additive = true, depthTest = true } = {}) {
    if (!this.n) return;
    upload(this.E, this.geo, 'iPos', this.pos); upload(this.E, this.geo, 'iSize', this.size); upload(this.E, this.geo, 'iCol', this.col); upload(this.E, this.geo, 'iShape', this.shape);
    r.E.draw(this.geo, r.P.bb, { ...r.common, uModel: model, uRight: r.right, uUp: r.up }, { blend: additive ? 'add' : 'alpha', depthWrite: false, depthTest, cull: 'none', instances: this.n });
  }
  release() { this.E.release(this.geo); }
}

/* órbitas (círculo: a = b, c = 0; elipse com o núcleo no foco: c = √(a² − b²)) */
let tubeCache = new WeakMap();
export function drawOrbit(r, { a, b = a, rot = m4.identity(), model = m4.identity(), tube = 0.02, color = [0.55, 0.68, 0.9], alpha = 0.25, dash = 0, head = 0, trail = 0 }) {
  let g = tubeCache.get(r.E);
  if (!g) { const t = tubeUV(); g = r.E.geometry({ attributes: { aUV: { data: t.uv, size: 2 } }, index: t.idx }); tubeCache.set(r.E, g); }
  const c = Math.sqrt(Math.max(0, a * a - b * b));
  r.E.draw(g, r.P.orbit, { ...r.common, uM: m4.multiply(model, rot), uA: a, uB: b, uC: c, uTube: tube, uColor: color, uAlpha: alpha, uDash: dash, uHead: head, uTrail: trail }, { blend: 'alpha', depthWrite: false, cull: 'none' });
}

let medCache = new WeakMap();
export function drawMedium(r, { model = m4.identity(), R = 1, color = [0.9, 0.5, 0.4], density = 0.6, rim = 0.4 }) {
  let g = medCache.get(r.E);
  if (!g) { g = r.E.geometry({ attributes: { aPos: { data: SPHERES.hi.pos, size: 3 } }, index: SPHERES.hi.idx }); medCache.set(r.E, g); }
  r.E.draw(g, r.P.medium, { ...r.common, uModel: model, uR: R, uCenter: [model[12], model[13], model[14]], uColor: color, uDensity: density, uRim: rim }, { blend: 'alpha', depthWrite: false, cull: 'back' });
}

/* faixa voltada para a câmera ao longo de uma linha (cores por ponto, largura por ponto) */
export class Ribbon {
  constructor(E, maxPts = 4096) {
    this.E = E; this.max = maxPts;
    this.pos = new Float32Array(maxPts * 2 * 3); this.col = new Float32Array(maxPts * 2 * 4);
    this.geo = E.geometry({ attributes: { aPos: { data: this.pos, size: 3 }, aCol: { data: this.col, size: 4 } }, mode: E.gl.TRIANGLE_STRIP, count: 0 });
    this.n = 0;
  }
  begin() { this.n = 0; }
  /* pts: [[x,y,z], …]; cols: [[r,g,b,a], …]; widths: número ou lista. Linhas separadas são unidas por triângulos degenerados. */
  line(r, pts, cols, widths) {
    if (pts.length < 2 || this.n > this.max * 2 - 8) return;
    const cam = r.camPos;
    const startN = this.n;
    for (let i = 0; i < pts.length && this.n < this.max * 2 - 4; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], s = pts[Math.max(i - 1, 0)];
      const t = [q[0] - s[0], q[1] - s[1], q[2] - s[2]];
      const v = [cam[0] - p[0], cam[1] - p[1], cam[2] - p[2]];
      let side = [t[1] * v[2] - t[2] * v[1], t[2] * v[0] - t[0] * v[2], t[0] * v[1] - t[1] * v[0]];
      const L = Math.hypot(...side) || 1;
      const w = (Array.isArray(widths) ? widths[i] : widths) / L;
      side = side.map((x) => x * w);
      const c = cols[i] || cols[cols.length - 1];
      if (i === 0 && startN > 0) { this.push([p[0] + side[0], p[1] + side[1], p[2] + side[2]], [0, 0, 0, 0]); }
      this.push([p[0] + side[0], p[1] + side[1], p[2] + side[2]], c);
      this.push([p[0] - side[0], p[1] - side[1], p[2] - side[2]], c);
    }
    const last = this.n - 1;
    this.push([this.pos[last * 3], this.pos[last * 3 + 1], this.pos[last * 3 + 2]], [0, 0, 0, 0]);
  }
  push(p, c) { if (this.n >= this.max * 2) return; this.pos.set(p, this.n * 3); this.col.set(c, this.n * 4); this.n++; }
  draw(r, { additive = true } = {}) {
    if (this.n < 4) return;
    upload(this.E, this.geo, 'aPos', this.pos.subarray(0, this.n * 3));
    upload(this.E, this.geo, 'aCol', this.col.subarray(0, this.n * 4));
    r.E.draw(this.geo, r.P.ribbon, { ...r.common }, { blend: additive ? 'add' : 'alpha', depthWrite: false, cull: 'none', count: this.n });
  }
  release() { this.E.release(this.geo); }
}

/* matrizes úteis */
export const rotY = (a) => m4.compose([0, 0, 0], a, 0, 1);
export const rotXY = (y, x) => m4.compose([0, 0, 0], y, x, 1);
export const translate = (p, s = 1) => m4.compose(p, 0, 0, s);
export const apply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
