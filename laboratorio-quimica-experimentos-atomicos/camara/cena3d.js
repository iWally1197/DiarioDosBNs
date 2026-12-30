/* Câmara de espalhamento — o desenho 3D (motor WebGL2 do site). Só lê o estado de espalhamento.js; não calcula desvios.
   Recupera a vista “Lâmina de ouro” dos Modelos Atômicos (commit 19b3830): átomos esféricos, núcleos, alfas e rastros
   coloridos pelo desvio. Novo: rede tridimensional, prótons e nêutrons visíveis, câmara escura, rastros na placa de vídeo.
   Tudo é instanciado: um desenho para todos os rastros, um para os átomos, um para os brilhos. */
import { raySphere, m4 } from '../../cosmos/engine.js';
import { SphereSet, BillboardSet, hex, COLORS } from '../../laboratorio-quimica-modelos-atomicos/gl.js?v=modelos-20261203-1';
import { packNucleus } from '../../laboratorio-quimica-tabela-periodica/nucleo.js?v=tabela-20261211-1';
import { Malha, Peca, MAT } from '../malha.js?v=atomicos-20261230-1';
import { Espalhamento, ATOMOS, ALVO, X_FONTE, RAIO_FEIXE, R_NUCLEO, anguloDe } from './espalhamento.js?v=atomicos-20261230-1';

const CANTOS = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
/* a cor do rastro diz quanto a partícula já desviou: azul-claro (quase nada), âmbar, vermelho (voltando) */
const COR = `vec3 corDesvio(float a){ vec3 c = mix(vec3(0.42, 0.78, 1.0), vec3(1.0, 0.68, 0.22), smoothstep(0.12, 0.42, a)); return mix(c, vec3(1.0, 0.26, 0.24), smoothstep(1.2, 1.7, a)); }`;

const RASTRO_VS = `in vec2 aCorner; in vec3 iA; in vec3 iB; in vec2 iInfo;
uniform mat4 uViewProj; uniform vec3 uCam; uniform float uT; uniform float uVida; uniform float uPx; uniform float uFoco; uniform float uForca;
out float vS; out vec4 vCol; out float vNucleo; ${COR}
void main(){
  float f = 1.0 - (uT - iInfo.x) / uVida;
  if (f <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 P = mix(iA, iB, aCorner.x * 0.5 + 0.5), W = uCam - P; float D = length(W);
  /* longe do plano de foco o rastro abre e enfraquece: profundidade de campo sem pós-processamento */
  float fora = abs(D - uFoco) / uFoco, larg = uPx * D * (1.25 + 2.2 * smoothstep(0.35, 1.6, fora));
  vec3 lado = cross(iB - iA, W); lado /= max(length(lado), 1e-9);
  vS = aCorner.y; vNucleo = 1.0;
  vCol = vec4(corDesvio(iInfo.y), uForca * mix(0.62, 1.7, smoothstep(0.1, 0.5, iInfo.y)) * pow(f, 1.3) * mix(1.0, 0.42, smoothstep(0.35, 1.6, fora)));
  gl_Position = uViewProj * vec4(P + lado * aCorner.y * larg * 4.0, 1.0);
}`;
const RASTRO_FS = `in float vS; in vec4 vCol; in float vNucleo; uniform float uFade; out vec4 o;
void main(){ float d = vS * vS, nuc = exp(-d * 34.0), halo = exp(-d * 5.0) * (1.0 - d) * 0.2; o = vec4(mix(vCol.rgb, vec3(1.0), nuc * 0.35), vCol.a * (nuc + halo) * uFade); }`;

/* esfera desenhada num quadrado (impostor): 197 núcleons por núcleo sem malha pesada */
const NUCLEON_VS = `in vec2 aCorner; in vec3 iPos; in float iTipo; uniform mat4 uViewProj; uniform vec3 uRight; uniform vec3 uUp; uniform vec3 uCentro; uniform float uEscala; uniform float uRaio;
out vec2 vC; out vec3 vP; out float vTipo; out float vProf;
void main(){ vC = aCorner; vTipo = iTipo; vP = uCentro + iPos * uEscala; vProf = length(iPos); gl_Position = uViewProj * vec4(vP + (uRight * aCorner.x + uUp * aCorner.y) * uRaio, 1.0); }`;
const NUCLEON_FS = `in vec2 vC; in vec3 vP; in float vTipo; in float vProf; uniform mat4 uViewProj; uniform vec3 uRight; uniform vec3 uUp; uniform vec3 uL1; uniform float uRaio; uniform float uFade; uniform float uAlfa; out vec4 o;
void main(){
  float d = dot(vC, vC); if (d > 1.0) discard; float z = sqrt(1.0 - d); vec3 F = cross(uRight, uUp), N = uRight * vC.x + uUp * vC.y + F * z;
  vec4 q = uViewProj * vec4(vP + N * uRaio, 1.0); gl_FragDepth = clamp(q.z / q.w * 0.5 + 0.5, 0.0, 1.0);
  vec3 base = vTipo > 0.5 ? vec3(0.34, 0.40, 0.50) : vec3(0.78, 0.20, 0.12); if (uAlfa > 0.5) base = vTipo > 0.5 ? vec3(0.55, 0.72, 0.85) : vec3(0.95, 0.75, 0.45);
  float luz = max((dot(N, uL1) + 0.35) / 1.35, 0.0), brilho = pow(max(dot(N, normalize(uL1 + F)), 0.0), 48.0), borda = pow(1.0 - z, 3.0);
  vec3 c = base * (0.16 + 1.05 * luz) * (0.55 + 0.45 * z) + vec3(0.32) * brilho + base * borda * 0.5 + base * uAlfa * 0.7;
  o = vec4(pow(c, vec3(1.0 / 2.2)) * uFade, 1.0); }`;

/* região externa do átomo: só uma borda tênue. No átomo de Thomson, a carga espalhada preenche a esfera */
const ATOMO_VS = `in vec2 aCorner; in vec3 iPos; uniform mat4 uViewProj; uniform vec3 uCam; uniform float uFoco; out vec2 vC; out float vA;
void main(){ vec3 F = uCam - iPos; float D = length(F); F /= D; vec3 R = normalize(cross(vec3(0.0, 1.0, 0.0), F)), U = cross(F, R); vC = aCorner;
  vA = D < 1.02 ? 0.0 : mix(1.0, 0.45, smoothstep(0.1, 0.7, (D - uFoco) / uFoco)) * smoothstep(1.0, 1.6, D);
  /* contorno aparente da esfera de raio 1 vista à distância D */
  float s = 1.0 / sqrt(max(1.0 - 1.0 / (D * D), 0.04)); gl_Position = uViewProj * vec4(iPos + (R * aCorner.x + U * aCorner.y) * s, 1.0); }`;
const ATOMO_FS = `in vec2 vC; in float vA; uniform float uThomson; uniform float uFade; out vec4 o;
void main(){ float r = length(vC); if (r > 1.0) discard; float fim = 1.0 - smoothstep(0.985, 1.0, r), borda = pow(r, 9.0) * 0.17 * fim, dentro = sqrt(1.0 - r * r);
  vec3 c = mix(vec3(0.38, 0.56, 0.95), vec3(1.0, 0.45, 0.28), uThomson); o = vec4(c, (borda + mix(0.012, 0.13, uThomson) * dentro) * vA * uFade); }`;

const progs = new WeakMap();
function programas(E) { if (!progs.has(E)) progs.set(E, { rastro: E.program(RASTRO_VS, RASTRO_FS), nucleon: E.program(NUCLEON_VS, NUCLEON_FS), atomo: E.program(ATOMO_VS, ATOMO_FS) }); return progs.get(E); }

/** Trechos de trajetória guardados na placa de vídeo. Cada um nasce com a hora e some sozinho no sombreador; aqui só se escrevem os novos. */
class Rastros {
  constructor(E, max) {
    this.E = E; this.max = max; this.i = 0; this.n = 0; this.novos = [];
    this.geo = E.geometry({ attributes: { aCorner: { data: CANTOS, size: 2 }, iA: { data: new Float32Array(max * 3), size: 3, divisor: 1 }, iB: { data: new Float32Array(max * 3), size: 3, divisor: 1 }, iInfo: { data: new Float32Array(max * 2), size: 2, divisor: 1 } }, mode: E.gl.TRIANGLE_STRIP, count: 4 });
  }
  add(a, b, t, ang) { this.novos.push(a[0], a[1], a[2], b[0], b[1], b[2], t, ang); }
  enviar() {
    const m = Math.min(this.novos.length / 8, this.max); if (!m) return; const gl = this.E.gl, ini = this.novos.length / 8 - m; let feito = 0;
    while (feito < m) {
      const k = Math.min(m - feito, this.max - this.i), A = new Float32Array(k * 3), B = new Float32Array(k * 3), I = new Float32Array(k * 2);
      for (let j = 0; j < k; j++) { const o = (ini + feito + j) * 8, v = this.novos; A.set([v[o], v[o + 1], v[o + 2]], j * 3); B.set([v[o + 3], v[o + 4], v[o + 5]], j * 3); I.set([v[o + 6], v[o + 7]], j * 2); }
      for (const [n, d, s] of [['iA', A, 3], ['iB', B, 3], ['iInfo', I, 2]]) { gl.bindBuffer(gl.ARRAY_BUFFER, this.geo.buffers[n].buf); gl.bufferSubData(gl.ARRAY_BUFFER, this.i * s * 4, d); }
      this.i = (this.i + k) % this.max; this.n = Math.min(this.max, this.n + k); feito += k;
    }
    this.novos.length = 0;
  }
  limpar() { this.i = this.n = 0; this.novos.length = 0; }
  draw(P, u) { this.enviar(); if (this.n) this.E.draw(this.geo, P, u, { blend: 'add', depthWrite: false, cull: 'none', instances: this.n }); }
  release() { this.E.release(this.geo); }
}

const mistura = (a, b, k) => a + (b - a) * k;
const POSES = { lamina: { alvo: [-2.7, -0.3, 0], yaw: -0.4, pitch: 0.24, raio: 6.6, largura: 8.6 }, nucleo: { alvo: ATOMOS[ALVO], yaw: -0.3, pitch: 0.42, raio: 0.33, largura: 0.3 } };
export const RITMO = { lamina: 1, nucleo: 0.1 };           // de perto, o tempo passa mais devagar
export const PASSOS_APROX = { min: 0.5, max: 8 };

export function criarCamara(cena, avisar = () => {}) {
  const E = cena.E, P = programas(E), sim = new Espalhamento(), pack = packNucleus(79, 118, 1), small = cena.small;
  const s = { modo: 'lamina', ritmo: 1, trajetorias: true, persistencia: 7, seguir: null, voo: null };
  const rastros = new Rastros(E, small ? 30000 : 60000), pontas = new Rastros(E, 720), brilhos = new BillboardSet(E, 2200), longe = new SphereSet(E, 80, 'mid');
  sim.rastro = (a, b, t, ang) => rastros.add(a, b, t, ang);
  const tipos = Float32Array.from(pack.kinds), geoNucleo = E.geometry({ attributes: { aCorner: { data: CANTOS, size: 2 }, iPos: { data: Float32Array.from(pack.pos), size: 3, divisor: 1 }, iTipo: { data: tipos, size: 1, divisor: 1 } }, mode: E.gl.TRIANGLE_STRIP, count: 4 });
  const posAlfas = new Float32Array(120 * 12), tipoAlfas = Float32Array.from({ length: 480 }, (_, i) => i % 2), geoAlfa = E.geometry({ attributes: { aCorner: { data: CANTOS, size: 2 }, iPos: { data: posAlfas, size: 3, divisor: 1 }, iTipo: { data: tipoAlfas, size: 1, divisor: 1 } }, mode: E.gl.TRIANGLE_STRIP, count: 4 });
  const geoAtomo = E.geometry({ attributes: { aCorner: { data: CANTOS, size: 2 }, iPos: { data: Float32Array.from(ATOMOS.flat()), size: 3, divisor: 1 } }, mode: E.gl.TRIANGLE_STRIP, count: 4 });
  /* fonte: bloco de chumbo com a abertura do tamanho do feixe */
  const m = new Malha(), R = RAIO_FEIXE + 0.25; m.cilindro([X_FONTE - 1.7, 0, 0], [X_FONTE - 0.25, 0, 0], R + 0.35, hex('#23272e'), MAT.chumbo, { seg: 56 }); m.cilindro([X_FONTE - 0.25, 0, 0], [X_FONTE, 0, 0], R + 0.35, hex('#2f343c'), MAT.metal, { seg: 56, tampas: false }); m.toro([X_FONTE, 0, 0], [1, 0, 0], R + 0.35, 0.09, hex('#59616d'), MAT.metal, { seg: 64, lados: 10 });
  const fonte = new Peca(E, { solido: m });
  const TETRA = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((v) => v.map((x) => x * 0.0042));

  /* ---------- câmera ---------- */
  const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches || /a11y-(motion-(reduced|minimal)|stimulation-minimal)/.test(document.body.className);
  function pose(modo) { const p = POSES[modo], alt = cena.canvas.clientHeight || 1, asp = (cena.canvas.clientWidth || 1) / alt, vf = cena.camera.fov, hf = 2 * Math.atan(Math.tan(vf / 2) * asp); return { ...p, dist: Math.max(p.raio / Math.sin(vf / 2) * 0.95, p.largura / Math.tan(hf / 2) + (modo === 'lamina' ? 3 : 0)) }; }
  function voar(p, dur = 1.9) { s.seguir = null; cena.vyaw = cena.vpitch = 0; const de = { alvo: cena.target.slice(), dist: cena.dist, yaw: cena.yaw, pitch: cena.pitch }; de.yaw = p.yaw + ((de.yaw - p.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; s.voo = { de, para: p, t: calmo() ? 1 : 0, dur }; cena.kick(); }
  function andarCamera(dt) {
    const v = s.voo; if (!v) return false; v.t = Math.min(1, v.t + dt / v.dur); const k = v.t * v.t * v.t * (v.t * (v.t * 6 - 15) + 10), { de, para } = v;
    cena.dist = Math.exp(mistura(Math.log(de.dist), Math.log(para.dist), k)); cena.yaw = mistura(de.yaw, para.yaw, k); cena.pitch = mistura(de.pitch, para.pitch, k);
    /* perto do fim a escala é pequena: o alvo chega antes, para o núcleo não escapar do quadro */
    const ka = para.dist < de.dist ? 1 - (1 - k) ** 3 : k ** 3; cena.target = de.alvo.map((x, i) => mistura(x, para.alvo[i], ka)); if (v.t >= 1) { s.voo = null; avisar(); } return true;
  }

  const api = {
    sim, escuro: true, podeMover: true,
    radius: () => POSES[s.modo].raio, alvo: () => POSES[s.modo].alvo.slice(), view: () => POSES[s.modo], limites: () => [-1.45, 1.45], minDist: () => 0.12,
    enquadrar: () => pose(s.modo).dist,
    maxDist: () => pose('lamina').dist * 2.4,
    interromper() { s.voo = null; }, soltar() { s.voo = null; s.seguir = null; },
    aproximacao: () => pose(s.modo).dist / cena.dist,
    set(k, v) {
      if (k === 'modo') { if (v === s.modo) return; s.modo = v; sim.alvo = v === 'nucleo' ? ALVO : -1; if (v === 'nucleo') cena.onEvent({ type: 'passo', chave: 'ampliar' }); voar(pose(v), 2.2); }
      else if (k === 'energia') sim.E = v; else if (k === 'taxa') sim.taxa = v;
      else if (k === 'limite') { sim.limite = v; api.action('reiniciar'); } else if (k === 'trajetorias') s.trajetorias = v; else if (k === 'persistencia') s.persistencia = v;
      else if (k === 'aproximacao') { s.voo = null; cena.dist = pose(s.modo).dist / v; }
      else if (k === 'atomo') { sim.thomson = v === 'thomson'; api.action('reiniciar'); }
      avisar();
    },
    action(n) { if (n === 'reiniciar') { sim.zerar(); rastros.limpar(); s.seguir = null; } if (n === 'centralizar') voar(pose(s.modo), 1.2); avisar(); },
    update(sdt, dt) {
      const camera = andarCamera(dt), r0 = s.ritmo; s.ritmo += (RITMO[s.modo] - s.ritmo) * (calmo() ? 1 : 1 - Math.exp(-dt * 3.2)); if (Math.abs(s.ritmo - RITMO[s.modo]) < 1e-3) s.ritmo = RITMO[s.modo];
      if (sdt > 0) { const v0 = sim.contagem.volta; sim.avancar(sdt * s.ritmo); if (sim.contagem.volta > v0) cena.onEvent({ type: 'passo', chave: 'volta' }); }
      if (s.seguir) { if (!sim.alfas.includes(s.seguir)) s.seguir = null; else { const k = 1 - Math.exp(-dt * 7); cena.target = cena.target.map((x, i) => mistura(x, s.seguir.p[i], k)); } }
      return camera || sdt > 0 || s.ritmo !== r0;
    },
    draw(r) {
      const pxUn = 2 * Math.tan(cena.camera.fov / 2) / Math.max(1, cena.canvas.clientHeight), foco = Math.max(0.05, r.dist), id = m4.identity(), D = (p) => Math.hypot(r.camPos[0] - p[0], r.camPos[1] - p[1], r.camPos[2] - p[2]);
      const u = { ...r.common, uRight: r.right, uUp: r.up, uFoco: foco }, rn = R_NUCLEO / pack.radius;
      fonte.solido(r, id); brilhos.clear(); longe.clear();
      if (!sim.thomson) for (const c of ATOMOS) {
        const d = D(c); if (rn / (d * pxUn) > 0.8) E.draw(geoNucleo, P.nucleon, { ...u, uCentro: c, uEscala: rn, uRaio: rn * 1.04, uAlfa: 0 }, { cull: 'none', instances: pack.count });
        else longe.add(c, Math.max(R_NUCLEO, d * pxUn * 3), hex(COLORS.gold), 0.25, cena.selected === 'nucleo' ? 1 : 0);
        brilhos.add(c, Math.max(R_NUCLEO * 2.6, d * pxUn * 11), [1, 0.62, 0.3, d < 3 ? 0.16 : 0.3], 0);
      }
      longe.draw(r, id, { gloss: 0.5 });
      let na = 0; const raioA = 0.0056;
      for (const a of sim.alfas) { if (na >= 120) break; if (raioA / (D(a.p) * pxUn) < 0.8) continue; for (let j = 0; j < 4; j++) posAlfas.set([a.p[0] + TETRA[j][0], a.p[1] + TETRA[j][1], a.p[2] + TETRA[j][2]], (na * 4 + j) * 3); na++; }
      if (na) { const gl = E.gl; gl.bindBuffer(gl.ARRAY_BUFFER, geoAlfa.buffers.iPos.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, posAlfas.subarray(0, na * 12)); E.draw(geoAlfa, P.nucleon, { ...u, uCentro: [0, 0, 0], uEscala: 1, uRaio: raioA, uAlfa: 1 }, { cull: 'none', instances: na * 4 }); }
      E.draw(geoAtomo, P.atomo, { ...u, uThomson: sim.thomson ? 1 : 0 }, { blend: 'add', depthWrite: false, cull: 'none', instances: ATOMOS.length });
      if (s.trajetorias) {
        const vida = s.persistencia * s.ritmo, ur = { ...u, uT: sim.t, uVida: Math.max(vida, 1e-3), uPx: pxUn, uForca: s.modo === 'nucleo' ? 0.62 : 0.46 }; rastros.draw(P.rastro, ur);
        pontas.limpar(); for (const a of sim.alfas) pontas.add(a.ult, a.p, sim.t, anguloDe(a)); pontas.draw(P.rastro, ur);
      } else rastros.enviar();
      for (const a of sim.alfas) {
        const d = D(a.p), ang = anguloDe(a), nasce = Math.min(1, a.vida / (0.4 * s.ritmo)), c = ang < 0.2 ? [0.55, 0.86, 1] : ang < 1.5 ? [1, 0.74, 0.32] : [1, 0.36, 0.32], sel = a === s.seguir ? 1.6 : 1;
        brilhos.add(a.p, Math.max(0.03, d * pxUn * 11) * sel, [...c, 0.75 * nasce], 0); brilhos.add(a.p, Math.max(d < 3 ? 0.006 : 0.012, d * pxUn * 3.2), [1, 1, 1, nasce], 0);
      }
      const luz = sim.emitidas < sim.limite && sim.alvo < 0 ? 0.3 : 0.12; brilhos.add([X_FONTE + 0.02, 0, 0], RAIO_FEIXE * 1.7, [0.3, 0.6, 1, luz], 0);
      brilhos.draw(r, id);
    },
    pick(ctx) {
      const tol = 0.012 * ctx.dist; let best = null;
      for (const a of sim.alfas) { const t = raySphere(ctx.ray, a.p, Math.max(0.02, tol)); if (t >= 0 && (!best || t < best.t)) best = { t, part: 'alfa', alfa: a }; }
      if (!best && !sim.thomson) for (const c of ATOMOS) { const t = raySphere(ctx.ray, c, Math.max(R_NUCLEO, tol)); if (t >= 0 && (!best || t < best.t)) best = { t, part: 'nucleo' }; }
      if (!best && raySphere(ctx.ray, [X_FONTE - 0.9, 0, 0], R) >= 0) best = { part: 'fonte' }; return best;
    },
    /** Clique numa partícula: a câmera a acompanha até ela sair de cena. */
    escolher(h) { s.voo = null; s.seguir = h?.alfa || null; cena.kick(); },
    labels: () => [],
    estado: () => ({ vista: 'lamina', modo: s.modo, energia: sim.E, taxa: sim.taxa, limite: sim.limite, emitidas: sim.emitidas, voando: Boolean(s.voo), contagem: { ...sim.contagem }, alfas: sim.alfas.length, trajetorias: s.trajetorias, persistencia: s.persistencia, atomo: sim.thomson ? 'thomson' : 'rutherford', seguindo: Boolean(s.seguir), ritmo: s.ritmo, trechos: rastros.n, aproximacao: api.aproximacao(), terminou: sim.terminou }),
    dispose() { rastros.release(); pontas.release(); brilhos.release(); longe.release(); fonte.release(); for (const g of [geoNucleo, geoAlfa, geoAtomo]) E.release(g); }
  };
  return api;
}
