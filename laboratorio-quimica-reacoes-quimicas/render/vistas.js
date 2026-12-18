/* Diário dos BNs — Reações Químicas 3D: janelas 3D das substâncias (só desenho).
   Um único contexto WebGL2 (motor do site, /cosmos/engine.js) desenha todas as janelas: cada cartão da
   equação tem um <canvas> 2D próprio, e a imagem de cada vista é copiada para ele depois de desenhada.
   Assim não há limite de contextos WebGL, a página rola normalmente e cada modelo continua sendo um objeto
   3D interativo (girar, aproximar, selecionar átomos, ligações e a molécula).
   Escala: 1 unidade = 1 Å (100 pm). Esferas: modelo de esferas e bastões (raio proporcional ao raio
   covalente, como na Construção molecular). Desenha só quando algo muda — nada gira sozinho. */
import { Engine, Camera, m4, v3, raySphere } from '../../cosmos/engine.js';
import { programs, SphereSet, LIGHT } from '../../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261202-1';
import { cor } from '../../laboratorio-quimica-construcao-molecular/quimica/dados.js?v=construcao-20261218-3';

const BG = [0.11, 0.118, 0.135];
const MAX_COPIAS = 6;
const reduzido = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('a11y-motion-reduced') || document.body.classList.contains('a11y-motion-minimal');

/* cilindros instanciados (ligações), bicolores: metade com a cor de cada átomo */
const CIL_VS = `in vec3 aPos; in vec3 iA; in vec3 iB; in float iR; in vec3 iCA; in vec3 iCB; in float iHi;
uniform mat4 uViewProj; out vec3 vN; out vec3 vW; out float vZ; flat out vec3 vCA; flat out vec3 vCB; flat out float vHi;
void main(){ vec3 d = iB - iA; float L = max(length(d), 1e-5); vec3 t = d / L;
  vec3 h = abs(t.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 u = normalize(cross(t, h)); vec3 w = cross(t, u);
  vec3 W = iA + t * (aPos.z * L) + (u * aPos.x + w * aPos.y) * iR;
  vN = normalize(u * aPos.x + w * aPos.y); vW = W; vZ = aPos.z; vCA = iCA; vCB = iCB; vHi = iHi;
  gl_Position = uViewProj * vec4(W, 1.0); }`;
const CIL_FS = `in vec3 vN; in vec3 vW; in float vZ; flat in vec3 vCA; flat in vec3 vCB; flat in float vHi; out vec4 o;
${LIGHT}
void main(){ vec3 base = toLin(vZ < 0.5 ? vCA : vCB); vec3 c = shade(base, normalize(vN), vW, 0.5, 1.0, 0.0); c += vec3(1.0, 0.85, 0.45) * vHi * 0.5; o = finish(c, 1.0); }`;

class Cilindros {
  constructor(E, max = 2048) {
    this.E = E; this.max = max; this.n = 0;
    const seg = 16, pos = [], idx = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; pos.push(Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 1); }
    for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    this.A = new Float32Array(max * 3); this.B = new Float32Array(max * 3); this.R = new Float32Array(max); this.CA = new Float32Array(max * 3); this.CB = new Float32Array(max * 3); this.H = new Float32Array(max);
    this.geo = E.geometry({ attributes: { aPos: { data: new Float32Array(pos), size: 3 }, iA: { data: this.A, size: 3, divisor: 1 }, iB: { data: this.B, size: 3, divisor: 1 }, iR: { data: this.R, size: 1, divisor: 1 }, iCA: { data: this.CA, size: 3, divisor: 1 }, iCB: { data: this.CB, size: 3, divisor: 1 }, iHi: { data: this.H, size: 1, divisor: 1 } }, index: idx, instanceCount: 0 });
    this.P = E.program(CIL_VS, CIL_FS);
  }
  clear() { this.n = 0; }
  add(a, b, r, ca, cb = ca, hi = 0) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.A.set(a, i * 3); this.B.set(b, i * 3); this.R[i] = r; this.CA.set(ca, i * 3); this.CB.set(cb, i * 3); this.H[i] = hi;
  }
  draw(common) {
    if (!this.n) return;
    const gl = this.E.gl;
    for (const [k, d] of [['iA', this.A], ['iB', this.B], ['iR', this.R], ['iCA', this.CA], ['iCB', this.CB], ['iHi', this.H]]) { gl.bindBuffer(gl.ARRAY_BUFFER, this.geo.buffers[k].buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); }
    this.E.draw(this.geo, this.P, common, { instances: this.n, cull: 'none' });
  }
}

/* posições das cópias (coeficiente): fileiras de até 3, no plano da tela da vista padrão */
function deslocamentos(n, raio, base = { d: [1, 0, 0], c: [0, 1, 0] }) {
  const s = raio * 2 + 0.7, cols = Math.min(n, 3), rows = Math.ceil(n / 3);
  return Array.from({ length: n }, (_, k) => { const c = k % 3, r = Math.floor(k / 3); const nc = r === rows - 1 ? n - r * 3 : cols; const x = (c - (nc - 1) / 2) * s, y = -(r - (rows - 1) / 2) * s; return v3.add(v3.scale(base.d, x), v3.scale(base.c, y)); });
}
function baseDaVista({ yaw, pitch }) {
  const pos = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const fwd = v3.scale(pos, -1), d = v3.norm(v3.cross(fwd, [0, 1, 0]));
  return { d, c: v3.cross(d, fwd) };
}
/* direção de vista padrão: perpendicular ao plano principal da molécula (menor variância das posições),
   para ver moléculas planas de frente e lineares de lado; uma leve inclinação dá a sensação de volume */
export function vistaPadrao(atomos) {
  if (atomos.length < 3) return { yaw: 0.35, pitch: 0.25 };
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const a of atomos) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += a.p[i] * a.p[j];
  // autovetor do menor autovalor: iteração de potência em (tr·I − C)
  const t = C[0][0] + C[1][1] + C[2][2] + 1e-6;
  const M = C.map((l, i) => l.map((x, j) => (i === j ? t : 0) - x));
  let v = [0.3, 0.8, 0.5];
  for (let k = 0; k < 60; k++) { v = M.map((l) => l[0] * v[0] + l[1] * v[1] + l[2] * v[2]); const n = Math.hypot(...v) || 1; v = v.map((x) => x / n); }
  if (v[2] < 0) v = v.map((x) => -x);
  const pitch = Math.asin(Math.max(-1, Math.min(1, v[1])));
  const yaw = Math.atan2(v[0], v[2]);
  return { yaw: yaw + 0.3, pitch: Math.max(-1.2, Math.min(1.2, pitch + 0.22)) };
}
const perpendicular = (a) => v3.norm(Math.abs(a[1]) < 0.9 ? v3.cross(a, [0, 1, 0]) : v3.cross(a, [1, 0, 0]));

export class Vistas {
  constructor({ aoEscolher = () => {} } = {}) {
    this.vistas = new Set();
    this.aoEscolher = aoEscolher;
    this.opcoes = { pares: true, simbolos: true };
    this.raf = 0;
    this.ok = this.iniciar();
  }
  iniciar() {
    try {
      this.gl = document.createElement('canvas');
      this.E = new Engine(this.gl, { onLost: () => { this.perdido = true; }, onRestored: () => { this.perdido = false; this.iniciar(); this.redesenharTudo(); } });
      this.P = programs(this.E);
      this.esferas = new SphereSet(this.E, 2048, 'mid');
      this.cil = new Cilindros(this.E);
      this.cam = new Camera();
      return true;
    } catch { this.E = null; return false; }
  }

  /* registra uma janela: el = contêiner (recebe um canvas e os rótulos) */
  registrar(el, modelo, { copias = 1, rotulo = '' } = {}) {
    const cv = document.createElement('canvas');
    cv.className = 'rq-3d';
    cv.tabIndex = 0;
    cv.setAttribute('role', 'img');
    const lab = document.createElement('div');
    lab.className = 'rq-rotulos';
    lab.setAttribute('aria-hidden', 'true');
    el.append(cv, lab);
    const v = { el, cv, lab, ctx: cv.getContext('2d'), modelo, copias: Math.max(1, Math.min(MAX_COPIAS, copias)), sel: null, rotulo,
      orb: { yaw: 0.55, pitch: 0.32, dist: 8 }, T: { yaw: 0.55, pitch: 0.32, dist: 8 }, visivel: true };
    v.padrao = vistaPadrao(modelo.atomos);
    v.base = baseDaVista(v.padrao);
    Object.assign(v.orb, v.padrao); Object.assign(v.T, v.padrao);
    v.cv.setAttribute('aria-label', rotulo);
    if (!this.ok) { el.classList.add('rq-sem-3d'); lab.textContent = 'Modelo 3D indisponível: este navegador não oferece WebGL2.'; lab.removeAttribute('aria-hidden'); }
    this.enquadrar(v, true);
    this.eventos(v);
    v.ro = new ResizeObserver(() => this.sujar(v));
    v.ro.observe(el);
    v.io = new IntersectionObserver((e) => { v.visivel = e[0].isIntersecting; if (v.visivel) this.sujar(v); });
    v.io.observe(el);
    this.vistas.add(v);
    this.sujar(v);
    return v;
  }
  remover(v) { if (!v) return; v.ro?.disconnect(); v.io?.disconnect(); v.fim?.(); v.cv.remove(); v.lab.remove(); this.vistas.delete(v); }
  definirCopias(v, n) { v.copias = Math.max(1, Math.min(MAX_COPIAS, n || 1)); this.enquadrar(v, false); this.sujar(v); }
  selecionar(v, sel) { for (const w of this.vistas) if (w !== v && w.sel) { w.sel = null; this.sujar(w); } if (v) { v.sel = sel; this.sujar(v); } }
  opcao(k, val) { this.opcoes[k] = val; this.redesenharTudo(); }
  redesenharTudo() { for (const v of this.vistas) this.sujar(v); }
  enquadrar(v, instantaneo = false) {
    const r = v.modelo.raio, n = v.copias, cols = Math.min(n, 3), rows = Math.ceil(n / 3);
    const s = r * 2 + 0.7;
    const R = Math.max(r, Math.hypot((cols - 1) * s / 2 + r, (rows - 1) * s / 2 + r));
    v.T.dist = Math.max(1.8, R / Math.sin(27.5 * Math.PI / 180) * 0.98);
    v.distPadrao = v.T.dist;
    if (instantaneo) Object.assign(v.orb, v.T);
  }
  centralizar(v) { Object.assign(v.T, { ...v.padrao, dist: v.distPadrao }); this.sujar(v); }
  girar(v, dx, dy) { v.T.yaw -= dx; v.T.pitch = Math.max(-1.45, Math.min(1.45, v.T.pitch + dy)); this.sujar(v); }
  zoom(v, f) { v.T.dist = Math.max(v.distPadrao * 0.3, Math.min(v.distPadrao * 3, v.T.dist * f)); this.sujar(v); }

  eventos(v) {
    const cv = v.cv, ptrs = new Map();
    let arrasto = 0, pinca = 0;
    const down = (e) => { cv.setPointerCapture?.(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); arrasto = 0; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinca = Math.hypot(a[0] - b[0], a[1] - b[1]); } };
    const move = (e) => {
      if (!ptrs.has(e.pointerId)) return;
      const p = ptrs.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1];
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinca) this.zoom(v, pinca / d); pinca = d; arrasto += 10; return; }
      arrasto += Math.abs(dx) + Math.abs(dy);
      this.girar(v, dx * 0.01, dy * 0.01);
    };
    const up = (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size === 0 && arrasto < 6) this.clicar(v, e);
      if (ptrs.size < 2) pinca = 0;
    };
    const roda = (e) => { e.preventDefault(); this.zoom(v, Math.exp(e.deltaY * 0.0012)); };
    const tecla = (e) => {
      const k = e.key, passo = 0.12;
      if (k === 'ArrowLeft') this.girar(v, passo, 0); else if (k === 'ArrowRight') this.girar(v, -passo, 0);
      else if (k === 'ArrowUp') this.girar(v, 0, passo); else if (k === 'ArrowDown') this.girar(v, 0, -passo);
      else if (k === '+' || k === '=') this.zoom(v, 0.88); else if (k === '-' || k === '_') this.zoom(v, 1.14);
      else if (k === '0') this.centralizar(v);
      else if (k === 'Enter' || k === ' ') this.aoEscolher(v, { tipo: 'molecula', copia: 0 });
      else return;
      e.preventDefault();
    };
    const duplo = () => this.centralizar(v);
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', roda, { passive: false }); cv.addEventListener('keydown', tecla); cv.addEventListener('dblclick', duplo);
    v.fim = () => { cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); cv.removeEventListener('wheel', roda); cv.removeEventListener('keydown', tecla); cv.removeEventListener('dblclick', duplo); };
  }

  /* câmera da vista */
  camera(v, w, h) {
    const { yaw, pitch, dist } = v.orb;
    const c = this.cam;
    c.target = [0, 0, 0];
    c.position = [Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist];
    c.aspect = w / h; c.near = 0.1; c.far = 200;
    c.update();
    const fwd = v3.norm(v3.sub(c.target, c.position));
    this.right = v3.norm(v3.cross(fwd, [0, 1, 0]));
    this.up = v3.cross(this.right, fwd);
    this.L1 = v3.norm(v3.add(v3.add(v3.scale(this.right, -0.5), v3.scale(this.up, 0.85)), v3.scale(fwd, -0.55)));
    this.L2 = v3.norm(v3.add(v3.add(v3.scale(this.right, 0.6), v3.scale(this.up, -0.1)), v3.scale(fwd, 0.8)));
    return c;
  }
  /* escolha por raio: átomo (esfera), ligação (distância ao eixo) ou a molécula */
  escolher(v, nx, ny) {
    const w = v.cv.clientWidth, h = v.cv.clientHeight;
    const c = this.camera(v, w, h);
    const ray = c.ray(nx, ny);
    const m = v.modelo, off = deslocamentos(v.copias, m.raio, v.base);
    let best = null, bt = Infinity;
    off.forEach((o, k) => {
      m.atomos.forEach((a, i) => { const t = raySphere(ray, v3.add(a.p, o), a.r); if (t >= 0 && t < bt) { bt = t; best = { tipo: 'atomo', i, copia: k }; } });
      m.ligacoes.forEach((l, i) => {
        if (l.tipo !== 'covalente') return;
        const A = v3.add(m.atomos[l.a].p, o), B = v3.add(m.atomos[l.b].p, o);
        const t = raioSegmento(ray, A, B, 0.16);
        if (t >= 0 && t < bt - 0.05) { bt = t; best = { tipo: 'ligacao', i, copia: k }; }
      });
    });
    if (best) return best;
    const t = raySphere(ray, [0, 0, 0], Math.max(m.raio, v.distPadrao * 0.35));
    return t >= 0 ? { tipo: 'molecula', copia: 0 } : null;
  }
  clicar(v, e) {
    if (!this.ok) return;
    const r = v.cv.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -(((e.clientY - r.top) / r.height) * 2 - 1);
    const s = this.escolher(v, nx, ny);
    this.aoEscolher(v, s || { tipo: 'molecula', copia: 0 });
  }

  sujar(v) { v.sujo = true; if (!this.raf) this.raf = requestAnimationFrame(() => this.quadro()); }
  quadro() {
    this.raf = 0;
    let continuar = false;
    for (const v of this.vistas) {
      if (!v.sujo || !v.visivel) continue;
      const k = reduzido() ? 1 : 0.35;
      for (const q of ['yaw', 'pitch', 'dist']) v.orb[q] += (v.T[q] - v.orb[q]) * k;
      const mexendo = ['yaw', 'pitch', 'dist'].some((q) => Math.abs(v.T[q] - v.orb[q]) > 1e-4 * (q === 'dist' ? v.T.dist : 1));
      if (!mexendo) Object.assign(v.orb, v.T);
      v.sujo = mexendo;
      continuar ||= mexendo;
      this.desenhar(v);
    }
    if (continuar) this.raf = requestAnimationFrame(() => this.quadro());
  }

  desenhar(v) {
    const css = v.el.getBoundingClientRect();
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(css.width * dpr)), h = Math.max(1, Math.round(css.height * dpr));
    if (v.cv.width !== w || v.cv.height !== h) { v.cv.width = w; v.cv.height = h; }
    if (!this.ok || this.perdido) return;
    const gl = this.E.gl;
    if (this.gl.width < w || this.gl.height < h) { this.gl.width = Math.max(this.gl.width, w); this.gl.height = Math.max(this.gl.height, h); }
    const H = this.gl.height;
    gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h);
    gl.clearColor(BG[0], BG[1], BG[2], 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.SCISSOR_TEST);
    const c = this.camera(v, w, h);
    const m = v.modelo, off = deslocamentos(v.copias, m.raio, v.base), sel = v.sel;
    this.esferas.clear(); this.cil.clear();
    const rotulos = [];
    off.forEach((o, k) => {
      const molSel = sel && sel.tipo === 'molecula';
      m.atomos.forEach((a, i) => {
        const hi = (sel?.tipo === 'atomo' && sel.i === i && sel.copia === k) ? 1 : molSel && k === (sel.copia ?? 0) ? 0.35 : 0;
        this.esferas.add(v3.add(a.p, o), a.r, cor(a.z), 0, hi);
        if (this.opcoes.simbolos) rotulos.push({ p: v3.add(a.p, o), t: a.s + (a.carga && m.tipo === 'ionica' && m.ions?.[a.ion]?.atomos.length === 1 ? (a.carga > 0 ? '+' : '−') : ''), r: a.r });
      });
      m.ligacoes.forEach((l, i) => {
        const A = m.atomos[l.a], B = m.atomos[l.b];
        const pa = v3.add(A.p, o), pb = v3.add(B.p, o);
        const hi = sel?.tipo === 'ligacao' && sel.i === i && sel.copia === k ? 1 : 0;
        const d = v3.norm(v3.sub(pb, pa));
        if (l.tipo === 'ionica') {
          // atração iônica: tracejado fino entre as superfícies
          const s = v3.add(pa, v3.scale(d, A.r)), e = v3.sub(pb, v3.scale(d, B.r)), L = v3.len(v3.sub(e, s));
          for (let t = 0.04; t < L - 0.04; t += 0.2) this.cil.add(v3.add(s, v3.scale(d, t)), v3.add(s, v3.scale(d, Math.min(L - 0.04, t + 0.1))), 0.022, [0.78, 0.8, 0.86], [0.78, 0.8, 0.86], hi);
          return;
        }
        const ca = cor(A.z), cb = cor(B.z);
        if (l.ordem === 1) { this.cil.add(pa, pb, 0.085, ca, cb, hi); return; }
        // ligações múltiplas: bastões paralelos no plano de um vizinho
        const viz = m.ligacoes.find((x) => x !== l && x.tipo === 'covalente' && (x.a === l.a || x.b === l.a || x.a === l.b || x.b === l.b));
        let q = perpendicular(d);
        if (viz) { const j = [viz.a, viz.b].find((x) => x !== l.a && x !== l.b); const ref = v3.sub(m.atomos[j].p, A.p); const pr = v3.sub(ref, v3.scale(d, v3.dot(ref, d))); if (v3.len(pr) > 1e-3) q = v3.norm(pr); }
        const offs = l.ordem === 2 ? [-0.07, 0.07] : [-0.12, 0, 0.12];
        for (const f of offs) this.cil.add(v3.add(pa, v3.scale(q, f)), v3.add(pb, v3.scale(q, f)), 0.052, ca, cb, hi);
      });
      if (this.opcoes.pares) for (const par of m.pares) {
        const A = m.atomos[par.a];
        const base = v3.add(v3.add(A.p, o), v3.scale(par.u, A.r + 0.16));
        const q = perpendicular(par.u);
        const pts = par.tipo === 'livre' ? [base] : [v3.add(base, v3.scale(q, 0.075)), v3.sub(base, v3.scale(q, 0.075))];
        for (const p of pts) this.esferas.add(p, 0.045, [0.92, 0.94, 1], 0, 0);
      }
    });
    const common = { uViewProj: c.viewProj, uCam: c.position, uL1: this.L1, uL2: this.L2, uFade: 1, uBg: BG };
    const r = { E: this.E, P: this.P, common, right: this.right, up: this.up };
    this.esferas.draw(r, m4.identity ? m4.identity() : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], { gloss: 0.6 });
    this.cil.draw(common);
    // copia para o canvas do cartão (a origem do WebGL é o canto inferior esquerdo)
    v.ctx.drawImage(this.gl, 0, H - h, w, h, 0, 0, w, h);
    this.rotular(v, c, rotulos);
  }
  rotular(v, c, rotulos) {
    const W = v.cv.clientWidth, Hh = v.cv.clientHeight;
    const pool = v.lab.children;
    let n = 0;
    if (rotulos.length <= 160) for (const r of rotulos) {
      const s = c.project(r.p);
      if (s.behind) continue;
      // não rotula átomos escondidos atrás de outros
      const dir = v3.sub(r.p, c.position), dist = v3.len(dir), ray = { origin: c.position, dir: v3.scale(dir, 1 / dist) };
      if (rotulos.some((o) => o !== r && (() => { const t = raySphere(ray, o.p, o.r * 0.9); return t >= 0 && t < dist - r.r; })())) continue;
      let el = pool[n];
      if (!el) { el = document.createElement('span'); v.lab.append(el); }
      el.textContent = r.t;
      el.style.transform = `translate(${((s.x + 1) / 2 * W).toFixed(1)}px, ${((1 - s.y) / 2 * Hh).toFixed(1)}px) translate(-50%, -50%)`;
      el.style.zIndex = String(1000 - Math.round(s.z * 500));
      el.hidden = false;
      n++;
    }
    for (let i = n; i < pool.length; i++) pool[i].hidden = true;
  }
}

/* menor t ao longo do raio em que ele passa a menos de "raio" do segmento AB (−1 se não passa) */
function raioSegmento(ray, A, B, raio) {
  const u = ray.dir, vv = v3.sub(B, A), w0 = v3.sub(ray.origin, A);
  const a = v3.dot(u, u), b = v3.dot(u, vv), c = v3.dot(vv, vv), d = v3.dot(u, w0), e = v3.dot(vv, w0);
  const D = a * c - b * b;
  if (D < 1e-9) return -1;
  let sc = (b * e - c * d) / D, tc = (a * e - b * d) / D;
  if (tc < 0.15 || tc > 0.85) return -1; // perto dos átomos, vale o átomo
  const p = v3.add(ray.origin, v3.scale(u, sc)), q = v3.add(A, v3.scale(vv, tc));
  return v3.len(v3.sub(p, q)) < raio && sc > 0 ? sc : -1;
}
