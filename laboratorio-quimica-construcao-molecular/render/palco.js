/* Diário dos BNs — Construção Molecular 3D: o palco (desenho WebGL2 e câmera).
   Só desenha: recebe a cada quadro o estado da bancada e o que a interface quer mostrar.
   Reaproveita o motor do site (/cosmos/engine.js) e os recursos gráficos do Laboratório de Modelos Atômicos
   (esferas instanciadas, sinais, faixas, meio translúcido e a iluminação). */
import { Engine, Camera, m4, v3 } from '../../cosmos/engine.js';
import { programs, SphereSet, BillboardSet, Ribbon, drawMedium, LIGHT } from '../../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261202-1';

const BG = [0.085, 0.09, 0.1];
const mqReduzido = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'); // consultado muitas vezes por quadro: uma lista só
const reduzido = () => !!mqReduzido?.matches;
const lerp = (a, b, t) => a + (b - a) * t;
const vlerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const perp = (a) => v3.norm(Math.abs(a[1]) < 0.9 ? v3.cross(a, [0, 1, 0]) : v3.cross(a, [1, 0, 0]));

/* ---------- programas próprios ---------- */
const FUNDO_VS = `in vec2 aPos; out vec2 vP; void main(){ vP = aPos; gl_Position = vec4(aPos, 0.999, 1.0); }`;
const FUNDO_FS = `in vec2 vP; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ float t = vP.y * 0.5 + 0.5; vec3 c = mix(vec3(0.062, 0.066, 0.074), vec3(0.15, 0.158, 0.175), t * t);
  c *= 1.0 - 0.18 * dot(vP * vec2(0.6, 0.4), vP * vec2(0.6, 0.4));
  o = vec4(c + (h(gl_FragCoord.xy) - 0.5) / 255.0, 1.0); }`;

const PISO_VS = `in vec2 aPos; uniform mat4 uViewProj; uniform float uS; out vec2 vXZ; void main(){ vXZ = aPos * uS; gl_Position = uViewProj * vec4(vXZ.x, 0.0, vXZ.y, 1.0); }`;
const PISO_FS = `in vec2 vXZ; uniform vec3 uCam; uniform vec3 uBg; uniform float uS; out vec4 o;
float grade(vec2 p, float s){ vec2 q = p / s; vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q); return 1.0 - min(min(g.x, g.y), 1.0); }
void main(){
  float r = length(vXZ);
  vec3 base = vec3(0.118, 0.124, 0.138);
  float g1 = grade(vXZ, 1.0) * 0.045, g5 = grade(vXZ, 5.0) * 0.08;
  vec3 c = base + vec3(0.75, 0.8, 0.9) * (g1 + g5);
  float borda = smoothstep(uS * 0.55, uS * 0.98, r);
  c = mix(c, uBg, borda);
  o = vec4(c, 1.0);
}`;

const SOMBRA_VS = `in vec2 aCorner; in vec4 iS; out vec2 vC; out float vA; uniform mat4 uViewProj;
void main(){ vC = aCorner; vA = iS.w; gl_Position = uViewProj * vec4(iS.x + aCorner.x * iS.z, 0.004, iS.y + aCorner.y * iS.z, 1.0); }`;
const SOMBRA_FS = `in vec2 vC; in float vA; out vec4 o; void main(){ float d = dot(vC, vC); if (d > 1.0) discard; float a = (1.0 - d); a = a * a * vA; o = vec4(0.0, 0.0, 0.0, a); }`;

const CIL_VS = `in vec3 aPos; in float aKind;
in vec3 iA; in vec3 iB; in vec2 iR; in vec3 iCA; in vec3 iCB; in vec2 iFx;
uniform mat4 uViewProj;
out vec3 vN; out vec3 vW; out float vZ; flat out vec3 vCA; flat out vec3 vCB; flat out vec2 vFx;
void main(){
  vec3 d = iB - iA; float L = max(length(d), 1e-5); vec3 t = d / L;
  vec3 h = abs(t.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 u = normalize(cross(t, h)); vec3 w = cross(t, u);
  float r = mix(iR.x, iR.y, aPos.z);
  vec3 W = iA + t * (aPos.z * L) + (u * aPos.x + w * aPos.y) * r;
  vec3 N;
  if (aKind < 0.5) N = normalize(u * aPos.x + w * aPos.y + t * ((iR.x - iR.y) / L));
  else if (aKind < 1.5) N = -t; else N = t;
  vN = N; vW = W; vZ = aPos.z; vCA = iCA; vCB = iCB; vFx = iFx;
  gl_Position = uViewProj * vec4(W, 1.0);
}`;
const CIL_FS = `in vec3 vN; in vec3 vW; in float vZ; flat in vec3 vCA; flat in vec3 vCB; flat in vec2 vFx; uniform float uGloss; out vec4 o;
${LIGHT}
void main(){ vec3 base = toLin(vZ < 0.5 ? vCA : vCB); vec3 c = shade(base, normalize(vN), vW, uGloss, 1.0, vFx.x); c += vec3(1.0, 0.85, 0.45) * vFx.y * 0.45; o = finish(c, 1.0); }`;

function cilindroDados(seg = 18) {
  const pos = [], kind = [], idx = [];
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; for (const z of [0, 1]) { pos.push(Math.cos(a), Math.sin(a), z); kind.push(0); } }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  for (const [z, k] of [[0, 1], [1, 2]]) {
    const c = pos.length / 3; pos.push(0, 0, z); kind.push(k);
    const s = pos.length / 3;
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; pos.push(Math.cos(a), Math.sin(a), z); kind.push(k); }
    for (let i = 0; i < seg; i++) z ? idx.push(c, s + i, s + i + 1) : idx.push(c, s + i + 1, s + i);
  }
  return { pos: new Float32Array(pos), kind: new Float32Array(kind), idx };
}
const IDENTIDADE = m4.identity(), SEM_CORTE = [0, 0, 0, 0], CORTE_COR = [0.8, 0.7, 0.5];
function upload(E, geo, name, data) { const gl = E.gl; gl.bindBuffer(gl.ARRAY_BUFFER, geo.buffers[name].buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); }

class CilindroSet {
  constructor(E, P, max) {
    this.E = E; this.P = P; this.n = 0; this.cap = 0;
    this.d = cilindroDados();
    this.crescer(max);
  }
  crescer(max) {
    if (this.geo) this.E.release(this.geo);
    this.cap = max;
    this.A = new Float32Array(max * 3); this.B = new Float32Array(max * 3); this.R = new Float32Array(max * 2);
    this.CA = new Float32Array(max * 3); this.CB = new Float32Array(max * 3); this.FX = new Float32Array(max * 2);
    this.geo = this.E.geometry({ attributes: { aPos: { data: this.d.pos, size: 3 }, aKind: { data: this.d.kind, size: 1 }, iA: { data: this.A, size: 3, divisor: 1 }, iB: { data: this.B, size: 3, divisor: 1 }, iR: { data: this.R, size: 2, divisor: 1 }, iCA: { data: this.CA, size: 3, divisor: 1 }, iCB: { data: this.CB, size: 3, divisor: 1 }, iFx: { data: this.FX, size: 2, divisor: 1 } }, index: this.d.idx, instanceCount: 0 });
  }
  clear() { this.n = 0; }
  add(a, b, ra, rb, ca, cb = ca, emit = 0, hi = 0) {
    if (this.n >= this.cap) { const old = { A: this.A, B: this.B, R: this.R, CA: this.CA, CB: this.CB, FX: this.FX }; this.crescer(this.cap * 2); for (const k in old) this[k].set(old[k]); }
    const i = this.n++;
    this.A.set(a, i * 3); this.B.set(b, i * 3); this.R[i * 2] = ra; this.R[i * 2 + 1] = rb;
    this.CA.set(ca, i * 3); this.CB.set(cb, i * 3); this.FX[i * 2] = emit; this.FX[i * 2 + 1] = hi;
  }
  draw(r, gloss = 0.55, enviar = true) {
    if (!this.n) return;
    const nomes = { A: 'iA', B: 'iB', R: 'iR', CA: 'iCA', CB: 'iCB', FX: 'iFx' };
    if (enviar) for (const k in nomes) upload(this.E, this.geo, nomes[k], this[k].subarray(0, this.n * (k === 'R' || k === 'FX' ? 2 : 3)));
    r.E.draw(this.geo, this.P, { ...r.common, uGloss: gloss }, { instances: this.n });
  }
}
class SombraSet {
  constructor(E, P, max) { this.E = E; this.P = P; this.cap = max; this.S = new Float32Array(max * 4); this.n = 0; this.geo = E.geometry({ attributes: { aCorner: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 }, iS: { data: this.S, size: 4, divisor: 1 } }, mode: E.gl.TRIANGLE_STRIP, count: 4, instanceCount: 0 }); }
  clear() { this.n = 0; }
  add(x, z, r, a) { if (this.n >= Math.min(this.cap, this.limite || Infinity)) return; this.S.set([x, z, r, a], this.n++ * 4); }
  draw(r, enviar = true) { if (!this.n) return; if (enviar) upload(this.E, this.geo, 'iS', this.S.subarray(0, this.n * 4)); r.E.draw(this.geo, this.P, { uViewProj: r.common.uViewProj }, { blend: 'alpha', depthWrite: false, cull: 'none', instances: this.n }); }
}
/* esferas: aumenta a capacidade quando preciso */
class Esferas {
  constructor(E, detail) { this.E = E; this.detail = detail; this.s = new SphereSet(E, 256, detail); }
  clear() { this.s.clear(); }
  get n() { return this.s.n; }
  crescer() { const o = this.s; const n = new SphereSet(this.E, o.max * 2, this.detail); n.pos.set(o.pos); n.rad.set(o.rad); n.col.set(o.col); n.fx.set(o.fx); n.n = o.n; o.release(); this.s = n; }
  add(p, r, c, emit = 0, hi = 0) {
    if (this.s.n >= this.s.max) this.crescer();
    return this.s.add(p, r, c, emit, hi);
  }
  draw(r, model, opts) { this.s.draw(r, model, opts); }
}
class Sinais {
  constructor(E) { this.E = E; this.b = new BillboardSet(E, 512); this.max = 512; }
  clear() { this.b.clear(); }
  add(p, s, c, shape = 0) {
    if (this.b.n >= this.max) { const o = this.b; this.max *= 2; const n = new BillboardSet(this.E, this.max); n.pos.set(o.pos); n.size.set(o.size); n.col.set(o.col); n.shape.set(o.shape); n.n = o.n; o.release(); this.b = n; }
    this.b.add(p, s, c, shape);
  }
  draw(r, model, o) { this.b.draw(r, model, o); }
}

/* ---------- câmera orbital com amortecimento ---------- */
class Orbita {
  constructor() { this.yaw = 0.62; this.pitch = 0.5; this.dist = 15; this.alvo = [0, 1.4, 0]; this.T = { yaw: this.yaw, pitch: this.pitch, dist: this.dist, alvo: [...this.alvo] }; }
  passo(dt) {
    const k = reduzido() ? 1 : 1 - Math.exp(-dt / 0.09);
    const T = this.T;
    const mov = Math.abs(T.yaw - this.yaw) + Math.abs(T.pitch - this.pitch) + Math.abs(T.dist - this.dist) / this.dist + v3.len(v3.sub(T.alvo, this.alvo)) / this.dist;
    this.yaw = lerp(this.yaw, T.yaw, k); this.pitch = lerp(this.pitch, T.pitch, k); this.dist = lerp(this.dist, T.dist, k); this.alvo = vlerp(this.alvo, T.alvo, k);
    return mov > 1e-4;
  }
}

export class Palco {
  constructor(canvas, rotulos) {
    this.canvas = canvas; this.rotulosBox = rotulos;
    this.cam = new Camera(); this.cam.fov = 38 * Math.PI / 180;
    this.orb = new Orbita();
    this.vis = new Map(); // id → { p, r, rAlvo, nasce }
    this.efeitos = [];
    this.rotEls = new Map();
    this.tempo = 0;
    this.estado = () => null;
    this.ok = this.iniciarGL();
    this.ro = new ResizeObserver(() => { this.ajustar(); this.kick(); });
    this.ro.observe(canvas);
    this.loop = this.loop.bind(this);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.kick(); });
    this.ajustar();
  }
  iniciarGL() {
    try {
      this.canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
      this.E = new Engine(this.canvas, { onLost: () => { this.perdido = true; }, onRestored: () => { this.perdido = false; this.iniciarGL(); this.kick(); } });
      this.P = programs(this.E);
      const E = this.E;
      this.Pp = { fundo: E.program(FUNDO_VS, FUNDO_FS), piso: E.program(PISO_VS, PISO_FS), sombra: E.program(SOMBRA_VS, SOMBRA_FS), cil: E.program(CIL_VS, CIL_FS) };
      this.esf = new Esferas(E, 'hi'); this.esfLeve = new Esferas(E, 'mid'); this.lod = null;
      this.cil = new CilindroSet(E, this.Pp.cil, 512);
      this.sombras = new SombraSet(E, this.Pp.sombra, 4096);
      this.brilho = new Sinais(E); this.sinais = new Sinais(E); this.pontos = new Sinais(E);
      this.fita = new Ribbon(E, 16000);
      this.pisoGeo = E.geometry({ attributes: { aPos: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 } }, mode: E.gl.TRIANGLE_STRIP, count: 4 });
      return true;
    } catch (e) { this.erro = e; return false; }
  }

  ajustar() {
    const dpr = this.q ? this.q.dpr(2) : Math.min(devicePixelRatio || 1, 2); // q: ControleQualidade (Alto/Médio/Baixo)
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.dpr = dpr;
  }

  /* ---------- câmera ---------- */
  atualizarCamera() {
    const o = this.orb, cp = Math.cos(o.pitch), t = o.alvo;
    const eye = [t[0] + Math.sin(o.yaw) * cp * o.dist, t[1] + Math.sin(o.pitch) * o.dist, t[2] + Math.cos(o.yaw) * cp * o.dist];
    const c = this.cam;
    c.position = eye; c.target = [...t]; c.up = [0, 1, 0];
    c.aspect = this.canvas.width / Math.max(1, this.canvas.height);
    c.near = Math.max(0.05, o.dist * 0.02); c.far = o.dist * 4 + 120;
    c.update();
    const fwd = v3.norm(v3.sub(t, eye));
    this.right = v3.norm(v3.cross(fwd, [0, 1, 0])); this.up = v3.cross(this.right, fwd); this.fwd = fwd;
    this.L1 = v3.norm(v3.add(v3.add(v3.scale(this.right, -0.5), v3.scale(this.up, 0.85)), v3.scale(fwd, -0.55)));
    this.L2 = v3.norm(v3.add(v3.add(v3.scale(this.right, 0.6), v3.scale(this.up, -0.1)), v3.scale(fwd, 0.8)));
  }
  girar(dx, dy) { const T = this.orb.T; T.yaw -= dx * 0.008; T.pitch = Math.max(-0.2, Math.min(1.45, T.pitch + dy * 0.008)); this.kick(); }
  deslocar(dx, dy) {
    const T = this.orb.T, k = T.dist * 0.0016;
    T.alvo = v3.add(T.alvo, v3.add(v3.scale(this.right, -dx * k), v3.scale(this.up, dy * k)));
    T.alvo[1] = Math.max(-2, T.alvo[1]);
    this.kick();
  }
  zoom(f) { const T = this.orb.T; T.dist = Math.max(3, Math.min(90, T.dist * f)); this.kick(); }
  /* enquadra uma lista de pontos (ou a origem) */
  enquadrar(pontos, { yaw, pitch } = {}) {
    const T = this.orb.T;
    if (yaw != null) T.yaw = yaw;
    if (pitch != null) T.pitch = pitch;
    if (!pontos.length) { T.alvo = [0, 1.4, 0]; T.dist = 15; this.kick(); return; }
    let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const p of pontos) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
    const c = v3.scale(v3.add(mn, mx), 0.5), R = Math.max(3.4, v3.len(v3.sub(mx, mn)) / 2 + 1.4);
    // o painel cobre a direita da bancada: enquadra na parte visível
    const W = this.canvas.clientWidth, H = Math.max(1, this.canvas.clientHeight);
    const margem = Math.min(W * 0.45, this.margemDireita || 0);
    const asp = (W - margem) / H || 1;
    const vf = this.cam.fov, hf = 2 * Math.atan(Math.tan(vf / 2) * asp);
    T.dist = Math.max(5, Math.min(90, R / Math.sin(Math.min(vf, hf) / 2)));
    const mundoPorPx = 2 * T.dist * Math.tan(vf / 2) / H;
    const dir = [Math.cos(T.yaw), 0, -Math.sin(T.yaw)];
    T.alvo = v3.add(c, v3.scale(dir, margem / 2 * mundoPorPx));
    this.kick();
  }
  vistaDeCima() { this.orb.T.pitch = 1.45; this.kick(); }
  vistaFrontal() { this.orb.T.pitch = 0.12; this.kick(); }

  /* ---------- raios ---------- */
  raio(x, y) {
    const r = this.canvas.getBoundingClientRect();
    return this.cam.ray((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2);
  }
  planoY(x, y, y0) {
    const ray = this.raio(x, y);
    if (Math.abs(ray.dir[1]) < 1e-3) return null;
    const t = (y0 - ray.origin[1]) / ray.dir[1];
    if (t <= 0 || t > 400) return null;
    return v3.add(ray.origin, v3.scale(ray.dir, t));
  }
  /* plano voltado para a câmera que passa por p */
  planoCamera(x, y, p) {
    const ray = this.raio(x, y), n = this.fwd;
    const den = v3.dot(ray.dir, n);
    if (Math.abs(den) < 1e-4) return null;
    const t = v3.dot(v3.sub(p, ray.origin), n) / den;
    return v3.add(ray.origin, v3.scale(ray.dir, t));
  }
  telaDe(p) {
    const c = this.cam.project(p), r = this.canvas.getBoundingClientRect();
    return { x: r.left + (c.x * 0.5 + 0.5) * r.width, y: r.top + (0.5 - c.y * 0.5) * r.height, atras: c.behind || c.z > 1 || c.z < -1, z: c.z };
  }
  /* o que está sob o cursor: átomo, ligação ou nada */
  escolher(x, y, toque = false) { return this.escolherRaio(this.raio(x, y), toque ? 0.22 : 0.06, toque); }
  /* mesmo teste a partir de um raio qualquer (a mira do modo VR); tol = folga em Å ao redor de cada átomo */
  escolherRaio(ray, tol = 0.06, toque = tol > 0.1) {
    const st = this.ultimo;
    if (!st) return null;
    let melhor = null;
    for (const [id, vv] of this.vis) {
      if (!st.b.atomo(id)) continue;
      const oc = v3.sub(ray.origin, vv.p);
      const b = v3.dot(oc, ray.dir), rr = vv.rDesenho + tol, c = v3.dot(oc, oc) - rr * rr, h = b * b - c;
      if (h < 0) continue;
      const t = -b - Math.sqrt(h);
      if (t > 0 && (!melhor || t < melhor.t)) melhor = { tipo: 'atomo', id, t };
    }
    if (st.estilo !== 'preenchimento') for (const l of st.b.ligacoes.values()) {
      if (l.tipo !== 'covalente') continue;
      const A = this.vis.get(l.a)?.p, B = this.vis.get(l.b)?.p;
      if (!A || !B) continue;
      const d = distRaioSegmento(ray, A, B);
      const lim = (toque ? 0.3 : 0.16) + (l.ordem - 1) * 0.08;
      if (d.dist < lim && d.t > 0 && d.s > 0.12 && d.s < 0.88 && (!melhor || d.t < melhor.t - 0.05)) melhor = { tipo: 'ligacao', id: l.id, t: d.t };
    }
    return melhor;
  }

  /* ---------- efeitos ---------- */
  transferencia(de, para, n) {
    for (let i = 0; i < n; i++) this.efeitos.push({ tipo: 'transf', de, para, t: -i * 0.35, dur: reduzido() ? 0.01 : 1.15 });
    this.kick();
  }
  pulso(p, cor = [1, 0.85, 0.45]) { if (!reduzido()) { this.efeitos.push({ tipo: 'pulso', p: [...p], cor, t: 0, dur: 0.6 }); this.kick(); } }
  emTransferencia(id) { return this.efeitos.some((e) => e.tipo === 'transf' && (e.para === id || e.de === id) && e.t < e.dur); }

  /* ---------- laço ---------- */
  /* externo: quando outro laço (o modo VR) desenha a cena, ele recebe os pedidos de novo quadro */
  kick() {
    if (this.externo) { this.externo.kick?.(); return; }
    if (!this.raf && this.ok && !document.hidden) { this.t0 = performance.now(); this.raf = requestAnimationFrame(this.loop); }
  }
  pararLaco() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; }
  loop(t) {
    if (this.externo) { this.raf = 0; return; }
    this.raf = 0;
    if (this.q?.esperar(t)) { this.raf = requestAnimationFrame(this.loop); return; } // Baixo: no máximo 30 quadros por segundo
    const dt = Math.min(0.05, Math.max(0, (t - this.t0) / 1000));
    this.t0 = t;
    this.tempo += dt;
    const st = this.estado(dt);
    let mov = this.orb.passo(dt);
    if (st) { if (this.desenhar(st, dt)) mov = true; }
    const continua = !!(mov || st?.animando);
    this.q?.desenhou(t, continua);
    if (continua) this.raf = requestAnimationFrame(this.loop);
  }

  desenhar(st, dt) {
    if (!this.ok || this.perdido) return false;
    this.ajustar();
    this.ultimo = st;
    const E = this.E, gl = E.gl;
    E.bind(null);
    gl.clearColor(BG[0], BG[1], BG[2], 1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.atualizarCamera();
    E.draw(E.quad, this.Pp.fundo, {}, { depthTest: false, depthWrite: false, cull: 'none' });
    const r = {
      E, P: this.P, camPos: this.cam.position, right: this.right, up: this.up,
      common: { uViewProj: this.cam.viewProj, uCam: this.cam.position, uL1: this.L1, uL2: this.L2, uFade: 1, uBg: BG }
    };
    E.draw(this.pisoGeo, this.Pp.piso, { uViewProj: this.cam.viewProj, uCam: this.cam.position, uBg: BG, uS: 60 }, { cull: 'none', depthWrite: true });
    const animando = this.preparar(st, r, dt);
    this.pintar(r, st);
    this.colocarRotulos(st);
    return animando;
  }

  /* ---------- quadro conduzido de fora (modo VR) ----------
     A câmera é a cabeça, em coordenadas da bancada (Å). A cena é montada uma vez por quadro
     e pintada uma vez por olho com pintarOlho. */
  quadroExterno(st, dt, { pos, fwd, up, larguraLinha = 0.012, lod = 1 }) {
    if (!this.ok || this.perdido || !st) return false;
    this.ultimo = st;
    const c = this.cam;
    c.position = [...pos]; c.target = v3.add(pos, fwd); c.up = up;
    c.aspect = 1; c.near = 0.05; c.far = 400;
    c.update();
    this.fwd = v3.norm(fwd);
    this.right = v3.norm(v3.cross(this.fwd, up)); this.up = v3.cross(this.right, this.fwd);
    this.L1 = v3.norm(v3.add(v3.add(v3.scale(this.right, -0.5), v3.scale(this.up, 0.85)), v3.scale(this.fwd, -0.55)));
    this.L2 = v3.norm(v3.add(v3.add(v3.scale(this.right, 0.6), v3.scale(this.up, -0.1)), v3.scale(this.fwd, 0.8)));
    this.larguraLinha = larguraLinha;
    const r = this.contexto(this.cam.viewProj, pos);
    const anim = this.preparar(st, r, dt);
    this.lodVR(pos, lod);
    return anim;
  }
  /** VR: detalhe das esferas pelo tamanho no campo de visão (perto: 40×26; médio: 24×16; longe: 14×9).
      lod > 1 troca de detalhe mais cedo (níveis de qualidade mais leves). Só no VR: no computador nada muda. */
  lodVR(cam, lod = 1) {
    const S = this.esfAtual.s, n = S.n;
    if (n < 24) { this.esfLista = null; return; } // poucas esferas: todas com o detalhe máximo
    if (!this.lod) this.lod = [new Esferas(this.E, 'hi'), new Esferas(this.E, 'mid'), new Esferas(this.E, 'lo')];
    for (const e of this.lod) e.clear();
    const f = this.fwd, lim1 = 0.035 * lod, lim2 = 0.012 * lod; // raio angular (rad): ~2° e ~0,7°
    for (let i = 0; i < n; i++) {
      const j = i * 3, dx = S.pos[j] - cam[0], dy = S.pos[j + 1] - cam[1], dz = S.pos[j + 2] - cam[2], R = S.rad[i];
      const d = Math.max(1e-3, Math.sqrt(dx * dx + dy * dy + dz * dz));
      // fora do campo de visão dos dois olhos (cone folgado de ±65°): não vai para a placa de vídeo
      if (d > R * 4 && (dx * f[0] + dy * f[1] + dz * f[2]) / d < 0.42 - R / d) continue;
      const a = R / d, D = this.lod[a > lim1 ? 0 : a > lim2 ? 1 : 2];
      if (D.s.n >= D.s.max) D.crescer();
      const T = D.s, m = T.n++, q = m * 3;
      T.pos[q] = S.pos[j]; T.pos[q + 1] = S.pos[j + 1]; T.pos[q + 2] = S.pos[j + 2]; T.rad[m] = R;
      T.col[q] = S.col[j]; T.col[q + 1] = S.col[j + 1]; T.col[q + 2] = S.col[j + 2]; T.fx[m * 2] = S.fx[i * 2]; T.fx[m * 2 + 1] = S.fx[i * 2 + 1];
    }
    this.esfLista = this.lod;
  }
  /** a grade da bancada (o "chão" do espaço digital), com a câmera de um olho do VR */
  pintarPiso(viewProjBancada, olhoBancada) {
    if (!this.ok || this.perdido) return;
    this.E.draw(this.pisoGeo, this.Pp.piso, { uViewProj: viewProjBancada, uCam: olhoBancada, uBg: BG, uS: 60 }, { cull: 'none', depthWrite: true });
  }
  /** enviar: só no primeiro olho — o segundo usa os mesmos dados que já estão na placa de vídeo */
  pintarOlho(viewProjBancada, olhoBancada, enviar = true) {
    if (!this.ok || this.perdido || !this.ultimo || !this.r) return;
    this.pintarVR(this.contexto(viewProjBancada, olhoBancada), this.ultimo, enviar);
  }
  /* o mesmo que `pintar`, na mesma ordem, mandando só as instâncias em uso e uma vez por quadro */
  pintarVR(r, st, enviar) {
    const E = this.E;
    this.sombras.draw(r, enviar);
    for (const e of this.esfLista || [this.esfAtual]) {
      const s = e.s, n = s.n;
      if (!n) continue;
      if (enviar) { upload(E, s.geo, 'iPos', s.pos.subarray(0, n * 3)); upload(E, s.geo, 'iRad', s.rad.subarray(0, n)); upload(E, s.geo, 'iCol', s.col.subarray(0, n * 3)); upload(E, s.geo, 'iFx', s.fx.subarray(0, n * 2)); }
      E.draw(s.geo, this.P.sphere, { ...r.common, uModel: IDENTIDADE, uGloss: 0.62, uClip: SEM_CORTE, uCap: CORTE_COR, uGrain: 0 }, { cull: 'back', instances: n });
    }
    this.cil.draw(r, 0.5, enviar);
    if (st.modo === 'polaridade' && st.nuvens) this.nuvens(st, r);
    this.fita.draw(r, { additive: false, enviar });
    for (const [conj, blend] of [[this.brilho, 'add'], [this.pontos, 'add'], [this.sinais, 'alpha']]) {
      const s = conj.b, n = s.n;
      if (!n) continue;
      if (enviar) { upload(E, s.geo, 'iPos', s.pos.subarray(0, n * 3)); upload(E, s.geo, 'iSize', s.size.subarray(0, n)); upload(E, s.geo, 'iCol', s.col.subarray(0, n * 4)); upload(E, s.geo, 'iShape', s.shape.subarray(0, n)); }
      E.draw(s.geo, this.P.bb, { ...r.common, uModel: IDENTIDADE, uRight: r.right, uUp: r.up }, { blend, depthWrite: false, depthTest: true, cull: 'none', instances: n });
    }
  }
  contexto(viewProj, camPos) {
    return { E: this.E, P: this.P, camPos, right: this.right, up: this.up, common: { uViewProj: viewProj, uCam: camPos, uL1: this.L1, uL2: this.L2, uFade: 1, uBg: BG } };
  }

  /* monta a cena: preenche os conjuntos instanciados (nada é desenhado aqui) */
  preparar(st, r, dt) {
    const { b } = st;
    this.r = r;
    const esf = b.atomos.size > 220 ? this.esfLeve : this.esf;
    this.esfAtual = esf; this.esfLista = null;
    esf.clear(); this.cil.clear(); this.sombras.clear(); this.brilho.clear(); this.sinais.clear(); this.pontos.clear(); this.fita.begin();
    let animando = false;
    if (st.mostrarEletrons) this.avancarEletrons(b, dt);
    const kpos = reduzido() ? 1 : 1 - Math.exp(-dt / 0.045), krad = reduzido() ? 1 : 1 - Math.exp(-dt / 0.16);
    // posições e raios exibidos (suavizados)
    for (const id of [...this.vis.keys()]) if (!b.atomo(id)) this.vis.delete(id);
    for (const a of b.atomos.values()) {
      const alvoR = st.raio(a);
      let vv = this.vis.get(a.id);
      if (!vv) { vv = { p: [...a.p], r: alvoR * 0.35, nasce: 0 }; this.vis.set(a.id, vv); }
      const emT = this.emTransferencia(a.id);
      const d = v3.len(v3.sub(a.p, vv.p));
      vv.p = d > 25 ? [...a.p] : vlerp(vv.p, a.p, st.arrastando?.has(a.id) ? 1 : kpos);
      if (!emT) vv.r = lerp(vv.r, alvoR, krad);
      vv.rDesenho = vv.r;
      if (d > 1e-3 || Math.abs(vv.r - alvoR) > 1e-3) animando = true;
    }
    const P = (id) => this.vis.get(id).p;
    // átomos
    const sel = st.sel, hov = st.hover;
    for (const a of b.atomos.values()) {
      const vv = this.vis.get(a.id);
      const cor = st.cor(a);
      const destaque = sel.has(a.id) ? 0.32 : hov?.tipo === 'atomo' && hov.id === a.id ? 0.22 : 0;
      esf.add(vv.p, vv.r, cor, st.emissao?.(a) || 0, destaque);
      const h = vv.p[1];
      this.sombras.add(vv.p[0], vv.p[2], vv.r * 1.15 + h * 0.1, 0.38 * Math.exp(-h / 9));
      if (sel.has(a.id)) this.circulo(vv.p, vv.r + 0.12, [1, 0.84, 0.42, 0.95]);
      else if (hov?.tipo === 'atomo' && hov.id === a.id) this.circulo(vv.p, vv.r + 0.1, [1, 1, 1, 0.45]);
    }
    // ligações covalentes
    if (st.estilo !== 'preenchimento') {
      const res = st.res;
      for (const l of b.ligacoes.values()) {
        if (l.tipo !== 'covalente') continue;
        if (res?.ligs.has(l.id)) { this.ligacaoRessonancia(st, b, l, P); continue; }
        const A = b.atomo(l.a), B = b.atomo(l.b);
        const pa = P(l.a), pb = P(l.b);
        const ax = v3.sub(pb, pa), L = v3.len(ax);
        if (L < 1e-3) continue;
        const t = v3.scale(ax, 1 / L);
        const off = this.desvioPi(b, l, pa, t);
        const sl = st.selLig === l.id ? 1 : st.hover?.tipo === 'ligacao' && st.hover.id === l.id ? 0.5 : 0;
        const ca = st.cor(A), cb = st.cor(B);
        const linhas = l.ordem === 1 ? [[0, 0.1]] : l.ordem === 2 ? [[-0.095, 0.058], [0.095, 0.058]] : [[-0.13, 0.046], [0, 0.046], [0.13, 0.046]];
        const ra = this.vis.get(l.a).r, rb = this.vis.get(l.b).r;
        const ini = v3.add(pa, v3.scale(t, ra * 0.55)), fim = v3.sub(pb, v3.scale(t, rb * 0.55));
        const meio = v3.lerp(pa, pb, (ra - rb) / (2 * L) + 0.5);
        for (const [o, rad] of linhas) {
          const d = v3.scale(off, o);
          // duas metades, cada uma com a cor do seu átomo
          this.cil.add(v3.add(ini, d), v3.add(meio, d), rad, rad, ca, ca, 0, sl);
          this.cil.add(v3.add(meio, d), v3.add(fim, d), rad, rad, cb, cb, 0, sl);
        }
      }
    }
    // ressonância do benzeno: anel do híbrido e nuvem dos elétrons π
    if (st.res && st.estilo !== 'preenchimento') this.ressonancia(st, P);
    // pares iônicos: atração eletrostática (sem bastão) e sinais
    for (const l of b.ligacoes.values()) {
      if (l.tipo !== 'ionica') continue;
      const pa = P(l.a), pb = P(l.b);
      if (this.efeitos.some((e) => e.tipo === 'transf' && ((e.de === l.a && e.para === l.b) || (e.de === l.b && e.para === l.a)) && e.t < e.dur)) continue;
      this.atracao(pa, pb, this.vis.get(l.a).r, this.vis.get(l.b).r);
    }
    for (const a of b.atomos.values()) {
      if (!a.carga || this.emTransferencia(a.id)) continue;
      const vv = this.vis.get(a.id);
      const pos = a.carga > 0;
      this.brilho.add(vv.p, vv.r * 1.9, pos ? [1, 0.55, 0.3, 0.16] : [0.35, 0.6, 1, 0.16], 0);
      if (st.grupoDe?.(a)?.tipo !== 'cristal' || b.atomos.size < 80) {
        const q = v3.add(vv.p, v3.add(v3.scale(this.right, vv.r * 0.72), v3.scale(this.up, vv.r * 0.72)));
        this.sinais.add(q, Math.max(0.11, vv.r * 0.32), pos ? [1, 0.78, 0.55, 1] : [0.6, 0.82, 1, 1], pos ? 1 : 2);
      }
    }
    // grupos metálicos e cristais
    for (const g of b.grupos.values()) {
      if (g.tipo === 'metal') this.marEletrons(st, b, g);
      if (g.tipo === 'cristal' && st.mostrarArranjo) this.arranjoCristal(st, b, g);
    }
    // pares isolados e vagas
    if (st.mostrarPares && st.estilo !== 'preenchimento') this.paresIsolados(st, b);
    // ângulos da molécula selecionada
    if (st.angulos) this.arcos(st);
    // modo polaridade
    if (st.modo === 'polaridade') this.polaridade(st, b);
    if (st.modo === 'forcas') this.forcas(st, b);
    // pré-visualizações: átomo sendo trazido da tabela, ligação pendente
    if (st.fantasma) {
      const f = st.fantasma;
      const pulso = 0.5 + 0.5 * Math.sin(this.tempo * 5);
      esf.add(f.p, f.r, f.cor, 0.15, 0.25 + 0.25 * pulso);
      this.circulo(f.p, f.r + 0.14, [1, 0.85, 0.5, 0.55 + 0.3 * pulso]);
      this.sombras.add(f.p[0], f.p[2], f.r * 1.2 + f.p[1] * 0.1, 0.42);
      this.tracejado([f.p[0], f.p[1] - f.r, f.p[2]], [f.p[0], 0.01, f.p[2]], [1, 0.85, 0.5, 0.35], 0.012, 0.12);
      if (f.alvo) this.tracejado(f.p, P(f.alvo), [1, 0.85, 0.45, 0.8], 0.02, 0.14);
      animando = true;
    }
    if (st.pendente && st.hover?.tipo === 'atomo' && st.hover.id !== st.pendente && b.atomo(st.pendente)) {
      this.tracejado(P(st.pendente), P(st.hover.id), [1, 0.85, 0.45, 0.85], 0.022, 0.14);
    }
    if (st.marquee) animando = true;
    // efeitos temporários
    animando = this.desenharEfeitos(dt) || animando;
    if (st.animacaoContinua) animando = true;
    return animando;
  }

  /* desenha o que preparar montou: sombras, opacos, brilhos, faixas (pode ser chamado uma vez por olho) */
  pintar(r, st) {
    const I = m4.identity();
    this.sombras.draw(r);
    for (const e of this.esfLista || [this.esfAtual]) e.draw(r, I, { gloss: 0.62 });
    this.cil.draw(r, 0.5);
    if (st.modo === 'polaridade' && st.nuvens) this.nuvens(st, r);
    this.fita.draw(r, { additive: false });
    this.brilho.draw(r, I, { additive: true });
    this.pontos.draw(r, I, { additive: true });
    this.sinais.draw(r, I, { additive: false });
  }

  /* Ressonância (didática): a ligação σ fica sempre igual; o segundo bastão (π) é desenhado do lado de dentro
     do anel com a espessura da estrutura de Kekulé que está sendo mostrada. Os átomos não se movem:
     o que muda é só a representação desenhada. */
  ligacaoRessonancia(st, b, l, P) {
    const res = st.res;
    const pa = P(l.a), pb = P(l.b);
    const ax = v3.sub(pb, pa), L = v3.len(ax);
    if (L < 1e-3) return;
    const t = v3.scale(ax, 1 / L);
    const ca = st.cor(b.atomo(l.a)), cb = st.cor(b.atomo(l.b));
    const sl = st.selLig === l.id ? 1 : 0;
    const ra = this.vis.get(l.a).r, rb = this.vis.get(l.b).r;
    const ini = v3.add(pa, v3.scale(t, ra * 0.55)), fim = v3.sub(pb, v3.scale(t, rb * 0.55));
    const meio = v3.lerp(pa, pb, 0.5);
    this.cil.add(ini, meio, 0.1, 0.1, ca, ca, 0, sl);
    this.cil.add(meio, fim, 0.1, 0.1, cb, cb, 0, sl);
    const w = res.pi(l.id);
    if (w < 0.02) return;
    // lado de dentro do anel, no plano do anel
    const c = res.centro();
    const dentro = v3.sub(c, meio);
    const d = v3.norm(v3.sub(dentro, v3.scale(t, v3.dot(dentro, t))));
    const o = v3.scale(d, 0.22);
    const enc = 0.16 + 0.12 * (1 - w); // o bastão π cresce a partir do meio da ligação
    const a2 = v3.add(v3.lerp(ini, fim, enc), o), b2 = v3.add(v3.lerp(ini, fim, 1 - enc), o);
    const m2 = v3.add(meio, o), rad = 0.058 * Math.min(1, w * 1.15);
    this.cil.add(a2, m2, rad, rad, ca, ca, 0.08 * w, sl);
    this.cil.add(m2, b2, rad, rad, cb, cb, 0.08 * w, sl);
  }
  ressonancia(st, P) {
    const res = st.res;
    const c = res.centro(), n = res.normal();
    const pts = res.anel.map(P);
    const R = pts.reduce((m, p) => m + v3.len(v3.sub(p, c)), 0) / pts.length;
    const u = v3.norm(v3.sub(pts[0], c)), w = v3.cross(n, u);
    const roda = (raio, desloc, k = 72) => { const out = []; for (let i = 0; i <= k; i++) { const a = i / k * Math.PI * 2; out.push(v3.add(v3.add(c, v3.scale(n, desloc)), v3.add(v3.scale(u, Math.cos(a) * raio), v3.scale(w, Math.sin(a) * raio)))); } return out; };
    const h = res.hibrido;
    const pulso = reduzido() ? 1 : 0.88 + 0.12 * Math.sin(this.tempo * 1.6);
    if (h > 0.02) {
      // círculo interno do híbrido, no plano do anel
      const anel = roda(R * 0.56, 0);
      this.fita.line({ camPos: this.cam.position }, anel, anel.map(() => [0.98, 0.8, 0.4, 0.95 * h]), 0.055);
      // ligações "uma e meia": traço interrompido do lado de dentro de cada ligação C–C
      for (let i = 0; i < 6; i++) {
        const p = pts[i], q = pts[(i + 1) % 6];
        const pi = v3.lerp(p, c, 0.2), qi = v3.lerp(q, c, 0.2);
        this.tracejado(v3.lerp(pi, qi, 0.18), v3.lerp(pi, qi, 0.82), [0.78, 0.84, 0.95, 0.55 * h], 0.022, 0.2);
      }
    }
    if (!res.nuvem) return;
    // nuvem π: acima e abaixo do plano. Localizada nas duplas (Kekulé) ou contínua no anel (híbrido).
    const cor = [0.36, 0.62, 1, 0.075];
    for (const sinal of [1, -1]) {
      if (h > 0.02) for (const p of roda(R, sinal * 0.62, 48)) this.brilho.add(p, 0.55, [cor[0], cor[1], cor[2], cor[3] * h * pulso], 0);
      for (let i = 0; i < 6; i++) {
        const lid = res.ligsOrdem[i];
        const k = res.pi(lid) * (1 - h);
        if (k < 0.02) continue;
        const p = pts[i], q = pts[(i + 1) % 6];
        for (let j = 0; j < 5; j++) this.brilho.add(v3.add(v3.lerp(p, q, 0.1 + j * 0.2), v3.scale(n, sinal * 0.62)), 0.5, [cor[0], cor[1], cor[2], cor[3] * 1.3 * k * pulso], 0);
      }
    }
  }

  /* direção perpendicular à ligação no plano dos substituintes (para ligações duplas e triplas) */
  desvioPi(b, l, pa, t) {
    for (const [id, outro] of [[l.a, l.b], [l.b, l.a]]) {
      for (const n of b.vizinhos(id, 'covalente')) {
        if (n.id === outro) continue;
        const q = this.vis.get(n.id)?.p;
        if (!q) continue;
        const d = v3.sub(q, this.vis.get(id).p);
        const pr = v3.sub(d, v3.scale(t, v3.dot(d, t)));
        if (v3.len(pr) > 0.05) return v3.norm(pr);
      }
    }
    const lp = this.ultimo?.livres?.(l.a)?.find((d) => d.tipo === 'par') || this.ultimo?.livres?.(l.b)?.find((d) => d.tipo === 'par');
    if (lp) { const pr = v3.sub(lp.u, v3.scale(t, v3.dot(lp.u, t))); if (v3.len(pr) > 0.05) return v3.norm(pr); }
    const c = v3.cross(t, this.fwd);
    return v3.len(c) > 1e-3 ? v3.norm(c) : perp(t);
  }

  /* círculo fino voltado para a câmera (seleção) — largura constante na tela */
  circulo(c, R, cor) {
    const pts = [], cols = [];
    const w = this.externo ? this.larguraLinha : this.orb.dist * 0.00095;
    for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2; pts.push(v3.add(c, v3.add(v3.scale(this.right, Math.cos(a) * R), v3.scale(this.up, Math.sin(a) * R)))); cols.push(cor); }
    this.fita.line({ camPos: this.cam.position }, pts, cols, w);
  }
  tracejado(a, b, cor, w = 0.015, passo = 0.16, fase = 0) {
    const d = v3.sub(b, a), L = v3.len(d);
    if (L < 1e-3) return;
    const n = Math.max(1, Math.floor(L / passo));
    if (this.fita.traco) { this.fita.traco(a, b, cor, w, n, fase % 1); return; } // no VR a placa de vídeo recorta os traços
    for (let i = 0; i < n; i++) {
      const s0 = (i + fase % 1) / n, s1 = Math.min(1, s0 + 0.55 / n);
      if (s0 >= 1) continue;
      this.fita.line({ camPos: this.cam.position }, [v3.add(a, v3.scale(d, s0)), v3.add(a, v3.scale(d, s1))], [cor, cor], w);
    }
  }
  /* atração entre íons: arcos de campo tracejados que pulsam devagar */
  atracao(pa, pb, ra, rb) {
    const d = v3.sub(pb, pa), L = v3.len(d);
    if (L < 1e-3) return;
    const t = v3.scale(d, 1 / L), u = perp(t), w = v3.cross(t, u);
    const pul = 0.55 + 0.45 * Math.sin(this.tempo * 2.4);
    for (let k = 0; k < 6; k++) {
      const ang = k / 6 * Math.PI * 2, dir = v3.add(v3.scale(u, Math.cos(ang)), v3.scale(w, Math.sin(ang)));
      const pts = [], cols = [];
      for (let i = 0; i <= 16; i++) {
        const s = i / 16, bojo = Math.sin(Math.PI * s) * L * 0.2;
        const base = v3.add(v3.add(pa, v3.scale(t, ra * 0.85 + (L - ra * 0.85 - rb * 0.85) * s)), v3.scale(dir, bojo + lerp(ra, rb, s) * 0.45));
        pts.push(base);
        const fase = (((s * 4 - this.tempo * 1.3) % 1) + 1) % 1;
        cols.push([1, 0.82, 0.55, (fase < 0.5 ? 0.42 : 0.1) * pul]);
      }
      this.fita.line({ camPos: this.cam.position }, pts, cols, 0.012);
    }
  }
  marEletrons(st, b, g) {
    const membros = b.membros(g.id);
    if (!membros.length) return;
    const t = this.tempo;
    for (const a of membros) {
      const vv = this.vis.get(a.id);
      if (!vv) continue;
      this.brilho.add(vv.p, g.raio * 1.75, [0.35, 0.65, 1, 0.12], 0);
    }
    // elétrons deslocalizados: vagam entre os cátions, sem órbitas
    if (!g.eletrons || g.eletrons.length !== membros.length * 2) {
      g.eletrons = [];
      for (let i = 0; i < membros.length * 2; i++) g.eletrons.push({ de: i % membros.length, para: (i * 7 + 3) % membros.length, s: (i * 0.137) % 1, vel: 0.35 + ((i * 0.618) % 1) * 0.4, fase: i * 1.7 });
    }
    if (!st.mostrarEletrons) return;
    const pos = membros.map((a) => this.vis.get(a.id)?.p || a.p);
    for (const e of g.eletrons) {
      if (e.de >= pos.length || e.para >= pos.length) continue;
      const a = pos[e.de], c = pos[e.para];
      const s = e.s;
      const wob = [Math.sin(t * 1.7 + e.fase) * 0.25, Math.cos(t * 1.3 + e.fase) * 0.25, Math.sin(t * 2.1 + e.fase * 0.5) * 0.25];
      const p = v3.add(v3.lerp(a, c, s), v3.scale(wob, Math.sin(Math.PI * s)));
      this.pontos.add(p, 0.07, [0.55, 0.85, 1, 0.9], 0);
      this.brilho.add(p, 0.22, [0.4, 0.7, 1, 0.22], 0);
    }
  }
  avancarEletrons(b, dt) {
    for (const g of b.grupos.values()) {
      if (g.tipo !== 'metal' || !g.eletrons) continue;
      const membros = b.membros(g.id);
      if (membros.length < 2) continue;
      const pos = membros.map((a) => a.p);
      for (const e of g.eletrons) {
        if (e.de >= pos.length || e.para >= pos.length) { e.de = 0; e.para = 1 % pos.length; }
        const L = Math.max(0.5, v3.len(v3.sub(pos[e.para], pos[e.de])));
        e.s += dt * e.vel / L * 2.2;
        if (e.s >= 1) {
          e.s = 0; e.de = e.para;
          // próximo destino: um vizinho próximo (o elétron passeia por toda a estrutura)
          const cand = pos.map((p, i) => [v3.len(v3.sub(p, pos[e.de])), i]).filter(([d, i]) => i !== e.de && d < g.raio * 2.9).map(([, i]) => i);
          e.para = cand.length ? cand[Math.floor(((e.fase * 9301 + this.tempo * 49297) % 233280) / 233280 * cand.length)] : (e.de + 1) % pos.length;
          e.fase += 0.77;
        }
      }
    }
  }
  arranjoCristal(st, b, g) {
    const m = b.membros(g.id);
    const lim = (g.dmin || 3) * 1.08;
    for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) {
      const a = m[i], c = m[j];
      if (Math.sign(a.carga) === Math.sign(c.carga)) continue;
      const pa = this.vis.get(a.id)?.p, pc = this.vis.get(c.id)?.p;
      if (!pa || !pc) continue;
      if (v3.len(v3.sub(pa, pc)) > lim) continue;
      this.tracejado(pa, pc, [0.85, 0.85, 0.95, 0.22], 0.008, 0.18);
    }
  }
  paresIsolados(st, b) {
    for (const a of b.atomos.values()) {
      if (a.grupo != null) continue;
      const doms = st.livres(a.id);
      if (!doms.length) continue;
      const vv = this.vis.get(a.id);
      if (!b.vizinhos(a.id, 'covalente').length && !st.sel.has(a.id) && st.estado(a) !== 'ok') continue;
      for (const d of doms) {
        if (d.tipo === 'par') {
          const c = v3.add(vv.p, v3.scale(d.u, vv.r + 0.2));
          const s = v3.scale(perp(d.u), 0.075);
          const q = v3.norm(v3.cross(d.u, s));
          const lado = v3.scale(Math.abs(v3.dot(q, this.fwd)) > 0.7 ? s : q, 1);
          this.pontos.add(v3.add(c, lado), 0.06, [0.85, 0.92, 1, 0.95], 0);
          this.pontos.add(v3.sub(c, lado), 0.06, [0.85, 0.92, 1, 0.95], 0);
          this.brilho.add(v3.add(vv.p, v3.scale(d.u, vv.r + 0.12)), 0.32, [0.55, 0.7, 1, 0.13], 0);
        } else if (d.tipo === 'livre') {
          const c = v3.add(vv.p, v3.scale(d.u, vv.r + 0.2));
          this.pontos.add(c, 0.065, [1, 0.9, 0.6, 1], 0);
        } else if (d.tipo === 'vaga' && st.mostrarVagas) {
          const c = v3.add(vv.p, v3.scale(d.u, vv.r + 0.42));
          this.tracejado(v3.add(vv.p, v3.scale(d.u, vv.r)), c, [1, 1, 1, 0.3], 0.01, 0.09);
          this.sinais.add(c, 0.11, [1, 1, 1, 0.45], 3);
        }
      }
    }
  }
  arcos(st) {
    for (const g of st.angulos) {
      const c = this.vis.get(g.centro)?.p, a = this.vis.get(g.i)?.p, d = this.vis.get(g.j)?.p;
      if (!c || !a || !d) continue;
      const u1 = v3.norm(v3.sub(a, c)), u2 = v3.norm(v3.sub(d, c));
      const ang = Math.acos(Math.max(-1, Math.min(1, v3.dot(u1, u2))));
      if (ang < 0.05) continue;
      const R = 0.62, pts = [], cols = [];
      const n = Math.max(6, Math.round(ang * 14));
      for (let k = 0; k <= n; k++) {
        const s = k / n;
        const sa = Math.sin((1 - s) * ang) / Math.sin(ang), sb = Math.sin(s * ang) / Math.sin(ang);
        const u = ang > Math.PI - 0.02 ? v3.norm(v3.add(v3.scale(u1, Math.cos(s * Math.PI)), v3.scale(perp(u1), Math.sin(s * Math.PI)))) : v3.add(v3.scale(u1, sa), v3.scale(u2, sb));
        pts.push(v3.add(c, v3.scale(u, R))); cols.push([1, 0.82, 0.4, 0.95]);
      }
      this.fita.line({ camPos: this.cam.position }, pts, cols, 0.016);
      g.rot = pts[n >> 1];
      g.rot2 = v3.add(c, v3.scale(v3.norm(v3.sub(g.rot, c)), R + 0.38));
    }
  }
  seta(de, para, raio, cor, emit = 0.25, cruz = true) {
    const d = v3.sub(para, de), L = v3.len(d);
    if (L < 0.05) return;
    const t = v3.scale(d, 1 / L), ponta = Math.min(L * 0.4, raio * 4.2);
    const base = v3.sub(para, v3.scale(t, ponta));
    this.cil.add(de, base, raio, raio, cor, cor, emit, 0);
    this.cil.add(base, para, raio * 2.5, 0.0005, cor, cor, emit, 0);
    if (cruz) { // a cruz no início da seta marca o polo positivo (δ⁺)
      const q = v3.add(de, v3.scale(t, Math.min(L * 0.18, 0.12)));
      const s = v3.scale(v3.norm(v3.cross(t, this.fwd)), raio * 3.2);
      this.cil.add(v3.sub(q, s), v3.add(q, s), raio * 0.9, raio * 0.9, cor, cor, emit, 0);
    }
  }
  polaridade(st, b) {
    for (const [, pd] of st.pol) {
      const { d } = pd;
      if (!d || d.ligacoes == null) continue;
      for (const x of d.ligacoes) {
        if (!x.mag || x.mag < 0.05) continue;
        const pa = this.vis.get(x.de)?.p, pb = this.vis.get(x.para)?.p;
        if (!pa || !pb) continue;
        const ax = v3.norm(v3.sub(pb, pa));
        const lado = v3.norm(v3.cross(ax, this.fwd));
        const off = v3.scale(v3.len(lado) > 0.1 ? lado : perp(ax), 0.34);
        const m = v3.lerp(pa, pb, 0.5), L = v3.len(v3.sub(pb, pa)) * 0.62;
        this.seta(v3.add(v3.sub(m, v3.scale(ax, L / 2)), off), v3.add(v3.add(m, v3.scale(ax, L / 2)), off), 0.018 + 0.016 * Math.min(1.5, x.mag), [1, 0.62, 0.35], 0.35);
      }
      if (d.mag > 0.05 && pd.u.ids.length > 1) {
        const dir = v3.norm(d.resultante), L = 0.6 + Math.min(2.2, d.mag * 0.9);
        const ini = v3.sub(d.centro, v3.scale(dir, L / 2)), fim = v3.add(d.centro, v3.scale(dir, L / 2));
        this.seta(ini, fim, 0.05, d.polar ? [1, 0.84, 0.25] : [0.7, 0.7, 0.7], 0.5);
      }
    }
  }
  nuvens(st, r) {
    if (st.b.atomos.size > 140) return;
    for (const a of st.b.atomos.values()) {
      const q = st.cargaParcial(a);
      if (q == null) continue;
      const vv = this.vis.get(a.id);
      const k = Math.max(-1, Math.min(1, q / 0.32));
      const cor = k < 0 ? vlerp([0.75, 0.8, 0.82], [1, 0.25, 0.2], -k) : vlerp([0.75, 0.8, 0.82], [0.25, 0.5, 1], k);
      drawMedium(r, { model: m4.compose(vv.p, 0, 0, 1), R: st.raioNuvem(a), color: cor, density: 0.22 + 0.25 * Math.abs(k), rim: 0.35 });
    }
  }
  forcas(st, b) {
    const COR = { 'lig-h': [0.3, 0.95, 0.85, 0.95], dipolo: [0.85, 0.55, 1, 0.85], 'ion-dipolo': [1, 0.65, 0.3, 0.9], london: [0.85, 0.88, 1, 0.38] };
    for (const x of st.imf || []) {
      const pa = this.vis.get(x.a)?.p, pb = this.vis.get(x.b)?.p;
      if (!pa || !pb) continue;
      if (x.tipo === 'london') {
        const m = v3.lerp(pa, pb, 0.5), pul = 0.5 + 0.5 * Math.sin(this.tempo * 3.1 + x.a);
        this.brilho.add(m, 0.55 + 0.12 * pul, [0.8, 0.8, 1, 0.1 + 0.08 * pul], 0);
        this.tracejado(pa, pb, COR.london, 0.008, 0.08, this.tempo * 0.6);
      } else this.tracejado(pa, pb, COR[x.tipo], x.tipo === 'lig-h' ? 0.024 : 0.017, x.tipo === 'lig-h' ? 0.1 : 0.14, this.tempo * 0.5);
    }
    for (const [, pd] of st.pol) {
      const { d } = pd;
      if (!d || !d.polar || pd.u.ids.length < 2) continue;
      const dir = v3.norm(d.resultante), L = 0.5 + Math.min(1.2, d.mag * 0.5);
      this.seta(v3.sub(d.centro, v3.scale(dir, L / 2)), v3.add(d.centro, v3.scale(dir, L / 2)), 0.03, [1, 0.84, 0.25], 0.45);
    }
  }
  desenharEfeitos(dt) {
    let vivo = false;
    const st = this.ultimo;
    for (const e of this.efeitos) {
      e.t += dt;
      if (e.t < 0) { vivo = true; continue; }
      if (e.t > e.dur) continue;
      vivo = true;
      const s = ease(Math.min(1, e.t / e.dur));
      if (e.tipo === 'transf') {
        const pa = this.vis.get(e.de)?.p, pb = this.vis.get(e.para)?.p;
        if (!pa || !pb) continue;
        const ax = v3.sub(pb, pa), L = v3.len(ax), up = v3.scale(this.up, L * 0.35);
        const pt = (q) => v3.add(v3.lerp(pa, pb, q), v3.scale(up, Math.sin(Math.PI * q)));
        const p = pt(s);
        const pts = [], cols = [];
        for (let k = 0; k <= 10; k++) { const q = Math.max(0, s - 0.25 + k * 0.025); pts.push(pt(q)); cols.push([0.5, 0.85, 1, k / 10 * 0.8]); }
        this.fita.line({ camPos: this.cam.position }, pts, cols, 0.025);
        this.pontos.add(p, 0.12, [0.7, 0.92, 1, 1], 0);
        this.brilho.add(p, 0.45, [0.45, 0.75, 1, 0.45], 0);
        if (st) e.rotulo = p;
      } else if (e.tipo === 'pulso') {
        this.sinais.add(e.p, 0.3 + s * 0.9, [...e.cor, (1 - s) * 0.8], 3);
      }
    }
    this.efeitos = this.efeitos.filter((e) => e.t <= e.dur);
    return vivo;
  }

  /* ---------- rótulos HTML ---------- */
  colocarRotulos(st) {
    if (!this.rotulosBox) return;
    const lista = st.rotulos?.(this) || [];
    this.efeitos.forEach((e, i) => { if (e.tipo === 'transf' && e.rotulo && e.t > 0 && e.t < e.dur) lista.push({ id: `e${i}`, texto: 'e⁻', pos: v3.add(e.rotulo, v3.scale(this.up, 0.3)), cls: 'is-eletron' }); });
    const box = this.rotulosBox.getBoundingClientRect();
    const vistos = new Set();
    for (const L of lista) {
      vistos.add(L.id);
      let el = this.rotEls.get(L.id);
      if (!el) { el = document.createElement('span'); this.rotulosBox.append(el); this.rotEls.set(L.id, el); }
      if (el.textContent !== L.texto) el.textContent = L.texto;
      const cls = `cm-rot${L.cls ? ' ' + L.cls : ''}`;
      if (el.className !== cls) el.className = cls;
      const s = this.telaDe(L.pos);
      el.style.opacity = s.atras ? '0' : String(L.alpha ?? 1);
      el.style.transform = `translate(${(s.x - box.left).toFixed(1)}px, ${(s.y - box.top).toFixed(1)}px) translate(-50%, -50%)`;
    }
    for (const [id, el] of this.rotEls) if (!vistos.has(id)) { el.remove(); this.rotEls.delete(id); }
  }

  /* ---------- testes ---------- */
  sonda() {
    if (!this.ultimo) return null;
    this.desenhar(this.ultimo, 0);
    const gl = this.E.gl, w = this.canvas.width, h = this.canvas.height, px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let claro = 0, n = 0;
    for (let i = 0; i < px.length; i += 16) { n++; if (px[i] + px[i + 1] + px[i + 2] > 200) claro++; }
    return { claro: claro / n };
  }
  descartar() { this.ro.disconnect(); if (this.raf) cancelAnimationFrame(this.raf); this.E?.dispose(); }
}

/* menor distância entre um raio e um segmento AB */
function distRaioSegmento(ray, A, B) {
  const u = ray.dir, v = v3.sub(B, A), w = v3.sub(ray.origin, A);
  const a = v3.dot(u, u), b = v3.dot(u, v), c = v3.dot(v, v), d = v3.dot(u, w), e = v3.dot(v, w);
  const D = a * c - b * b;
  let sc, tc;
  if (D < 1e-8) { sc = 0; tc = b > c ? d / b : e / c; }
  else { sc = (b * e - c * d) / D; tc = (a * e - b * d) / D; }
  tc = Math.max(0, Math.min(1, tc));
  sc = Math.max(0, (b * tc - d) / a);
  const p = v3.add(ray.origin, v3.scale(u, sc)), q = v3.add(A, v3.scale(v, tc));
  return { dist: v3.len(v3.sub(p, q)), t: sc, s: tc };
}
