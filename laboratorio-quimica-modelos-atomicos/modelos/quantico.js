/* Modelo quântico atual: orbitais do hidrogênio desenhados como volume.
   Cada pixel percorre a região do orbital (raymarching) e soma |ψ|² calculado na placa de vídeo com a função
   exata do hidrogênio (Laguerre × harmônicos reais). Dois modos: nuvem de densidade (emissão/absorção) e
   superfície que contém 90% da probabilidade. Os nós aparecem onde ψ troca de sinal. Nada de trajetórias. */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { SphereSet, Ribbon, hex, COLORS, apply } from '../gl.js?v=modelos-20261203-1';
import { contourThreshold, radialNodes, radialDistribution, ANGULAR_NODES, A0_PM } from '../fisica.js?v=modelos-20261203-1';
import { ORBITALS, radiusContaining } from '../../laboratorio-quimica-tabela-periodica/orbitais.js?v=tabela-20261202-2';

const INDEX = { s: 0, px: 1, py: 2, pz: 3, dxy: 4, dyz: 5, dxz: 6, dx2y2: 7, dz2: 8, fz3: 9, fxz2: 10, fyz2: 11, fxyz: 12, fzx2y2: 13, fx3: 14, fy3: 15 };

const VOL_VS = `in vec2 aPos; out vec2 vP; void main(){ vP = aPos; gl_Position = vec4(aPos, 0.0, 1.0); }`;
const VOL_FS = `in vec2 vP; out vec4 o;
uniform mat4 uInvVP; uniform vec3 uCamPos; uniform mat4 uInvModel; uniform float uScale; uniform float uBound;
uniform int uN; uniform int uL; uniform int uOrb; uniform int uSum; uniform float uInvMax; uniform float uThr;
uniform int uMode; uniform float uDensity; uniform int uPhase; uniform int uNodes; uniform int uSteps; uniform float uNucR;
uniform vec3 uLightObj; uniform float uSurfA;
float lag(int k, float a, float x){
  if (k <= 0) return 1.0;
  float l0 = 1.0, l1 = 1.0 + a - x;
  for (int i = 1; i < 4; i++) { if (i >= k) break; float fi = float(i); float l2 = ((2.0 * fi + 1.0 + a - x) * l1 - (fi + a) * l0) / (fi + 1.0); l0 = l1; l1 = l2; }
  return l1;
}
float radialR(float r){ float rho = 2.0 * r / float(uN); float pl = uL == 0 ? 1.0 : pow(rho, float(uL)); return exp(-0.5 * rho) * pl * lag(uN - uL - 1, float(2 * uL + 1), rho); }
float Yr(int i, vec3 d){
  float x = d.x, y = d.y, z = d.z;
  if (i == 0) return 1.0;
  if (i == 1) return 1.7320508 * x; if (i == 2) return 1.7320508 * y; if (i == 3) return 1.7320508 * z;
  if (i == 4) return 3.8729833 * x * y; if (i == 5) return 3.8729833 * y * z; if (i == 6) return 3.8729833 * x * z;
  if (i == 7) return 1.9364917 * (x * x - y * y); if (i == 8) return 1.1180340 * (3.0 * z * z - 1.0);
  if (i == 9) return 1.3228757 * z * (5.0 * z * z - 3.0); if (i == 10) return 1.6201852 * x * (5.0 * z * z - 1.0); if (i == 11) return 1.6201852 * y * (5.0 * z * z - 1.0);
  if (i == 12) return 10.246951 * x * y * z; if (i == 13) return 5.1234754 * z * (x * x - y * y);
  if (i == 14) return 2.0916501 * x * (x * x - 3.0 * y * y); return 2.0916501 * y * (3.0 * x * x - y * y);
}
/* q: coordenadas da cena (y para cima) em a₀ → química: x = qx, y = −qz, z = qy */
void evalPsi(vec3 q, out float dens, out float sgn){
  vec3 p = vec3(q.x, -q.z, q.y);
  float r = length(p); vec3 d = p / max(r, 1e-6); float R = radialR(r);
  if (uSum == 1) {
    int s0 = uL == 0 ? 0 : (uL == 1 ? 1 : (uL == 2 ? 4 : 9)); int cnt = 2 * uL + 1; float acc = 0.0;
    for (int k = 0; k < 7; k++) { if (k >= cnt) break; float y = Yr(s0 + k, d); acc += y * y; }
    dens = R * R * acc * uInvMax; sgn = 1.0;
  } else { float v = R * Yr(uOrb, d); dens = v * v * uInvMax; sgn = v >= 0.0 ? 1.0 : -1.0; }
}
float densAt(vec3 q){ float d, s; evalPsi(q, d, s); return d; }
vec3 ramp(float d){
  vec3 a = vec3(0.12, 0.22, 0.62), b = vec3(0.3, 0.72, 1.0), c = vec3(0.92, 0.97, 1.0);
  return d < 0.35 ? mix(a, b, d / 0.35) : mix(b, c, clamp((d - 0.35) / 0.65, 0.0, 1.0));
}
const vec3 BLUE = vec3(0.37, 0.66, 1.0), ORANGE = vec3(1.0, 0.62, 0.29);
void main(){
  vec4 a = uInvVP * vec4(vP, -1.0, 1.0); a /= a.w; vec4 b = uInvVP * vec4(vP, 1.0, 1.0); b /= b.w;
  vec3 rd = normalize(b.xyz - a.xyz);
  vec3 o3 = (uInvModel * vec4(uCamPos, 1.0)).xyz / uScale; vec3 d3 = normalize(mat3(uInvModel) * rd);
  float B = uBound, bb = dot(o3, d3), cc = dot(o3, o3) - B * B, h = bb * bb - cc;
  if (h <= 0.0) { o = vec4(0.0); return; }
  float sq = sqrt(h), t0 = max(-bb - sq, 0.0), t1 = -bb + sq;
  if (t1 <= 0.0) { o = vec4(0.0); return; }
  if (uNucR > 0.0) { float hn = bb * bb - (dot(o3, o3) - uNucR * uNucR); if (hn > 0.0) { float tn = -bb - sqrt(hn); if (tn > t0) t1 = min(t1, tn); } }
  float dt = (t1 - t0) / float(uSteps);
  float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  vec3 acc = vec3(0.0); float al = 0.0; float prevS = 0.0, prevF = 0.0; vec3 prevQ = o3;
  for (int i = 0; i < 220; i++) {
    if (i >= uSteps || al > 0.985) break;
    float t = t0 + (float(i) + jit) * dt;
    vec3 q = o3 + d3 * t;
    float dens, sgn; evalPsi(q, dens, sgn);
    bool phase = uPhase == 1 && uSum == 0;
    if (uMode == 0) {
      vec3 col = phase ? (sgn > 0.0 ? BLUE : ORANGE) * (0.55 + 0.9 * sqrt(dens)) : ramp(dens);
      float a1 = 1.0 - exp(-uDensity * pow(dens, 0.75) * dt / B * 10.0);
      acc += (1.0 - al) * a1 * col; al += (1.0 - al) * a1;
    } else {
      float f = dens - uThr;
      if (i > 0 && (f > 0.0) != (prevF > 0.0)) {
        float w = prevF / (prevF - f);
        vec3 qc = mix(prevQ, q, w);
        float e = B * 0.004;
        vec3 g = vec3(densAt(qc + vec3(e, 0, 0)) - densAt(qc - vec3(e, 0, 0)), densAt(qc + vec3(0, e, 0)) - densAt(qc - vec3(0, e, 0)), densAt(qc + vec3(0, 0, e)) - densAt(qc - vec3(0, 0, e)));
        vec3 n = -normalize(g + 1e-9); if (dot(n, d3) > 0.0) n = -n;
        float diff = 0.3 + 0.7 * max(dot(n, uLightObj), 0.0);
        float sp = pow(max(dot(n, normalize(uLightObj - d3)), 0.0), 40.0) * 0.4;
        float d2, s2; evalPsi(qc, d2, s2);
        vec3 c2 = phase ? (s2 > 0.0 ? BLUE : ORANGE) : vec3(0.55, 0.78, 1.0);
        acc += (1.0 - al) * uSurfA * (c2 * diff + sp); al += (1.0 - al) * uSurfA;
      }
      prevF = f;
    }
    if (uNodes == 1 && uSum == 0) {
      if (i > 0 && sgn != prevS) { float rr = length(q) / B; float an = 0.3 * (1.0 - smoothstep(0.5, 1.0, rr)); acc += (1.0 - al) * an * vec3(0.88, 0.94, 1.0); al += (1.0 - al) * an; }
      prevS = sgn;
    }
    prevQ = q;
  }
  o = vec4(acc, al);
}`;

const progCache = new WeakMap();
const tableCache = new Map();

export function create(cena, state = {}) {
  const E = cena.E;
  let prog = progCache.get(E);
  if (!prog) { prog = E.program(VOL_VS, VOL_FS); progCache.set(E, prog); }
  const nucBall = new SphereSet(E, 2, 'mid');
  const rib = new Ribbon(E, 64);
  const s = { n: state.n || 2, l: state.l ?? 1, key: state.key || 'pz', sum: false, mode: 'nuvem', density: 1, phase: true, nodes: false, show: { nucleo: true, eixos: true }, surfA: 0.85 };
  let target = null, info = null;
  const TARGET_R = 3.2;

  function compute() {
    const id = `${s.n}${s.l}${s.sum ? 'sum' : s.key}`;
    if (!tableCache.has(id)) {
      const bound = radiusContaining(s.n, s.l, 1, 0.995);
      const c = contourThreshold(s.n, s.l, s.key, { frac: 0.9, bound, N: 40, sum: s.sum });
      tableCache.set(id, { bound, max: c.max, thr: c.threshold });
    }
    info = { ...tableCache.get(id) };
    info.scale = TARGET_R / info.bound;
    const evts = [];
    if (s.n === 1 && s.l === 0) evts.push('ver-1s');
    if (s.l === 1) evts.push('ver-p');
    if (s.l === 2) evts.push('ver-d');
    if (s.n === 2 && s.l === 0 && s.nodes) evts.push('ver-2s');
    evts.forEach((k) => cena.onEvent({ type: 'step', key: k }));
    cena.onEvent({ type: 'state' });
  }
  compute();

  function ensureTarget(r) {
    const k = r.small ? 0.42 : 0.6;
    const w = Math.max(64, Math.round(r.width * k)), h = Math.max(64, Math.round(r.height * k));
    if (!target || target.w !== w || target.h !== h) { if (target) E.release(target); target = E.target(w, h, { hdr: false }); }
    return target;
  }
  const label = () => {
    const o = ORBITALS[s.l].find((x) => x.key === s.key) || ORBITALS[s.l][0];
    return s.sum ? `${s.n}${'spdf'[s.l]} (todos os ${2 * s.l + 1} orbitais)` : `${s.n}${o.label}`;
  };

  return {
    animated: false,
    radius: () => TARGET_R * 1.02,
    view: () => ({ yaw: 0.6, pitch: 0.42 }),
    minDist: () => 1.2,
    controls: () => [
      { type: 'segmented', key: 'n', label: 'Nível (n)', value: s.n, options: [[1, '1'], [2, '2'], [3, '3'], [4, '4']] },
      { type: 'segmented', key: 'l', label: 'Subnível (l)', value: s.l, options: [[0, 's'], [1, 'p'], [2, 'd'], [3, 'f']].filter(([l]) => l < s.n) },
      { type: 'segmented', key: 'key', label: 'Orbital', value: s.sum ? 'sum' : s.key, html: true, options: [...ORBITALS[s.l].map((o) => [o.key, `${s.n}${o.html}`]), ...(s.l > 0 ? [['sum', 'todos']] : [])] },
      { type: 'segmented', key: 'mode', label: 'Representação', value: s.mode, options: [['nuvem', 'Nuvem de densidade'], ['superficie', 'Superfície de 90%']] },
      { type: 'range', key: 'density', label: s.mode === 'nuvem' ? 'Densidade da nuvem' : 'Opacidade da superfície', value: s.mode === 'nuvem' ? s.density : s.surfA, min: s.mode === 'nuvem' ? 0.2 : 0.2, max: s.mode === 'nuvem' ? 3 : 1, step: 0.05 },
      { type: 'toggle', key: 'phase', label: 'Cores da fase (sinal de ψ)', value: s.phase, hidden: s.sum },
      { type: 'toggle', key: 'nodes', label: 'Mostrar os nós', value: s.nodes, hidden: s.sum }
    ],
    components: () => [['nucleo', 'Núcleo (fora de escala)', s.show.nucleo], ['eixos', 'Eixos x, y, z', s.show.eixos]],
    set(key, v) {
      if (key === 'n') { s.n = +v; if (s.l >= s.n) { s.l = s.n - 1; s.key = ORBITALS[s.l][s.l === 1 ? 2 : s.l === 2 ? 4 : 0].key; s.sum = false; } compute(); cena.onEvent({ type: 'controls' }); }
      else if (key === 'l') { s.l = +v; s.key = ORBITALS[s.l][s.l === 1 ? 2 : s.l === 2 ? 4 : 0].key; s.sum = false; compute(); cena.onEvent({ type: 'controls' }); }
      else if (key === 'key') { if (v === 'sum') s.sum = true; else { s.sum = false; s.key = v; } compute(); cena.onEvent({ type: 'controls' }); }
      else if (key === 'mode') { s.mode = v; cena.onEvent({ type: 'controls' }); }
      else if (key === 'density') { if (s.mode === 'nuvem') s.density = +v; else s.surfA = +v; }
      else if (key === 'phase') s.phase = v;
      else if (key === 'nodes') { s.nodes = v; compute(); }
      else if (key.startsWith('show:')) s.show[key.slice(5)] = v;
    },
    info: () => ({
      n: s.n, l: s.l, key: s.key, sum: s.sum, label: label(), mode: s.mode,
      radialNodes: radialNodes(s.n, s.l), angularNodes: s.sum ? [] : (ANGULAR_NODES[s.key] || []),
      dist: radialDistribution(s.n, s.l, { rMax: info.bound }), boundPm: info.bound * A0_PM
    }),
    update() { return false; },
    draw(r) {
      const model = r.model;
      const nucR = 0.05; // na tela (fora de escala)
      nucBall.clear();
      if (s.show.nucleo) nucBall.add([0, 0, 0], nucR, hex(COLORS.proton), 0.4, cena.selected === 'nucleo' ? 1 : 0);
      nucBall.draw(r, model, { gloss: 0.6 });
      // volume em resolução reduzida, composto por cima
      const T = ensureTarget(r);
      E.bind(T);
      const gl = E.gl; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const inv = m4.invert(model);
      const L = r.common.uL1, lo = [inv[0] * L[0] + inv[4] * L[1] + inv[8] * L[2], inv[1] * L[0] + inv[5] * L[1] + inv[9] * L[2], inv[2] * L[0] + inv[6] * L[1] + inv[10] * L[2]];
      E.draw(E.quad, prog, {
        uInvVP: r.cam.invViewProj, uCamPos: r.camPos, uInvModel: inv, uScale: info.scale, uBound: info.bound,
        uN: s.n, uL: s.l, uOrb: INDEX[s.key], uSum: s.sum ? 1 : 0, uInvMax: 1 / info.max, uThr: info.thr / info.max,
        uMode: s.mode === 'nuvem' ? 0 : 1, uDensity: s.density, uPhase: s.phase ? 1 : 0, uNodes: s.nodes ? 1 : 0,
        uSteps: r.small ? 90 : 150, uNucR: s.show.nucleo ? nucR / info.scale : 0, uLightObj: lo, uSurfA: s.surfA
      }, { depthTest: false, depthWrite: false, cull: 'none' });
      E.bind(null);
      E.draw(E.quad, r.P.tex, { uTex: T.tex, uFade: r.fade }, { blend: 'premul', depthTest: false, depthWrite: false, cull: 'none' });
      if (s.show.eixos) {
        rib.begin();
        const A = TARGET_R * 1.08;
        const ax = [[[-A, 0, 0], [A, 0, 0], [0.9, 0.45, 0.45]], [[0, 0, A], [0, 0, -A], [0.45, 0.85, 0.55]], [[0, -A, 0], [0, A, 0], [0.45, 0.6, 0.95]]];
        for (const [p, q, c] of ax) rib.line(r, [apply(model, p), apply(model, q)], [[...c, 0.4], [...c, 0.4]], 0.008);
        rib.draw(r, { additive: false });
      }
    },
    labels(r) {
      const out = [];
      if (s.show.eixos) {
        const A = TARGET_R * 1.12;
        out.push({ id: 'x', text: 'x', pos: apply(r.model, [A, 0, 0]), cls: 'is-axis' }, { id: 'y', text: 'y', pos: apply(r.model, [0, 0, -A]), cls: 'is-axis' }, { id: 'z', text: 'z', pos: apply(r.model, [0, A, 0]), cls: 'is-axis' });
      }
      return out;
    },
    pick(ctx) {
      if (s.show.nucleo && raySphere(ctx.ray, [0, 0, 0], Math.max(0.12, ctx.dist * 0.012)) >= 0) return { part: 'nucleo', id: 'nucleo' };
      if (raySphere(ctx.ray, [0, 0, 0], TARGET_R * 0.75) >= 0) return { part: s.mode === 'nuvem' ? 'nuvem' : 'superficie' };
      return null;
    },
    stats: () => ({ n: s.n, l: s.l, key: s.key, sum: s.sum, mode: s.mode, nodes: s.nodes, bound: info.bound, thr: info.thr / info.max }),
    dispose() { nucBall.release(); rib.release(); if (target) E.release(target); }
  };
}
