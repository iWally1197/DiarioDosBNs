/* Diário dos BNs — Tabela Periódica 3D: visualizador do átomo (WebGL2, motor do site em /cosmos/engine.js).
   Um AtomView por tela (a comparação usa dois). Três representações, nunca misturadas:
   • camadas  — modelo didático de Bohr: núcleo, uma órbita circular por camada, elétrons animados;
   • nuvem    — densidade eletrônica total (aproximação hidrogenoide com Z* de Slater);
   • orbital  — um orbital real (px, dxy…) de um subnível ocupado, colorido pela fase da função de onda.
   Elétrons são calculados na GPU a partir do tempo: nada é reenviado à placa a cada quadro. */
import { Engine, Camera, m4, v3 } from '../cosmos/engine.js';
import { analyze, slaterZeff, subLabel } from './eletrosfera.js?v=tabela-20261202-2';
import { sampleDensity, sampleOrbital, radiusContaining } from './orbitais.js?v=tabela-20261202-2';
import { packNucleus } from './nucleo.js?v=tabela-20261202-2';

const srgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const COLORS = {
  proton: '#d2604f', neutron: '#97a3b6', electron: '#6cc8ff', valence: '#f5c35c',
  sub: ['#6cc8ff', '#b08cff', '#4fd6a0', '#ff9a66'], plus: '#5ea8ff', minus: '#ff9f4a'
};
const C = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, Array.isArray(v) ? v.map(srgb) : srgb(v)]));

/* planos das órbitas: inclinações pequenas e variadas, para dar profundidade sem embaralhar as camadas */
const INCL = [0.0, 0.17, -0.13, 0.21, -0.17, 0.12, -0.23];
const NODE = [0.0, 0.95, 2.15, 3.35, 4.45, 5.5, 1.6];
const OFFSET = [0.3, 1.2, 2.6, 0.7, 3.9, 5.1, 2.2];

/* ---------------- shaders ---------------- */
const LIGHT = `
uniform vec3 uL1; uniform vec3 uL2; uniform vec3 uCam;
vec3 toLin(vec3 c){ return pow(c, vec3(2.2)); }
vec3 tone(vec3 x){ x = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14); return pow(clamp(x, 0.0, 1.0), vec3(1.0 / 2.2)); }
vec3 shade(vec3 base, vec3 N, vec3 W, float gloss, float ao, float emit){
  vec3 V = normalize(uCam - W);
  float ndl = dot(N, uL1);
  float wrap = max((ndl + 0.3) / 1.3, 0.0);
  float back = max(dot(N, uL2), 0.0);
  vec3 H = normalize(uL1 + V);
  float spec = pow(max(dot(N, H), 0.0), mix(18.0, 90.0, gloss)) * mix(0.12, 0.6, gloss);
  float hemi = 0.5 + 0.5 * N.y;
  vec3 amb = mix(vec3(0.05, 0.055, 0.08), vec3(0.16, 0.18, 0.24), hemi);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 col = base * (amb + wrap * vec3(1.05, 1.0, 0.94) + back * 0.22 * vec3(0.5, 0.62, 0.95)) * ao;
  col += spec * ao * vec3(1.0, 0.98, 0.95);
  col += fres * 0.16 * (base + 0.25);
  col += base * emit;
  return col;
}`;

const BG_VS = `in vec2 aPos; out vec2 vP; void main(){ vP = aPos; gl_Position = vec4(aPos, 0.999, 1.0); }`;
const BG_FS = `in vec2 vP; uniform float uAspect; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 p = vP; p.x *= uAspect;
  float r = length(p * vec2(0.8, 1.0));
  vec3 c = mix(vec3(0.075, 0.095, 0.15), vec3(0.018, 0.022, 0.04), smoothstep(0.0, 1.5, r));
  c += (h(gl_FragCoord.xy) - 0.5) / 255.0;
  o = vec4(c, 1.0);
}`;

const NUC_VS = `in vec3 aPos; in vec3 iPos; in float iKind;
uniform mat4 uViewProj; uniform mat4 uModel; uniform float uR; uniform float uNucR; uniform float uScale;
out vec3 vN; out vec3 vW; out float vKind; out float vAO;
void main(){
  vec3 local = (iPos + aPos * uR) * uScale;
  vec4 w = uModel * vec4(local, 1.0);
  vN = normalize(mat3(uModel) * aPos);
  vW = w.xyz; vKind = iKind;
  float l = length(iPos);
  float facing = l > 1e-4 ? dot(aPos, iPos / l) : 1.0;
  float depth = uNucR > 0.0 ? clamp(l / max(uNucR - uR, 1e-4), 0.0, 1.0) : 1.0;
  vAO = uNucR > 0.0 ? clamp(0.28 + 0.72 * smoothstep(-0.55, 0.85, facing) * mix(0.45, 1.0, depth), 0.18, 1.0) : 1.0;
  gl_Position = uViewProj * w;
}`;
const NUC_FS = `in vec3 vN; in vec3 vW; in float vKind; in float vAO;
uniform vec3 uP; uniform vec3 uNe; uniform float uFade; out vec4 o;
${LIGHT}
void main(){
  vec3 base = toLin(vKind < 0.5 ? uP : uNe);
  vec3 c = shade(base, normalize(vN), vW, vKind < 0.5 ? 0.7 : 0.45, vAO, 0.0);
  o = vec4(tone(c * uFade), 1.0);
}`;

const ORBIT_POS = `
uniform float uTime; uniform float uOmega[7]; uniform float uRad[7]; uniform mat4 uRot[7]; uniform mat4 uModel;
vec3 electronCenter(vec4 orb){
  int s = int(orb.x + 0.5);
  float a = orb.y + uOmega[s] * uTime;
  return (uModel * uRot[s] * vec4(cos(a) * uRad[s], 0.0, sin(a) * uRad[s], 1.0)).xyz;
}`;
const EL_VS = `in vec3 aPos; in vec4 iOrb; in vec3 iCol;
uniform mat4 uViewProj; uniform float uER; uniform float uSel; uniform float uValOn;
out vec3 vN; out vec3 vW; out vec3 vCol; out float vDim; out float vVal;
${ORBIT_POS}
void main(){
  vec3 c = electronCenter(iOrb);
  float val = iOrb.z * uValOn;
  vec3 w = c + aPos * uER * (1.0 + 0.14 * val);
  vN = aPos; vW = w; vCol = iCol; vVal = val;
  vDim = (uSel < 0.0 || abs(uSel - iOrb.x) < 0.5) ? 1.0 : 0.3;
  gl_Position = uViewProj * vec4(w, 1.0);
}`;
const EL_FS = `in vec3 vN; in vec3 vW; in vec3 vCol; in float vDim; in float vVal; out vec4 o;
${LIGHT}
void main(){
  vec3 base = toLin(vCol);
  vec3 c = shade(base, normalize(vN), vW, 0.85, 1.0, 0.32 + 0.18 * vVal);
  o = vec4(tone(c) * vDim + vec3(0.02) * (1.0 - vDim), 1.0);
}`;

const GLOW_VS = `in vec2 aCorner; in vec4 iOrb; in vec3 iCol;
uniform mat4 uViewProj; uniform vec3 uRight; uniform vec3 uUp; uniform float uER; uniform float uSel; uniform float uValOn; uniform vec3 uValCol;
out vec2 vC; out vec3 vCol; out float vA;
${ORBIT_POS}
void main(){
  vec3 c = electronCenter(iOrb);
  float val = iOrb.z * uValOn;
  float size = uER * mix(2.6, 3.6, val);
  vC = aCorner;
  vCol = mix(iCol, uValCol, val);
  float dim = (uSel < 0.0 || abs(uSel - iOrb.x) < 0.5) ? 1.0 : 0.15;
  vA = mix(0.16, 0.36, val) * dim;
  gl_Position = uViewProj * vec4(c + (uRight * aCorner.x + uUp * aCorner.y) * size, 1.0);
}`;
const GLOW_FS = `in vec2 vC; in vec3 vCol; in float vA; out vec4 o;
void main(){ float d = dot(vC, vC); if (d > 1.0) discard; float a = exp(-d * 4.5) * (1.0 - d) * vA; o = vec4(vCol, a); }`;

const RING_VS = `in vec2 aUV; uniform mat4 uViewProj; uniform mat4 uModel; uniform mat4 uRotR; uniform float uR; uniform float uTube;
out float vU; out vec3 vN; out vec3 vW;
void main(){
  float u = aUV.x * 6.28318530718, v = aUV.y * 6.28318530718;
  vec3 d = vec3(cos(u), 0.0, sin(u));
  vec3 n = d * cos(v) + vec3(0.0, 1.0, 0.0) * sin(v);
  vec4 w = uModel * uRotR * vec4(d * uR + n * uTube, 1.0);
  vN = mat3(uModel * uRotR) * n; vW = w.xyz; vU = u;
  gl_Position = uViewProj * w;
}`;
const RING_FS = `in float vU; in vec3 vN; in vec3 vW; uniform vec3 uCam; uniform vec3 uColor; uniform float uAlpha; uniform float uPhase; uniform float uK; uniform float uTrail; out vec4 o;
void main(){
  vec3 V = normalize(uCam - vW);
  float rim = 1.0 - abs(dot(normalize(vN), V));
  float spacing = 6.28318530718 / max(uK, 1.0);
  float d = mod(uPhase - vU, spacing);
  float trail = uK > 0.5 ? exp(-d / (min(spacing, 1.2) * 0.2)) * uTrail : 0.0;
  float a = uAlpha * (0.55 + 0.45 * rim) + trail * 0.55;
  o = vec4(uColor * (0.9 + trail * 0.9), clamp(a, 0.0, 1.0));
}`;

const PT_VS = `in vec3 aPos; in vec3 aCol; in float aShell;
uniform mat4 uViewProj; uniform mat4 uModel; uniform float uScale; uniform float uSize; uniform float uPix; uniform float uSel; uniform float uNear0; uniform float uSpan;
out vec3 vCol; out float vA; out float vFog;
void main(){
  vec4 w = uModel * vec4(aPos * uScale, 1.0);
  gl_Position = uViewProj * w;
  gl_PointSize = clamp(uSize * uPix / gl_Position.w, 1.0, 24.0);
  vCol = aCol;
  vA = (uSel < 0.0 || abs(uSel - aShell) < 0.5) ? 1.0 : 0.1;
  vFog = clamp((gl_Position.w - uNear0) / max(uSpan, 1e-3), 0.0, 1.0);
}`;
const PT_FS = `in vec3 vCol; in float vA; in float vFog; uniform float uAlpha; out vec4 o;
void main(){ vec2 c = gl_PointCoord * 2.0 - 1.0; float d = dot(c, c); if (d > 1.0) discard; float a = (1.0 - d) * (1.0 - d) * uAlpha * vA; o = vec4(vCol, a); }`;

/* orbital: pontos opacos sombreados como pequenas esferas, com escurecimento pela profundidade — o lobo da frente cobre o de trás */
const PT_LIT_FS = `in vec3 vCol; in float vA; in float vFog; out vec4 o;
void main(){
  vec2 c = gl_PointCoord * 2.0 - 1.0; float d = dot(c, c); if (d > 1.0) discard;
  vec3 n = vec3(c.x, -c.y, sqrt(1.0 - d));
  float l = 0.32 + 0.68 * max(dot(n, normalize(vec3(-0.45, 0.6, 0.66))), 0.0);
  float s = pow(max(dot(n, normalize(vec3(-0.2, 0.35, 1.0))), 0.0), 28.0) * 0.3;
  vec3 col = vCol * l * mix(1.0, 0.42, vFog) + s;
  o = vec4(col, 1.0);
}`;

const LINE_VS = `in vec3 aPos; in vec3 aCol; uniform mat4 uViewProj; uniform mat4 uModel; out vec3 vCol; void main(){ vCol = aCol; gl_Position = uViewProj * uModel * vec4(aPos, 1.0); }`;
const LINE_FS = `in vec3 vCol; uniform float uAlpha; out vec4 o; void main(){ o = vec4(vCol, uAlpha); }`;

/* ---------------- geometrias ---------------- */
function sphereData(seg = 24, ring = 16) {
  const pos = [], idx = [];
  for (let y = 0; y <= ring; y++) {
    const th = y / ring * Math.PI;
    for (let x = 0; x <= seg; x++) {
      const ph = x / seg * Math.PI * 2;
      pos.push(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
    }
  }
  for (let y = 0; y < ring; y++) for (let x = 0; x < seg; x++) {
    const a = y * (seg + 1) + x, b = a + seg + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return { pos: new Float32Array(pos), idx };
}
const SPHERE_HI = sphereData(28, 18);
const SPHERE_LO = sphereData(16, 10);

function torusData(seg = 220, tube = 8) {
  const uv = [], idx = [];
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= tube; j++) uv.push(i / seg, j / tube);
  for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) {
    const a = i * (tube + 1) + j, b = a + tube + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return { uv: new Float32Array(uv), idx };
}

const rotY = (a) => m4.compose([0, 0, 0], a, 0, 1);
const orbitRot = (i) => m4.multiply(rotY(NODE[i]), m4.compose([0, 0, 0], 0, INCL[i], 1));
const mulPoint = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];

const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ---------------- visualizador ---------------- */
export class AtomView {
  constructor(canvas, { onHover, onPick, onChange } = {}) {
    this.canvas = canvas;
    this.onHover = onHover || (() => {});
    this.onPick = onPick || (() => {});
    this.onChange = onChange || (() => {});
    this.el = null;
    this.mode = 'camadas';
    this.orbital = null; // { n, l, key }
    this.playing = !reducedMotion();
    this.speed = reducedMotion() ? 0.5 : 1;
    this.valenceOn = true;
    this.subColors = false;
    this.selShell = null;
    this.autoRotate = !reducedMotion();
    this.time = 0;
    this.spin = 0;
    this.nucSpin = 0;
    this.yaw = 0.55; this.pitch = 0.36; this.dist = 8; this.vyaw = 0; this.vpitch = 0;
    this.frame = null; // enquadramento imposto (comparação)
    this.active = false;
    this.dirty = true;
    this.geo = {};
    this.small = Math.min(innerWidth, innerHeight) < 600;
    this.camera = new Camera();
    this.camera.fov = 30 * Math.PI / 180;
    this.camera.near = 0.02; this.camera.far = 400;
    this.ok = this.initGL();
    this.bindInput();
    this.ro = new ResizeObserver(() => { this.resize(); this.dirty = true; });
    this.ro.observe(canvas);
    this.loop = this.loop.bind(this);
    this.lastT = 0;
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.kick(); });
  }

  initGL() {
    try {
      // antialiasing: o contexto é criado aqui e reaproveitado pelo motor
      this.canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
      this.engine = new Engine(this.canvas, { onLost: () => { this.lost = true; }, onRestored: () => { this.lost = false; this.initGL(); this.rebuild(); } });
    } catch (e) {
      this.error = e;
      return false;
    }
    const E = this.engine;
    this.prog = {
      bg: E.program(BG_VS, BG_FS),
      nuc: E.program(NUC_VS, NUC_FS),
      el: E.program(EL_VS, EL_FS),
      glow: E.program(GLOW_VS, GLOW_FS),
      ring: E.program(RING_VS, RING_FS),
      pts: E.program(PT_VS, PT_FS),
      ptsLit: E.program(PT_VS, PT_LIT_FS),
      line: E.program(LINE_VS, LINE_FS)
    };
    const t = torusData();
    this.ringGeo = E.geometry({ attributes: { aUV: { data: t.uv, size: 2 } }, index: t.idx });
    this.geo = {};
    return true;
  }

  release(key) { if (this.geo[key]) { this.engine.release(this.geo[key]); this.geo[key] = null; } }

  /* ---------- conteúdo ---------- */
  setElement(el) {
    if (this.el && this.el.z === el.z) return;
    this.el = el;
    this.info = analyze(el);
    this.selShell = null;
    this.orbital = this.mode === 'orbital' ? this.defaultOrbital() : null;
    this.rebuild();
    this.fit(true);
    this.onChange({ type: 'element' });
  }
  setMode(mode, orbital) {
    if (mode === this.mode && !orbital) return;
    this.mode = mode;
    if (mode === 'orbital' && this.info) this.orbital = orbital || this.orbital || this.defaultOrbital();
    if (mode === 'orbital') this.pitch = Math.max(this.pitch, 0.62); // vista um pouco mais alta separa os lobos do plano xy
    this.rebuild();
    this.fit(false);
  }
  setOrbital(orbital) { this.orbital = orbital; if (this.mode === 'orbital') { this.rebuild(); this.fit(false); } }
  defaultOrbital() {
    // último subnível de valência na ordem de energia (3d no ferro, 2p no carbono)
    const subs = this.info.subshells;
    const last = [...subs].reverse().find((s) => this.info.valence.keys.has(subLabel(s))) || subs.at(-1);
    const key = { 0: 's', 1: 'pz', 2: 'dz2', 3: 'fz3' }[last.l];
    return { n: last.n, l: last.l, key };
  }
  setPlaying(p) { this.playing = p; this.kick(); }
  setSpeed(s) { this.speed = s; }
  setValence(on) { this.valenceOn = on; this.buildElectrons(); this.dirty = true; this.kick(); }
  setSubshellColors(on) { this.subColors = on; this.buildElectrons(); this.dirty = true; this.kick(); }
  selectShell(n) { this.selShell = n; this.dirty = true; this.kick(); }
  setAutoRotate(on) { this.autoRotate = on; this.kick(); }
  useFrame(frame) { this.frame = frame; this.fit(true); }
  setActive(on) { this.active = on; if (on) { this.resize(); this.kick(); } }

  rebuild() {
    if (!this.ok || !this.el) return;
    this.buildNucleus();
    this.buildElectrons();
    this.buildCloud();
    this.dirty = true;
    this.kick();
  }

  buildNucleus() {
    const E = this.engine;
    this.release('nuc');
    const { protons, neutrons } = this.info;
    this.nucleonR = 0.085;
    const pack = packNucleus(protons, neutrons, this.nucleonR);
    this.nucR = pack.radius;
    this.geo.nuc = E.geometry({
      attributes: {
        aPos: { data: SPHERE_HI.pos, size: 3 },
        iPos: { data: pack.pos, size: 3, divisor: 1 },
        iKind: { data: new Float32Array(pack.kinds), size: 1, divisor: 1 }
      },
      index: SPHERE_HI.idx, instanceCount: pack.count
    });
    this.nucCount = pack.count;
    // raios das órbitas a partir do tamanho do núcleo
    const shells = this.info.shells.length;
    const r1 = Math.max(1.05, this.nucR + 0.6);
    this.shellR = Array.from({ length: 7 }, (_, i) => r1 + i * 0.62);
    this.outerR = this.shellR[shells - 1];
    this.elR = 0.022 * this.outerR + 0.014;
    this.tube = 0.0045 * this.outerR + 0.004;
    this.omega = this.shellR.map((r) => 1.05 / r);
    this.rot = INCL.map((_, i) => orbitRot(i));
  }

  buildElectrons() {
    if (!this.info) return;
    const E = this.engine;
    this.release('el'); this.release('glow');
    const { subshells, valence } = this.info;
    const orb = [], col = [];
    const nmax = this.info.shells.length;
    this.shellPhase = [];
    for (let n = 1; n <= nmax; n++) {
      const own = subshells.filter((s) => s.n === n).sort((a, b) => a.l - b.l);
      const k = own.reduce((a, s) => a + s.e, 0);
      this.shellPhase[n - 1] = { k, offset: OFFSET[n - 1] };
      let j = 0;
      for (const s of own) {
        const isVal = valence.keys.has(subLabel(s));
        for (let e = 0; e < s.e; e++, j++) {
          orb.push(n - 1, OFFSET[n - 1] + j / k * Math.PI * 2, isVal ? 1 : 0, s.l);
          col.push(...(this.subColors ? C.sub[s.l] : isVal && this.valenceOn ? C.valence : C.electron));
        }
      }
    }
    this.elCount = orb.length / 4;
    const iOrb = new Float32Array(orb), iCol = new Float32Array(col);
    this.geo.el = E.geometry({
      attributes: { aPos: { data: SPHERE_LO.pos, size: 3 }, iOrb: { data: iOrb, size: 4, divisor: 1 }, iCol: { data: iCol, size: 3, divisor: 1 } },
      index: SPHERE_LO.idx, instanceCount: this.elCount
    });
    this.geo.glow = E.geometry({
      attributes: { aCorner: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 }, iOrb: { data: iOrb, size: 4, divisor: 1 }, iCol: { data: iCol, size: 3, divisor: 1 } },
      mode: E.gl.TRIANGLE_STRIP, count: 4, instanceCount: this.elCount
    });
  }

  zeffOf(s) { return slaterZeff(this.el.z, this.info.subshells, s.n, s.l); }

  buildCloud() {
    const E = this.engine;
    this.release('pts'); this.release('axes');
    this.cloudInfo = null;
    if (this.mode === 'camadas') return;
    const seed = this.el.z * 9973 + (this.orbital ? this.orbital.n * 31 + this.orbital.l * 7 + this.orbital.key.length : 0);
    let s = seed >>> 0;
    const rng = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let pos, cols, shell, count, reach;
    if (this.mode === 'nuvem') {
      const subs = this.info.subshells;
      const d = sampleDensity({ subshells: subs, zeffOf: (x) => this.zeffOf(x), count: this.small ? 16000 : 30000, rng });
      count = d.count; pos = d.pos;
      cols = new Float32Array(count * 3); shell = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const n = d.meta[i * 2], l = d.meta[i * 2 + 1];
        const c = C.sub[l];
        cols.set(c, i * 3); shell[i] = n - 1;
      }
      reach = Math.max(...subs.map((x) => radiusContaining(x.n, x.l, this.zeffOf(x), 0.9)));
      // distância ao núcleo em escala de raiz quadrada: sem isso, as camadas internas virariam um ponto no centro
      for (let i = 0; i < count; i++) {
        const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], r = Math.hypot(x, y, z) || 1;
        const k = Math.sqrt(r / reach) * reach / r;
        pos[i * 3] = x * k; pos[i * 3 + 1] = y * k; pos[i * 3 + 2] = z * k;
      }
      this.cloudInfo = { kind: 'nuvem', reach };
    } else {
      const o = this.orbital;
      const zeff = this.zeffOf(o);
      const r = sampleOrbital({ n: o.n, l: o.l, key: o.key, zeff, count: this.small ? 11000 : 20000, rng, trim: 0.15 });
      count = r.sign.length; pos = r.pos;
      cols = new Float32Array(count * 3); shell = new Float32Array(count).fill(o.n - 1);
      for (let i = 0; i < count; i++) cols.set(r.sign[i] > 0 ? C.plus : C.minus, i * 3);
      reach = radiusContaining(o.n, o.l, zeff, 0.95);
      this.cloudInfo = { kind: 'orbital', reach, zeff };
    }
    // eixo z químico → vertical da cena: (x, y, z) → (x, z, −y)
    for (let i = 0; i < count; i++) {
      const y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      pos[i * 3 + 1] = z; pos[i * 3 + 2] = -y;
    }
    this.ptCount = count;
    this.geo.pts = E.geometry({ attributes: { aPos: { data: pos, size: 3 }, aCol: { data: cols, size: 3 }, aShell: { data: shell, size: 1 } }, mode: E.gl.POINTS });
    // eixos x, y, z (y químico = profundidade)
    const L = 1.0, ax = [], ac = [];
    const push = (a, b, c) => { ax.push(...a, ...b); ac.push(...c, ...c); };
    push([-L, 0, 0], [L, 0, 0], [0.9, 0.45, 0.45]);
    push([0, -L, 0], [0, L, 0], [0.45, 0.6, 0.95]);
    push([0, 0, L], [0, 0, -L], [0.45, 0.85, 0.55]);
    this.geo.axes = E.geometry({ attributes: { aPos: { data: new Float32Array(ax), size: 3 }, aCol: { data: new Float32Array(ac), size: 3 } }, mode: E.gl.LINES });
  }

  /* ---------- câmera ---------- */
  naturalFrame() {
    if (this.mode === 'camadas') return { radius: this.outerR + this.elR * 2, cloudScale: 1 };
    const target = 3.4;
    return { radius: target * (this.mode === 'orbital' ? 1.22 : 1.12), cloudScale: target / Math.max(this.cloudInfo.reach, 1e-6) };
  }
  currentFrame() {
    const nat = this.naturalFrame();
    if (!this.frame) return nat;
    return { radius: this.mode === 'camadas' ? Math.max(nat.radius, this.frame.radius || 0) : nat.radius, cloudScale: this.frame.cloudScale || nat.cloudScale };
  }
  fit(resetAngles) {
    if (!this.el) return;
    const { radius } = this.currentFrame();
    const aspect = this.canvas.clientWidth / Math.max(this.canvas.clientHeight, 1) || 1;
    const vf = this.camera.fov;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    if (this.mode === 'camadas') {
      // as órbitas são quase horizontais: o enquadramento é limitado pela largura e, na vertical, pela inclinação da vista
      const dh = radius / Math.tan(hf / 2), dv = radius * 0.72 / Math.tan(vf / 2);
      this.fitDist = Math.max(dh, dv) * 1.06 + radius * 0.12;
    } else this.fitDist = radius / Math.sin(Math.min(vf, hf) / 2) * 1.02;
    this.dist = this.fitDist;
    if (resetAngles) { this.yaw = 0.55; this.pitch = 0.36; }
    this.vyaw = this.vpitch = 0;
    this.dirty = true;
    this.kick();
  }
  resetView() { this.spin = 0; this.fit(true); }
  zoomBy(f) {
    const minD = Math.max((this.mode === 'camadas' ? this.nucR : 0.3) * 2.4, 0.35);
    this.dist = Math.min(Math.max(this.dist * f, minD), (this.fitDist || 8) * 2.5);
    this.dirty = true; this.kick();
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, this.small ? 1.75 : 2);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; if (this.el) this.fitKeep(); }
    this.dpr = dpr;
  }
  fitKeep() { const ratio = this.dist / (this.fitDist || this.dist); this.fit(false); this.dist = this.fitDist * ratio; }

  updateCamera() {
    const cp = Math.cos(this.pitch);
    const eye = [Math.sin(this.yaw) * cp * this.dist, Math.sin(this.pitch) * this.dist, Math.cos(this.yaw) * cp * this.dist];
    const cam = this.camera;
    cam.position = eye; cam.target = [0, 0, 0]; cam.up = [0, 1, 0];
    cam.aspect = this.canvas.width / Math.max(this.canvas.height, 1);
    cam.update();
    const fwd = v3.norm(v3.sub(cam.target, eye));
    this.right = v3.norm(v3.cross(fwd, [0, 1, 0]));
    this.up = v3.cross(this.right, fwd);
    // luz principal: de cima, à esquerda e da frente do observador; contraluz atrás
    this.L1 = v3.norm(v3.add(v3.add(v3.scale(this.right, -0.55), v3.scale(this.up, 0.8)), v3.scale(fwd, -0.65)));
    this.L2 = v3.norm(v3.add(v3.add(v3.scale(this.right, 0.6), v3.scale(this.up, -0.15)), v3.scale(fwd, 0.8)));
  }

  /* ---------- quadro ---------- */
  kick() { if (!this.raf && this.active && this.ok) { this.lastT = performance.now(); this.raf = requestAnimationFrame(this.loop); } }
  loop(t) {
    this.raf = 0;
    if (!this.active || document.hidden) return;
    const dt = Math.min((t - this.lastT) / 1000, 0.05);
    this.lastT = t;
    let moving = false;
    if (this.playing) { this.time += dt * this.speed; this.nucSpin += dt * 0.12 * this.speed; moving = true; }
    if (this.autoRotate && !this.dragging) { this.spin += dt * 0.07; moving = true; }
    if (!this.dragging && (Math.abs(this.vyaw) > 1e-4 || Math.abs(this.vpitch) > 1e-4)) {
      this.yaw += this.vyaw; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + this.vpitch));
      this.vyaw *= 0.9; this.vpitch *= 0.9; moving = true;
    }
    if (moving || this.dirty) { this.draw(); this.dirty = false; }
    if (moving || this.dragging) this.raf = requestAnimationFrame(this.loop);
  }

  draw() {
    if (!this.ok || !this.el || this.lost) return;
    const E = this.engine, gl = E.gl;
    E.bind(null);
    gl.clearColor(0.02, 0.025, 0.04, 1);
    gl.depthMask(true); // sem isso o clear não limpa a profundidade deixada pelo último desenho transparente
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.updateCamera();
    const cam = this.camera;
    const model = rotY(this.spin);
    this.model = model;
    const common = { uViewProj: cam.viewProj, uCam: cam.position, uL1: this.L1, uL2: this.L2 };
    E.draw(E.quad, this.prog.bg, { uAspect: this.canvas.width / this.canvas.height }, { depthTest: false, depthWrite: false, cull: 'none' });

    const shells = this.mode === 'camadas';
    const sel = this.selShell == null ? -1 : this.selShell - 1;
    // núcleo (nos modos de nuvem ele aparece pequeno e fora de escala, só como referência)
    const nucModel = m4.multiply(model, m4.compose([0, 0, 0], this.nucSpin, 0.35, 1));
    const nucScale = shells ? 1 : Math.min(1, 0.22 / Math.max(this.nucR, 0.05));
    E.draw(this.geo.nuc, this.prog.nuc, { ...common, uModel: nucModel, uR: this.nucleonR, uNucR: this.nucCount > 1 ? this.nucR : 0, uScale: nucScale, uP: C.proton, uNe: C.neutron, uFade: shells && sel >= 0 ? 0.55 : 1 });

    if (shells) {
      const rotArr = new Float32Array(16 * 7);
      this.rot.forEach((r, i) => rotArr.set(r, i * 16));
      const orbitU = { uTime: this.time, uOmega: new Float32Array(this.omega), uRad: new Float32Array(this.shellR), uRot: rotArr, uModel: model };
      E.draw(this.geo.el, this.prog.el, { ...common, ...orbitU, uER: this.elR, uSel: sel, uValOn: this.valenceOn ? 1 : 0 });
      // órbitas (transparentes, depois dos opacos)
      const nmax = this.info.shells.length;
      for (let i = 0; i < nmax; i++) {
        const selected = sel === i, dim = sel >= 0 && !selected;
        const { k, offset } = this.shellPhase[i];
        E.draw(this.ringGeo, this.prog.ring, {
          ...common, uModel: model, uRotR: this.rot[i], uR: this.shellR[i], uTube: this.tube * (selected ? 1.9 : 1),
          uColor: selected ? [1.0, 0.86, 0.55] : [0.55, 0.68, 0.9], uAlpha: selected ? 0.75 : dim ? 0.06 : 0.2,
          uPhase: offset + this.omega[i] * this.time, uK: k, uTrail: dim ? 0.05 : 0.35
        }, { blend: 'alpha', depthWrite: false, cull: 'none' });
      }
      E.draw(this.geo.glow, this.prog.glow, { ...common, ...orbitU, uRight: this.right, uUp: this.up, uER: this.elR, uSel: sel, uValOn: this.valenceOn ? 1 : 0, uValCol: C.valence }, { blend: 'add', depthWrite: false, cull: 'none' });
    } else if (this.geo.pts) {
      const { cloudScale } = this.currentFrame();
      const pix = this.canvas.height / (2 * Math.tan(cam.fov / 2));
      const R = this.currentFrame().radius;
      const ptU = { uViewProj: cam.viewProj, uModel: model, uScale: cloudScale, uPix: pix, uSel: sel, uNear0: this.dist - R * 0.8, uSpan: R * 1.6 };
      if (this.mode === 'orbital') E.draw(this.geo.pts, this.prog.ptsLit, { ...ptU, uSize: 0.05 }, { cull: 'none' });
      else E.draw(this.geo.pts, this.prog.pts, { ...ptU, uSize: 0.028, uAlpha: 0.22 }, { blend: 'add', depthWrite: false, cull: 'none' });
      if (this.mode === 'orbital') {
        const axModel = m4.multiply(model, m4.compose([0, 0, 0], 0, 0, R * 0.78));
        E.draw(this.geo.axes, this.prog.line, { uViewProj: cam.viewProj, uModel: axModel, uAlpha: 0.45 }, { blend: 'alpha', depthWrite: false, cull: 'none' });
        this.axisModel = axModel;
      }
    }
    this.onChange({ type: 'frame' });
  }

  /* ---------- seleção na tela ---------- */
  toScreen(p) {
    const c = this.camera.project(p);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + (c.x * 0.5 + 0.5) * r.width, y: r.top + (0.5 - c.y * 0.5) * r.height, behind: c.behind, z: c.z };
  }
  shellPoints(i, samples = 72) {
    const m = m4.multiply(this.model || rotY(this.spin), this.rot[i]);
    const out = [];
    for (let k = 0; k < samples; k++) {
      const a = k / samples * Math.PI * 2;
      out.push(this.toScreen(mulPoint(m, [Math.cos(a) * this.shellR[i], 0, Math.sin(a) * this.shellR[i]])));
    }
    return out;
  }
  /* ponto da órbita mais à frente (para testes e rótulos) */
  shellScreenPoint(n) {
    const pts = this.shellPoints(n - 1);
    return pts.reduce((best, p) => (p.z < best.z ? p : best));
  }
  axisScreen() {
    if (!this.axisModel) return null;
    const m = this.axisModel;
    return { x: this.toScreen(mulPoint(m, [1.08, 0, 0])), y: this.toScreen(mulPoint(m, [0, 0, -1.08])), z: this.toScreen(mulPoint(m, [0, 1.08, 0])) };
  }
  pick(clientX, clientY, touch) {
    if (!this.el || !this.camera.viewProj) return null;
    const tol = touch ? 18 : 10;
    const c = this.toScreen([0, 0, 0]);
    const rect = this.canvas.getBoundingClientRect();
    const pix = rect.height / (2 * Math.tan(this.camera.fov / 2));
    const nucScale = this.mode === 'camadas' ? 1 : Math.min(1, 0.22 / Math.max(this.nucR, 0.05));
    const nucPx = Math.max(this.nucR * nucScale * pix / this.dist, 6);
    if (Math.hypot(clientX - c.x, clientY - c.y) <= nucPx + 2) return { type: 'nucleus' };
    if (this.mode !== 'camadas') return null;
    let best = null;
    for (let i = 0; i < this.info.shells.length; i++) {
      const pts = this.shellPoints(i);
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k], b = pts[(k + 1) % pts.length];
        const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((clientX - a.x) * dx + (clientY - a.y) * dy) / L));
        const d = Math.hypot(clientX - (a.x + dx * t), clientY - (a.y + dy * t));
        if (d < tol && (!best || d < best.d)) best = { type: 'shell', n: i + 1, d };
      }
    }
    return best;
  }

  bindInput() {
    const cv = this.canvas;
    const pointers = new Map();
    let start = null, pinch = null;
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) { start = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; this.dragging = true; this.vyaw = this.vpitch = 0; }
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: this.dist }; }
      this.kick();
    });
    cv.addEventListener('pointermove', (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) { // passando o mouse
        if (e.pointerType === 'mouse') { const h = this.pick(e.clientX, e.clientY, false); cv.classList.toggle('is-pickable', !!h); this.onHover(h ? { ...h, x: e.clientX, y: e.clientY } : null); }
        return;
      }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this.dist = pinch.dist * pinch.d / Math.max(d, 1);
        this.zoomBy(1);
        if (start) start.moved += 99;
        return;
      }
      if (start) start.moved += Math.abs(dx) + Math.abs(dy);
      const k = 0.0085;
      this.yaw -= dx * k; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + dy * k));
      this.vyaw = -dx * k * 0.5; this.vpitch = dy * k * 0.5;
      this.autoRotate = false;
      this.onHover(null);
      this.dirty = true; this.kick();
    });
    const end = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 0) {
        this.dragging = false;
        if (start && start.moved < 6 && performance.now() - start.t < 500 && e.type === 'pointerup') {
          const hit = this.pick(e.clientX, e.clientY, e.pointerType !== 'mouse');
          this.onPick(hit);
        }
        start = null;
        this.kick();
      }
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', (e) => { if (!pointers.size) this.onHover(null); if (e.pointerType === 'mouse') cv.classList.remove('is-pickable'); });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    cv.addEventListener('dblclick', () => this.resetView());
    cv.addEventListener('keydown', (e) => {
      const step = 0.12;
      const keys = { ArrowLeft: () => { this.yaw += step; }, ArrowRight: () => { this.yaw -= step; }, ArrowUp: () => { this.pitch = Math.min(1.45, this.pitch + step); }, ArrowDown: () => { this.pitch = Math.max(-1.45, this.pitch - step); }, '+': () => this.zoomBy(0.88), '=': () => this.zoomBy(0.88), '-': () => this.zoomBy(1.14), '0': () => this.resetView() };
      if (keys[e.key]) { e.preventDefault(); keys[e.key](); this.autoRotate = false; this.dirty = true; this.kick(); }
    });
  }

  /* ---------- testes ---------- */
  stats() {
    return { z: this.el?.z, mode: this.mode, electrons: this.elCount, nucleons: this.nucCount, shells: this.info?.shells.length, points: this.mode === 'camadas' ? 0 : this.ptCount, playing: this.playing, speed: this.speed, time: this.time, selShell: this.selShell, dist: this.dist, fitDist: this.fitDist, yaw: this.yaw, pitch: this.pitch };
  }
  /* desenha e mede: fração de pixels que não são fundo e brilho médio */
  probe() {
    this.draw();
    const gl = this.engine.gl, w = this.canvas.width, h = this.canvas.height;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let lit = 0, sum = 0, n = 0;
    for (let i = 0; i < px.length; i += 16) { const v = px[i] + px[i + 1] + px[i + 2]; sum += v; n++; if (v > 120) lit++; }
    return { lit: lit / n, mean: sum / n / 3 };
  }

  dispose() {
    this.active = false;
    this.ro.disconnect();
    if (this.raf) cancelAnimationFrame(this.raf);
    this.engine?.dispose();
  }
}
