/* Diário dos BNs — Laboratório Digital 3D: a cena.
   Estrutura científica (crepúsculo) → portas → salão do laboratório com bancadas de Física e Química,
   hologramas, moléculas, circuitos e simulações. Tudo é geometria 3D real, desenhada em WebGL2. */
import { m4, v3, rng, sphereGeometry } from '../cosmos/engine.js';
import * as G from './geometry.js';
import * as S from './shaders.js';

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/* ---------------- Locais de interesse (a câmera se orienta por eles) ---------------- */
export const PLACES = {
  door: [0, 5.5, 0],
  atom: [0, 5.4, -19],
  magnet: [-11.2, 3.5, -31.7], spring: [-11.2, 5.0, -34.6], cradle: [-11.2, 4.4, -38.2], tesla: [-11.2, 5.0, -41.8], prism: [-11.2, 3.5, -45.3],
  rack: [11.2, 3.6, -31.8], flask: [11.2, 3.5, -35.2], still: [11.2, 4.2, -38.8], molecule: [11.2, 5.3, -43.2],
  periodic: [16.6, 7.4, -38], equations: [-16.6, 8.2, -20],
  waves: [0, 4.5, -57], lorenz: [-7.2, 5.0, -60.5], scope: [10.6, 7.8, -69.2], circuit: [-10.6, 7.8, -69.2], portal: [0, 5.8, -69.6]
};

/* cores de moléculas (CPK) e geometria em ångströns */
const CPK = { H: [0.95, 0.97, 1.0], C: [0.22, 0.24, 0.27], O: [1.0, 0.18, 0.15] };
const MOLECULES = {
  h2o: { name: 'Água', formula: 'H₂O', atoms: [['O', 0, 0, 0], ['H', 0.76, 0.59, 0], ['H', -0.76, 0.59, 0]], bonds: [[0, 1], [0, 2]], scale: 1.45,
    facts: ['Molécula polar: ângulo de 104,5° entre as ligações O–H', 'Pontes de hidrogênio explicam o alto ponto de ebulição (100 °C)', 'Cobre cerca de 71% da superfície da Terra'],
    body: 'O oxigênio atrai mais os elétrons e fica levemente negativo; os hidrogênios ficam positivos. Essa polaridade faz da água o solvente universal.' },
  co2: { name: 'Dióxido de carbono', formula: 'CO₂', atoms: [['C', 0, 0, 0], ['O', 1.16, 0, 0], ['O', -1.16, 0, 0]], bonds: [[0, 1], [0, 2]], scale: 1.45,
    facts: ['Molécula linear (180°) e apolar, apesar das ligações polares', 'Ligações duplas C=O', 'Gás de efeito estufa: absorve radiação infravermelha'],
    body: 'As duas ligações C=O se opõem e seus dipolos se cancelam. A molécula vibra em modos que absorvem infravermelho, por isso retém calor na atmosfera.' },
  ch4: { name: 'Metano', formula: 'CH₄', atoms: [['C', 0, 0, 0], ['H', 0.63, 0.63, 0.63], ['H', 0.63, -0.63, -0.63], ['H', -0.63, 0.63, -0.63], ['H', -0.63, -0.63, 0.63]], bonds: [[0, 1], [0, 2], [0, 3], [0, 4]], scale: 1.6,
    facts: ['Geometria tetraédrica: ângulos de 109,5°', 'Hibridização sp³ do carbono', 'Principal componente do gás natural'],
    body: 'Os quatro pares de elétrons se repelem ao máximo e apontam para os vértices de um tetraedro, a forma que minimiza a repulsão.' },
  c6h6: { name: 'Benzeno', formula: 'C₆H₆', atoms: (() => { const a = []; for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; a.push(['C', Math.cos(t) * 1.4, 0, Math.sin(t) * 1.4]); } for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; a.push(['H', Math.cos(t) * 2.48, 0, Math.sin(t) * 2.48]); } return a; })(),
    bonds: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]], scale: 0.85,
    facts: ['Anel planar com 6 carbonos e elétrons π deslocalizados', 'Todas as ligações C–C têm o mesmo comprimento (1,40 Å)', 'Modelo clássico de aromaticidade'],
    body: 'Os seis elétrons π não ficam presos a uma ligação: formam uma nuvem sobre e sob o anel, o que dá ao benzeno sua estabilidade especial.' }
};

/* pH → cor do indicador de repolho roxo */
const PH_STOPS = [[1, [1.0, 0.12, 0.18]], [3, [1.0, 0.28, 0.48]], [5, [0.66, 0.24, 0.82]], [7, [0.42, 0.30, 0.95]], [9, [0.20, 0.55, 1.0]], [11, [0.10, 0.85, 0.68]], [13, [0.85, 0.92, 0.20]]];
function phColor(ph) {
  for (let i = 0; i < PH_STOPS.length - 1; i++) { const [a, ca] = PH_STOPS[i], [b, cb] = PH_STOPS[i + 1]; if (ph <= b) return mix3(ca, cb, clamp((ph - a) / (b - a), 0, 1)); }
  return PH_STOPS[PH_STOPS.length - 1][1];
}

/* ---------------- Utilitários de matriz ---------------- */
function modelBetween(A, B, width, mode) { // quadrado entre A e B: mode 0 = horizontal, 1 = vertical (feixes cruzados)
  const d = v3.sub(B, A), L = v3.len(d) || 1e-3, dir = v3.scale(d, 1 / L);
  let side = v3.cross(dir, [0, 1, 0]); if (v3.len(side) < 1e-3) side = [1, 0, 0]; side = v3.norm(side);
  const up = v3.cross(side, dir);
  const wAxis = mode === 0 ? side : up, nAxis = mode === 0 ? up : side;
  const mid = v3.scale(v3.add(A, B), 0.5);
  return new Float32Array([dir[0] * L, dir[1] * L, dir[2] * L, 0, wAxis[0] * width, wAxis[1] * width, wAxis[2] * width, 0, nAxis[0], nAxis[1], nAxis[2], 0, mid[0], mid[1], mid[2], 1]);
}
function modelAlongY(A, B, radius) { // cilindro unitário (altura 1, raio 1) esticado de A a B
  const d = v3.sub(B, A), L = v3.len(d) || 1e-3, dir = v3.scale(d, 1 / L);
  let p = v3.cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]); p = v3.norm(p);
  const q = v3.cross(dir, p); const mid = v3.scale(v3.add(A, B), 0.5);
  return new Float32Array([p[0] * radius, p[1] * radius, p[2] * radius, 0, dir[0] * L, dir[1] * L, dir[2] * L, 0, q[0] * radius, q[1] * radius, q[2] * radius, 0, mid[0], mid[1], mid[2], 1]);
}

const DEF = { color: [0.8, 0.8, 0.8], color2: [0, 0, 0], emit: [0, 0, 0], metal: 0, rough: 0.6, alpha: 1, pat: 0, ps: 1, glass: 0, zone: 1 };
const BRASS = { color: [0.82, 0.60, 0.27], metal: 1, rough: 0.3, pat: 3 };
const DARK = { color: [0.05, 0.055, 0.065], metal: 0.3, rough: 0.3 };
const GLASS = (zone = 1, a = 0.1) => ({ color: [0.7, 0.9, 1.0], glass: 1, alpha: a, rough: 0.05, zone });

export class World {
  constructor(engine, quality) {
    this.engine = engine; this.gl = engine.gl; this.q = quality;
    this.params = { pend: 0.9, tesla: 0.6, prism: 0, ph: 7, mol: 'h2o', waveSep: 0.45, waveFreq: 1.0, atom: 1 };
    this.highlight = {}; this.items = []; this.lights = []; this.textures = []; this.labels = [];
    this.atomLevel = 1; this.molBlend = 1; this.liquidColor = phColor(7); this.time = 0;
    const e = engine;
    const P = this.p = {
      mesh: e.program(S.mesh.vs, S.mesh.fs), holo: e.program(S.holo.vs, S.holo.fs), beam: e.program(S.beam.vs, S.beam.fs),
      particles: e.program(S.particles.vs, S.particles.fs), label: e.program(S.label.vs, S.label.fs), screen: e.program(S.screen.vs, S.screen.fs),
      sky: e.program(S.sky.vs, S.sky.fs), wave: e.program(S.wave.vs, S.holo.fs)
    };
    this.g = {
      box: G.boxGeo(e), plane: G.planeGeo(e), sphere: G.sphereGeo(e, 32, 20), cyl: G.cylinderGeo(e, 28), prism: G.prismGeo(e), grid: G.gridGeo(e, this.q.grid || 80)
    };
    this.U = { uViewProj: null, uCam: [0, 0, 0], uTime: 0, uNL: 0, uLP: new Float32Array(32), uLC: new Float32Array(24), uFocal: 800 };
    this.buildExterior(); this.buildHall(); this.buildPhysics(); this.buildChemistry(); this.buildControl(); this.buildFx();
    this.buildLabels();
    this.opaque = this.items.filter((i) => i.pass === 'opaque'); this.glass = this.items.filter((i) => i.pass === 'glass'); this.add = this.items.filter((i) => i.pass === 'add');
  }

  /* ---------- criação de itens ---------- */
  place(it, pos, rot = [0, 0, 0], scale = 1) {
    it.s3 = Array.isArray(scale) ? scale : [scale, scale, scale];
    it.model = m4.compose(pos, rot[0], rot[1], it.s3, rot[2]);
    it.center = pos;
  }
  mesh(geo, mat, pos, rot, scale, o = {}) {
    const m = { ...DEF, ...mat };
    const it = { kind: 'mesh', geo, mat: m, pass: m.glass || o.blend ? 'glass' : 'opaque', where: o.where || 'in', radius: o.radius ?? 4, maxDist: o.maxDist ?? 160, pick: o.pick };
    this.place(it, pos, rot, scale); this.items.push(it); return it;
  }
  holo(geo, color, pos, rot, scale, o = {}) {
    const it = { kind: 'holo', geo, color, i: o.i ?? 1, grid: o.grid || [24, 12], pass: 'add', where: o.where || 'in', radius: o.radius ?? 4, maxDist: o.maxDist ?? 120, pick: o.pick, prog: o.prog };
    this.place(it, pos, rot, scale); this.items.push(it); return it;
  }
  beam(A, B, width, color, intensity, o = {}) {
    const items = [];
    for (const mode of (o.cross === false ? [0] : [0, 1])) {
      const it = { kind: 'beam', geo: this.g.plane, color, i: intensity, shaft: o.shaft ? 1 : 0, soft: o.soft ?? 5, pass: 'add', where: o.where || 'in', radius: o.radius ?? 20, maxDist: o.maxDist ?? 220 };
      it.model = modelBetween(A, B, width, mode); it.center = v3.scale(v3.add(A, B), 0.5); it.s3 = [1, 1, 1];
      this.items.push(it); items.push(it);
    }
    return items;
  }
  screen(mode, pos, rot, size, o = {}) {
    const it = { kind: 'screen', geo: this.g.plane, mode, tex: o.tex, i: o.i ?? 1, color: o.color || [1, 1, 1], aspect: o.aspect || [1, 400], pass: mode === 3 ? 'add' : mode === 4 ? 'glass' : 'opaque', where: o.where || 'in', radius: o.radius ?? 10, maxDist: o.maxDist ?? 140, pick: o.pick };
    this.place(it, pos, rot, [size[0], size[1], 1]); this.items.push(it); return it;
  }
  part(geo, mode, o) {
    const it = { kind: 'part', geo, mode, a: o.a || [0, 0, 0], b: o.b || [0, 0, 0], p: o.p || [1, 1, 1, 0], color: o.color || [1, 1, 1], amt: o.amt ?? 1, count: geo.count, pass: 'add', where: o.where || 'in', radius: o.radius ?? 10, maxDist: o.maxDist ?? 120, pick: o.pick, scalable: o.scalable !== false };
    it.center = o.a || o.center || [0, 0, 0]; this.items.push(it); return it;
  }
  light(pos, radius, color, o = {}) { const l = { pos, r: radius, color, zone: o.zone || 'in', flicker: o.flicker || 0, seed: Math.random() * 100, on: 1 }; this.lights.push(l); return l; }

  /* ===================== EXTERIOR: a estrutura científica ===================== */
  buildExterior() {
    const g = this.g, O = { where: 'out', maxDist: 700 };
    const brick = { color: [0.52, 0.27, 0.19], pat: 4, zone: 0 }, stone = { color: [0.62, 0.55, 0.45], rough: 0.85, zone: 0 };
    const brass = { ...BRASS, zone: 0 };
    // chão digital + caminho de ladrilhos
    this.mesh(g.box, { color: [0.025, 0.028, 0.05], color2: [0.10, 0.62, 1.0], pat: 6, ps: 6, zone: 0 }, [0, -0.3, 0], [0, 0, 0], [4200, 0.4, 4200], { ...O, radius: 3000, maxDist: 4000 });
    this.mesh(g.box, { color: [0.50, 0.46, 0.40], color2: [0.07, 0.11, 0.15], pat: 2, ps: 1.7, zone: 0, rough: 0.5 }, [0, -0.04, 64], [0, 0, 0], [9, 0.12, 128], { ...O, radius: 70, maxDist: 400 });
    // fachada: pilares com janelas, verga, cornija
    this.mesh(g.box, { ...brick, pat: 8 }, [-11.25, 8.5, -0.6], [0, 0, 0], [12.5, 17, 1.2], { ...O, radius: 14, maxDist: 420 });
    this.mesh(g.box, { ...brick, pat: 8 }, [11.25, 8.5, -0.6], [0, 0, 0], [12.5, 17, 1.2], { ...O, radius: 14, maxDist: 420 });
    this.mesh(g.box, brick, [0, 14, -0.6], [0, 0, 0], [10, 6, 1.2], { ...O, radius: 8, maxDist: 420 });
    this.mesh(g.box, stone, [0, 17.3, 0.1], [0, 0, 0], [37, 0.7, 2.0], { ...O, radius: 20, maxDist: 420 });
    this.mesh(g.box, stone, [0, 11.2, 0.35], [0, 0, 0], [11.4, 0.45, 1.7], { ...O, radius: 8, maxDist: 300 });
    // alas laterais e telhados
    for (const s of [-1, 1]) {
      this.mesh(g.box, { ...brick, pat: 8 }, [s * 25, 5.5, -11], [0, 0, 0], [14.8, 11, 22], { ...O, radius: 16, maxDist: 420 });
      this.mesh(g.box, stone, [s * 25, 11.3, -11], [0, 0, 0], [15.6, 0.6, 23], { ...O, radius: 16, maxDist: 420 });
      this.mesh(g.box, { ...brick }, [s * 17.9, 6.5, -36.5], [0, 0, 0], [0.8, 13, 71], { ...O, radius: 40, maxDist: 420 });
    }
    this.mesh(g.box, brick, [0, 6.5, -72.2], [0, 0, 0], [37, 13, 0.8], { ...O, radius: 20, maxDist: 420 });
    // telhado em abóbada de cobre
    this.vaultOuter = this.mesh(this.archGeo(18.3, 10.6, 72.5, 36), { color: [0.2, 0.4, 0.35], pat: 14, zone: 0 }, [0, 8, 0], [0, 0, 0], 1, { ...O, radius: 40, maxDist: 520 });
    // tambor e cúpula de vidro
    this.mesh(g.cyl, { ...stone, pat: 4, color: [0.48, 0.30, 0.22] }, [0, 16.5, -14], [0, 0, 0], [11.2, 6, 11.2], { ...O, radius: 12, maxDist: 520 });
    this.mesh(g.cyl, { ...brass, rough: 0.35 }, [0, 19.6, -14], [0, 0, 0], [11.6, 0.4, 11.6], { ...O, radius: 12, maxDist: 520 });
    const dome = this.mesh(g.sphere, { color: [0.45, 0.8, 0.9], pat: 7, glass: 1, alpha: 0.16, zone: 0, rough: 0.1 }, [0, 19.5, -14], [0, 0, 0], 11, { ...O, radius: 12, maxDist: 520 });
    dome.dome = true;
    // esfera armilar dentro da cúpula
    this.arm = [];
    for (let i = 0; i < 3; i++) {
      const it = this.mesh(this.torus('xz', 1, 0.022, 72, 8), { ...brass, pat: 0, rough: 0.25 }, [0, 24.5, -14], [i * 0.9, i * 0.6, i * 0.5], 6.6 - i * 1.2, { ...O, radius: 8, maxDist: 400 });
      it.spin = [0.18 + i * 0.07, 0.11 - i * 0.04, 0.09 + i * 0.05]; this.arm.push(it);
    }
    this.mesh(g.sphere, { color: [0.7, 0.9, 1.0], emit: [1.4, 2.4, 3.6], zone: 0, rough: 0.3 }, [0, 24.5, -14], [0, 0, 0], 1.25, { ...O, radius: 3, maxDist: 600 });
    this.light([0, 24.5, -14], 40, [0.5, 0.9, 1.0].map((c) => c * 340), { zone: 'out', flicker: 0.1 });
    // coluna, mastro e farol no topo
    this.mesh(g.cyl, { ...brass }, [0, 32.8, -14], [0, 0, 0], [0.22, 5.2, 0.22], { ...O, radius: 4, maxDist: 600 });
    this.mesh(g.sphere, { color: [1, 1, 1], emit: [3.2, 3.8, 4.4], zone: 0 }, [0, 35.6, -14], [0, 0, 0], 0.6, { ...O, radius: 3, maxDist: 900 });
    this.beam([0, 35.6, -14], [0, 150, -14], 3.2, [0.55, 0.85, 1.0], 0.5, { where: 'out', soft: 3, maxDist: 900, radius: 80 });
    // torres com bobinas, topo luminoso e arcos entre elas
    for (const s of [-1, 1]) {
      const x = s * 21.5;
      this.mesh(G.latheGeo(this.engine, [[2.9, 0], [2.9, 0.7], [2.5, 0.7], [2.5, 22], [3.2, 22], [3.2, 23.4], [2.7, 23.4]], 36), { ...brick }, [x, 0, 3.6], [0, 0, 0], 1, { ...O, radius: 12, maxDist: 520 });
      this.mesh(G.latheGeo(this.engine, [[2.7, 23.4], [2.7, 23.6], [0.5, 30], [0.5, 30.2]], 36), { color: [0.2, 0.4, 0.35], pat: 14, zone: 0 }, [x, 0, 3.6], [0, 0, 0], 1, { ...O, radius: 8, maxDist: 520 });
      this.mesh(g.sphere, { color: [0.8, 0.5, 1.0], emit: [1.8, 0.8, 3.2], zone: 0 }, [x, 30.9, 3.6], [0, 0, 0], 0.85, { ...O, radius: 3, maxDist: 900 });
      this.holo(g.sphere, [0.7, 0.4, 1.0], [x, 30.9, 3.6], [0, 0, 0], 2.2, { where: 'out', grid: [16, 8], i: 0.7, maxDist: 600 });
      for (let k = 0; k < 6; k++) this.mesh(g.box, { color: [0.7, 0.9, 1.0], emit: [0.6, 1.4, 2.2], zone: 0 }, [x + Math.cos(k / 6 * TAU) * 2.45, 11, 3.6 + Math.sin(k / 6 * TAU) * 2.45], [0, 0, 0], [0.18, 14, 0.18], { ...O, radius: 4, maxDist: 400 });
      this.light([x, 30.9, 3.6], 60, [0.6, 0.35, 1.0].map((c) => c * 420), { zone: 'out', flicker: 0.35 });
    }
    this.towerTips = [[-21.5, 30.9, 3.6], [21.5, 30.9, 3.6]];
    // colunas e arco da porta, degraus
    for (const s of [-1, 1]) this.mesh(G.latheGeo(this.engine, [[0.5, 0], [0.5, 0.35], [0.4, 0.35], [0.4, 10.2], [0.58, 10.2], [0.58, 11]], 24), { ...brass }, [s * 5.9, 0, 0.55], [0, 0, 0], 1, { ...O, radius: 4, maxDist: 300 });
    this.mesh(this.torus('xy', 5.9, 0.2, 48, 10, 0, Math.PI), { ...brass }, [0, 11, 0.55], [0, 0, 0], 1, { ...O, radius: 7, maxDist: 300 });
    [[1.0, 14, 0.45], [2.6, 16, 0.3], [4.2, 18, 0.15]].forEach(([z, w, h]) => this.mesh(g.box, { ...stone }, [0, h / 2 - 0.05, z], [0, 0, 0], [w, h, 1.7], { ...O, radius: 10, maxDist: 300 }));
    // portas deslizantes
    this.doors = [-1, 1].map((s) => { const it = this.mesh(g.box, { ...brass, color: [0.62, 0.44, 0.2], pat: 3, rough: 0.35, zone: 0 }, [s * 2.5, 5.5, -0.4], [0, 0, 0], [5, 11, 0.3], { where: 'both', radius: 7, maxDist: 400 }); it.slide = s; return it; });
    this.doorGlass = [-1, 1].map((s) => { const it = this.mesh(g.box, { color: [1, 0.8, 0.5], emit: [1.2, 0.8, 0.4], zone: 0 }, [s * 2.5, 6.2, -0.22], [0, 0, 0], [3.4, 7.2, 0.1], { where: 'both', radius: 6, maxDist: 400 }); it.slide = s; return it; });
    // lampiões e luz que escapa pela porta
    for (let k = 0; k < 10; k++) for (const s of [-1, 1]) {
      const x = s * 6.9, z = 9 + k * 12;
      this.mesh(G.latheGeo(this.engine, [[0.26, 0], [0.26, 0.4], [0.12, 0.5], [0.12, 3.2], [0.24, 3.3], [0.24, 3.45]], 14), { ...brass }, [x, 0, z], [0, 0, 0], 1, { ...O, radius: 3, maxDist: 260 });
      this.mesh(g.sphere, { color: [1, 0.8, 0.5], emit: [2.2, 1.3, 0.55], zone: 0 }, [x, 3.95, z], [0, 0, 0], 0.42, { ...O, radius: 2, maxDist: 360 });
      if (k < 8) this.light([x, 3.95, z], 15, [1.0, 0.68, 0.38].map((c) => c * 26), { zone: 'out', flicker: 0.1 });
    }
    this.light([0, 5, 4], 34, [1.0, 0.72, 0.42].map((c) => c * 70), { zone: 'out' });
    this.light([40, 120, 170], 900, [0.5, 0.62, 1.0].map((c) => c * 26000), { zone: 'out' });
    this.beam([0, 0.25, 0.8], [0, 0.25, 48], 14, [1.0, 0.7, 0.4], 0.5, { where: 'out', cross: false, soft: 2.2, maxDist: 400, radius: 40 });
    // anéis holográficos em volta da estrutura
    const ringSpec = [[22, 36, 0.14, [0.3, 0.9, 1.0]], [27, 33, 0.12, [0.5, 0.7, 1.0]], [32, 30, 0.1, [0.9, 0.7, 0.4]]];
    this.rings = ringSpec.map(([R, y, r, c], i) => {
      const it = this.holo(this.torus('xz', R, r, 120, 8), c, [0, y, -14], [0, 0.35 * i, 0.22 * (i - 1)], 1, { where: 'out', grid: [90, 4], i: 1.1, maxDist: 900, radius: 40 });
      it.spin = (i % 2 ? -1 : 1) * (0.12 + i * 0.04); return it;
    });
    this.orbiters = [0, 1, 2].map((i) => { const it = this.holo(g.sphere, [0.6, 1.0, 1.0], [0, 36, -14], [0, 0, 0], 0.9, { where: 'out', grid: [10, 6], i: 1.3, maxDist: 800 }); it.k = i; return it; });
    this.groundRings = [60, 74].map((R, i) => this.holo(this.torus('xz', R, 0.22, 160, 6), i ? [0.6, 0.5, 1.0] : [0.3, 0.9, 1.0], [0, 0.35, -30], [0, 0, 0], 1, { where: 'out', grid: [200, 2], i: 1.0, maxDist: 900, radius: 80 }));
  }

  /* superfície semielíptica extrudada ao longo de -Z (abóbada) */
  archGeo(rx, ry, len, seg) {
    const pos = [], nor = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI, c = Math.cos(a), s = Math.sin(a);
      let n = [-c / rx, -s / ry, 0]; const l = Math.hypot(n[0], n[1]); n = [n[0] / l, n[1] / l, 0];
      for (const z of [0, -len]) { pos.push(c * rx, s * ry, z); nor.push(...n); uv.push(i / seg, z / -len); }
    }
    for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    return this.engine.geometry({ attributes: { aPos: { data: new Float32Array(pos), size: 3 }, aNormal: { data: new Float32Array(nor), size: 3 }, aUv: { data: new Float32Array(uv), size: 2 } }, index: idx });
  }
  torus(plane, R, r, seg, sides, a0 = 0, a1 = TAU) { return G.torusGeo(this.engine, R, r, { seg, sides, plane, a0, a1 }); }

  /* ===================== O SALÃO ===================== */
  buildHall() {
    const g = this.g, e = this.engine;
    const plaster = [0.80, 0.68, 0.50], wood = [0.34, 0.19, 0.09], wood2 = [0.15, 0.08, 0.035];
    // piso de mármore, paredes, fundo e abóbada
    this.mesh(g.box, { color: [0.46, 0.43, 0.38], color2: [0.07, 0.085, 0.11], pat: 2, ps: 2.4 }, [0, -0.08, -36.5], [0, 0, 0], [34.6, 0.16, 73], { radius: 50, maxDist: 200 });
    for (const s of [-1, 1]) this.mesh(g.box, { color: plaster, color2: wood, pat: 5, rough: 0.9 }, [s * 17.2, 4.4, -36.6], [0, 0, 0], [0.4, 8.8, 71.2], { radius: 40, maxDist: 200 });
    this.mesh(g.box, { color: plaster, color2: wood, pat: 5 }, [0, 8, -70.6], [0, 0, 0], [34.6, 16, 0.5], { radius: 20, maxDist: 200 });
    this.mesh(this.archGeo(17.2, 9.6, 71.2, 40), { color: [0.74, 0.62, 0.46], pat: 11, rough: 0.95 }, [0, 8, -1.2], [0, 0, 0], 1, { radius: 40, maxDist: 220 });
    // nervuras de madeira e latão
    const ribPts = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * Math.PI; ribPts.push([Math.cos(a) * 16.95, 8 + Math.sin(a) * 9.45, 0]); }
    const rib = G.tubeGeo(e, ribPts, 0.3, 8, 1);
    for (let k = 0; k < 12; k++) this.mesh(rib, { ...BRASS, color: [0.40, 0.25, 0.12], metal: 0.4, rough: 0.45, pat: 0 }, [0, 0, -3 - k * 6], [0, 0, 0], 1, { radius: 18, maxDist: 160 });
    // luzes suspensas
    const shade = G.latheGeo(e, [[0.12, 0.38], [0.12, 0.22], [0.95, -0.38], [1.0, -0.42]], 20);
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
      const x = s * 8.5, z = -9 - k * 12;
      this.mesh(g.cyl, { ...BRASS }, [x, 13.7, z], [0, 0, 0], [0.035, 5.0, 0.035], { radius: 3, maxDist: 150 });
      this.mesh(shade, { ...BRASS, rough: 0.28 }, [x, 11.05, z], [0, 0, 0], 1, { radius: 3, maxDist: 150 });
      this.mesh(g.sphere, { color: [1, 0.9, 0.7], emit: [3.0, 2.0, 1.1] }, [x, 10.75, z], [0, 0, 0], 0.38, { radius: 2, maxDist: 170 });
      this.light([x, 10.4, z], 24, [1.0, 0.72, 0.44].map((c) => c * 36), { flicker: 0.04 });
    }
    // janelas altas nas laterais + feixes de luz
    for (const s of [-1, 1]) for (let k = 0; k < 11; k++) {
      const z = -6 - k * 6;
      this.screenless = true;
      this.mesh(g.plane, { color: [1, 1, 1], pat: 15, ps: 0.95, rough: 0.5 }, [s * 17.0, 5.6, z], [s > 0 ? -Math.PI / 2 : Math.PI / 2, 0, 0], [3.0, 6.0, 1], { radius: 4, maxDist: 120 });
    }
    for (const s of [-1, 1]) for (const z of [-12, -30, -48, -62]) this.beam([s * 16.4, 10.5, z], [s * 7.0, 0.1, z + 4.5], 3.2, [0.55, 0.72, 1.0], 0.2, { shaft: true, soft: 3, maxDist: 100, radius: 12 });
    // estantes com livros
    for (const s of [-1, 1]) for (const z of [-8, -14]) {
      this.mesh(g.box, { color: [0.2, 0.11, 0.05], color2: wood2, pat: 13, rough: 0.8 }, [s * 16.5, 3.2, z], [0, 0, 0], [0.7, 6.4, 5.6], { radius: 5, maxDist: 70 });
    }
    // pedestal e átomo holográfico
    const ped = G.latheGeo(e, [[2.0, 0], [2.0, 0.3], [1.3, 0.45], [1.05, 0.9], [0.72, 1.4], [0.62, 2.0], [0.95, 2.25], [1.5, 2.55], [1.5, 2.6], [0.0, 2.6]], 36);
    this.mesh(ped, { ...BRASS, rough: 0.3 }, [0, 0, -19], [0, 0, 0], 1, { radius: 3, maxDist: 100, pick: 'atom' });
    this.mesh(this.torus('xz', 1.3, 0.055, 60, 8), { color: [0.2, 0.7, 1.0], emit: [0.4, 1.6, 2.6] }, [0, 2.62, -19], [0, 0, 0], 1, { radius: 3, maxDist: 100, pick: 'atom' });
    this.mesh(g.cyl, { ...BRASS, rough: 0.35 }, [0, 0.04, -19], [0, 0, 0], [4.2, 0.08, 4.2], { radius: 5, maxDist: 100 });
    this.holo(this.torus('xz', 3.8, 0.06, 90, 6), [0.3, 0.85, 1.0], [0, 0.12, -19], [0, 0, 0], 1, { grid: [120, 2], i: 1.1, radius: 5, maxDist: 100 });
    this.atomGroup = [];
    const nuc = [[0.2, 0.1, 0], [-0.18, 0.14, 0.1], [0.02, -0.2, 0.14], [-0.05, 0.02, -0.22], [0.2, -0.12, -0.12], [-0.2, -0.1, 0.0], [0.0, 0.25, -0.08]];
    nuc.forEach((p, i) => { const it = this.mesh(g.sphere, { color: i % 2 ? [0.5, 0.7, 1] : [1, 0.4, 0.3], emit: i % 2 ? [0.45, 0.75, 1.7] : [1.8, 0.4, 0.3], rough: 0.3 }, [p[0] * 1.1, 5.4 + p[1] * 1.1, -19 + p[2] * 1.1], [0, 0, 0], 0.27, { radius: 2, maxDist: 100, pick: 'atom' }); it.base = [p[0] * 1.1, p[1] * 1.1, p[2] * 1.1]; this.atomGroup.push(it); });
    this.holo(g.sphere, [0.3, 0.8, 1.0], PLACES.atom, [0, 0, 0], 1.0, { grid: [18, 9], i: 0.55, radius: 3, maxDist: 80, pick: 'atom' });
    this.shells = [0, 1, 2].map((k) => this.holo(this.torus('xz', 1, 0.012, 80, 6), [0.4, 0.9, 1.0], PLACES.atom, [k * 2.09, 0, k * 1.05 + 0.5], [1, 1, 0.62], { grid: [80, 2], i: 1.6, radius: 6, maxDist: 100, pick: 'atom' }));
    this.shells.forEach((it, k) => { it.k = k; });
    this.light([0, 5.4, -19], 18, [0.3, 0.8, 1.0].map((c) => c * 55), { flicker: 0.05 });
    // painel holográfico de equações
    const eq = G.textTexture(this.gl, 1280, 720, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillStyle = 'rgba(40,120,200,0.10)'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6fd0ff'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#9fe8ff'; c.font = '600 44px "DM Sans", system-ui, sans-serif'; c.fillText('Equações da Física', 56, 70);
      const lines = [['F = m · a', 'Segunda lei de Newton'], ['E = m · c²', 'Equivalência massa-energia'], ['∇·E = ρ/ε₀', 'Lei de Gauss'], ['∇×B = μ₀J + μ₀ε₀ ∂E/∂t', 'Ampère–Maxwell'], ['v = λ · f', 'Onda: velocidade, comprimento, frequência'], ['pV = nRT', 'Gás ideal'], ['iħ ∂ψ/∂t = Ĥψ', 'Equação de Schrödinger']];
      lines.forEach(([eqn, label], i) => { const y = 160 + i * 78; c.fillStyle = '#ffffff'; c.font = '500 46px "Fraunces", Georgia, serif'; c.fillText(eqn, 56, y); c.fillStyle = '#7fb6ff'; c.font = '500 24px "JetBrains Mono", ui-monospace, monospace'; c.fillText(label, 700, y); });
    });
    this.textures.push(eq);
    this.screen(3, PLACES.equations.map((v, i) => (i === 0 ? -16.85 : v)), [Math.PI / 2, 0, 0], [12.6, 7.1], { tex: eq, i: 1.25, pick: 'equations', where: 'in', maxDist: 90 });
    // luz ambiente quente e poeira
    this.light([0, 14, -30], 60, [1.0, 0.78, 0.5].map((c) => c * 40), {});
    this.light([0, 14, -60], 50, [1.0, 0.78, 0.5].map((c) => c * 30), {});
  }

  /* ===================== BANCADA DE FÍSICA ===================== */
  buildPhysics() {
    const g = this.g, e = this.engine, X = -11.2, T = 2.78;
    this.bench(X);
    const wood = { color: [0.55, 0.32, 0.16], color2: [0.18, 0.09, 0.04], pat: 1 };

    // ---- ímã e linhas de campo (z = -31.7) ----
    const mz = -31.7;
    this.mesh(g.box, { color: [0.9, 0.12, 0.14], metal: 0.4, rough: 0.35, emit: [0.15, 0, 0] }, [X, T + 0.32, mz - 0.5], [0, 0, 0], [0.7, 0.5, 1.0], { radius: 2, maxDist: 70, pick: 'magnet' });
    this.mesh(g.box, { color: [0.15, 0.3, 0.95], metal: 0.4, rough: 0.35, emit: [0, 0.05, 0.2] }, [X, T + 0.32, mz + 0.5], [0, 0, 0], [0.7, 0.5, 1.0], { radius: 2, maxDist: 70, pick: 'magnet' });
    for (let k = 0; k < 8; k++) {
      const phi = k / 8 * TAU, pts = [];
      for (let i = 1; i < 40; i++) { const th = 0.14 + (Math.PI - 0.28) * i / 40; const r = 1.9 * Math.sin(th) ** 2 + 0.05; pts.push([Math.sin(th) * Math.cos(phi) * r * 0.9, Math.sin(th) * Math.sin(phi) * r * 0.9, -Math.cos(th) * r * 1.35]); }
      const tube = G.tubeGeo(e, pts, 0.014, 6, 2.2);
      this.mesh(tube, { color: [0.1, 0.4, 0.6], emit: [0.15, 0.8, 1.4], pat: 10, ps: 6 }, [X, T + 0.32 + (phi > Math.PI ? 0.0 : 0.0), mz], [0, 0, 0], 1, { radius: 3, maxDist: 70, pick: 'magnet' });
    }

    // ---- oscilador massa-mola (z = -34.6) ----
    const sz = -34.6, topY = 6.7;
    this.mesh(g.cyl, { ...BRASS }, [X, T + 0.06, sz], [0, 0, 0], [0.7, 0.12, 0.7], { radius: 2, maxDist: 80 });
    this.mesh(g.cyl, { ...BRASS }, [X, (T + topY) / 2, sz - 0.55], [0, 0, 0], [0.06, topY - T, 0.06], { radius: 3, maxDist: 80 });
    this.mesh(g.box, { ...BRASS }, [X, topY, sz - 0.25], [0, 0, 0], [0.1, 0.1, 0.65], { radius: 2, maxDist: 80 });
    this.springGeo = G.tubeGeo(e, G.helixPoints(0.26, 9, 1, 20), 0.025, 8, 0);
    this.spring = this.mesh(this.springGeo, { ...BRASS, rough: 0.2, pat: 0 }, [X, topY - 2, sz], [0, 0, 0], [1, 2, 1], { radius: 3, maxDist: 80, pick: 'spring' });
    this.springMass = this.mesh(g.box, { color: [0.7, 0.72, 0.78], metal: 1, rough: 0.25 }, [X, topY - 2.2, sz], [0, 0, 0], [0.7, 0.45, 0.7], { radius: 2, maxDist: 80, pick: 'spring' });
    this.springTop = topY; this.springZ = sz;

    // ---- pêndulo de Newton (z = -38.2) ----
    const cz = -38.2, barY = 6.55;
    for (const dz of [-2.1, 2.1]) this.mesh(g.cyl, { ...BRASS }, [X, (T + barY) / 2, cz + dz], [0, 0, 0], [0.06, barY - T, 0.06], { radius: 3, maxDist: 80 });
    this.mesh(g.cyl, { ...BRASS }, [X, barY, cz], [Math.PI / 2, 0, 0], [0.05, 4.4, 0.05], { radius: 3, maxDist: 80, pick: 'cradle' });
    for (const dz of [-2.1, 2.1]) this.mesh(g.cyl, { ...BRASS }, [X, T + 0.05, cz + dz], [0, 0, 0], [0.5, 0.1, 0.5], { radius: 2, maxDist: 80 });
    this.balls = []; this.strings = [];
    for (let i = 0; i < 5; i++) {
      this.strings.push(this.mesh(g.cyl, { color: [0.85, 0.85, 0.9], metal: 1, rough: 0.2 }, [X, barY - 1, cz], [0, 0, 0], [0.012, 2, 0.012], { radius: 2, maxDist: 80, pick: 'cradle' }));
      this.balls.push(this.mesh(g.sphere, { color: [0.8, 0.82, 0.88], metal: 1, rough: 0.12 }, [X, barY - 2, cz], [0, 0, 0], 0.3, { radius: 2, maxDist: 80, pick: 'cradle' }));
    }
    this.cradle = { x: X, z: cz, y: barY };

    // ---- bobina de Tesla (z = -41.8) ----
    const tz = -41.8;
    this.mesh(g.cyl, { ...DARK, color: [0.1, 0.1, 0.12] }, [X, T + 0.15, tz], [0, 0, 0], [0.9, 0.3, 0.9], { radius: 2, maxDist: 80, pick: 'tesla' });
    this.mesh(G.latheGeo(e, [[0.5, 0], [0.5, 0.15], [0.3, 0.3], [0.3, 0.9], [0.0, 0.9]], 24), { ...BRASS, rough: 0.35 }, [X, T + 0.3, tz], [0, 0, 0], 1, { radius: 2, maxDist: 80, pick: 'tesla' });
    this.mesh(G.latheGeo(e, [[0.4, 0], [0.4, 2.6]], 28), { color: [0.9, 0.5, 0.2], pat: 9, metal: 0.8, rough: 0.4 }, [X, T + 1.2, tz], [0, 0, 0], 1, { radius: 3, maxDist: 80, pick: 'tesla' });
    this.teslaTop = [X, T + 4.2, tz];
    this.mesh(this.torus('xz', 0.62, 0.24, 48, 18), { color: [0.75, 0.7, 0.85], metal: 1, rough: 0.2, emit: [0.35, 0.15, 0.7] }, this.teslaTop, [0, 0, 0], 1, { radius: 3, maxDist: 80, pick: 'tesla' });
    this.holo(g.sphere, [0.7, 0.4, 1.0], this.teslaTop, [0, 0, 0], 1.25, { grid: [14, 7], i: 0.5, radius: 3, maxDist: 70, pick: 'tesla' });
    this.teslaRods = [[1.55, 0.0], [0.4, 1.5], [-1.1, 1.0], [-1.2, -1.1], [0.5, -1.6]].map(([dx, dz]) => {
      const bx = X + dx, bz = tz + dz;
      this.mesh(g.cyl, { ...BRASS }, [bx, T + 0.55, bz], [0, 0, 0], [0.04, 1.1, 0.04], { radius: 2, maxDist: 70 });
      this.mesh(g.sphere, { ...BRASS, rough: 0.2 }, [bx, T + 1.15, bz], [0, 0, 0], 0.1, { radius: 2, maxDist: 70 });
      return [bx, T + 1.18, bz];
    });
    this.teslaLight = this.light([X, T + 4.2, tz], 12, [0.6, 0.35, 1.0].map((c) => c * 30), { flicker: 0.6 });

    // ---- laser e prisma (z = -45.3) ----
    const pz = -45.3;
    this.mesh(g.box, { ...BRASS, color: [0.25, 0.25, 0.28], metal: 0.8, rough: 0.35, pat: 0 }, [X - 1.3, T + 0.28, pz - 0.0], [0, 0, 0], [0.9, 0.42, 0.42], { radius: 2, maxDist: 70, pick: 'prism' });
    this.mesh(g.sphere, { color: [1, 0.2, 0.2], emit: [3, 0.2, 0.2] }, [X - 0.82, T + 0.28, pz], [0, 0, 0], 0.09, { radius: 1, maxDist: 70, pick: 'prism' });
    this.prismItem = this.mesh(g.prism, { ...GLASS(1, 0.22), color: [0.75, 0.92, 1.0] }, [X + 0.1, T + 0.62, pz], [0, Math.PI / 2, 0], [0.9, 0.9, 1.1], { radius: 2, maxDist: 70, pick: 'prism' });
    this.prismItem.keepRot = true;
    this.beamIn = this.beam([X - 0.8, T + 0.4, pz], [X - 0.2, T + 0.4, pz], 0.05, [1, 1, 1], 1.4, { radius: 3, maxDist: 60, soft: 5 });
    const cols = [[1, 0.1, 0.1], [1, 0.5, 0.1], [1, 0.9, 0.15], [0.2, 1, 0.3], [0.2, 0.7, 1], [0.3, 0.3, 1], [0.7, 0.2, 1]];
    this.spectrum = cols.map((c) => this.beam([X + 0.4, T + 0.4, pz], [X + 2.5, T + 0.4, pz], 0.045, c, 1.25, { radius: 3, maxDist: 60, soft: 4 }));
    this.prismPos = [X, T + 0.4, pz];
    this.light([X + 0.5, T + 1.5, pz], 7, [0.5, 0.8, 1.0].map((c) => c * 8), {});
  }

  bench(X) {
    const g = this.g, side = Math.sign(X);
    this.mesh(g.box, { color: [0.34, 0.19, 0.09], color2: [0.14, 0.07, 0.03], pat: 1, rough: 0.5 }, [X, 1.3, -39.5], [0, 0, 0], [3.0, 2.6, 15.2], { radius: 10, maxDist: 120 });
    this.mesh(g.box, { color: [0.05, 0.058, 0.07], metal: 0.3, rough: 0.28 }, [X, 2.69, -39.5], [0, 0, 0], [3.5, 0.18, 15.6], { radius: 10, maxDist: 120 });
    this.mesh(g.box, { ...BRASS }, [X, 2.6, -39.5], [0, 0, 0], [3.56, 0.05, 15.68], { radius: 10, maxDist: 120 });
    for (let k = 0; k < 5; k++) this.mesh(g.box, { ...BRASS, rough: 0.35 }, [X - side * 1.52, 1.3, -33.5 - k * 3.0], [0, 0, 0], [0.05, 0.32, 0.5], { radius: 2, maxDist: 70 });
  }

  /* ===================== BANCADA DE QUÍMICA ===================== */
  buildChemistry() {
    const g = this.g, e = this.engine, X = 11.2, T = 2.78;
    this.bench(X);
    // ---- suporte com tubos de ensaio (z = -31.8) ----
    const rz = -31.8;
    this.mesh(g.box, { color: [0.55, 0.32, 0.16], color2: [0.18, 0.09, 0.04], pat: 1 }, [X, T + 0.45, rz], [0, 0, 0], [0.7, 0.1, 2.6], { radius: 2, maxDist: 70, pick: 'flask' });
    this.mesh(g.box, { color: [0.55, 0.32, 0.16], color2: [0.18, 0.09, 0.04], pat: 1 }, [X, T + 0.1, rz], [0, 0, 0], [0.8, 0.18, 2.7], { radius: 2, maxDist: 70, pick: 'flask' });
    const tubeOuter = G.latheGeo(e, [[0, 0], [0.07, 0.015], [0.115, 0.1], [0.125, 0.2], [0.125, 1.25], [0.14, 1.28]], 18);
    const tubeLiquid = G.latheGeo(e, [[0, 0.02], [0.08, 0.04], [0.108, 0.12], [0.108, 0.7], [0, 0.7]], 16);
    const tcols = [[1.0, 0.25, 0.3], [1.0, 0.7, 0.2], [0.3, 0.9, 0.5], [0.3, 0.6, 1.0], [0.8, 0.3, 1.0]];
    tcols.forEach((c, i) => {
      const z = rz - 1.0 + i * 0.5;
      this.mesh(tubeLiquid, { color: c, emit: c.map((v) => v * 0.7), pat: 12, ps: 1.6 }, [X, T + 0.3, z], [0, 0, 0], 1, { radius: 1, maxDist: 60, pick: 'flask' });
      this.mesh(tubeOuter, GLASS(1, 0.08), [X, T + 0.3, z], [0, 0, 0], 1, { radius: 1, maxDist: 60, pick: 'flask' });
    });
    // ---- erlenmeyer + béquer, indicador de pH (z = -35.2) ----
    const fz = -35.2;
    const erl = G.latheGeo(e, [[0, 0], [0.55, 0], [0.6, 0.05], [0.24, 0.95], [0.17, 1.15], [0.2, 1.22], [0.2, 1.3]], 36);
    const erlLiq = G.latheGeo(e, [[0, 0.04], [0.54, 0.04], [0.42, 0.45], [0, 0.45]], 32);
    this.liquid = this.mesh(erlLiq, { color: this.liquidColor, emit: this.liquidColor.map((c) => c * 0.8), pat: 12, ps: 2.2 }, [X, T, fz], [0, 0, 0], 1.25, { radius: 2, maxDist: 70, pick: 'flask' });
    this.mesh(erl, GLASS(1, 0.09), [X, T, fz], [0, 0, 0], 1.25, { radius: 2, maxDist: 70, pick: 'flask' });
    const beaker = G.latheGeo(e, [[0, 0], [0.5, 0], [0.5, 1.1], [0.55, 1.15]], 32);
    const bLiq = G.latheGeo(e, [[0, 0.04], [0.47, 0.04], [0.47, 0.55], [0, 0.55]], 24);
    this.mesh(bLiq, { color: [0.2, 0.55, 0.9], emit: [0.1, 0.35, 0.7], pat: 12, ps: 1.8 }, [X, T, fz - 1.5], [0, 0, 0], 1, { radius: 2, maxDist: 60 });
    this.mesh(beaker, GLASS(1, 0.09), [X, T, fz - 1.5], [0, 0, 0], 1, { radius: 2, maxDist: 60 });
    // ---- destilação (z = -38.8) ----
    const dz = -38.8;
    this.mesh(G.latheGeo(e, [[0.45, 0], [0.45, 0.05], [0.04, 0.5], [0.04, 1.05], [0.5, 1.05]], 3), { ...BRASS, pat: 0, rough: 0.35 }, [X, T, dz + 0.6], [0.2, 0, 0], 1, { radius: 2, maxDist: 60 });
    const flaskGlass = G.latheGeo(e, [[0, -0.55], [0.3, -0.48], [0.5, -0.2], [0.55, 0.05], [0.5, 0.3], [0.3, 0.52], [0.14, 0.68], [0.12, 1.3], [0.14, 1.34]], 32);
    const flaskLiq = G.latheGeo(e, [[0, -0.52], [0.28, -0.45], [0.48, -0.18], [0.52, 0.05], [0.46, 0.2], [0, 0.2]], 28);
    this.mesh(flaskLiq, { color: [1.0, 0.65, 0.2], emit: [1.0, 0.45, 0.1], pat: 12, ps: 1.5 }, [X, T + 1.3, dz + 0.6], [0, 0, 0], 1, { radius: 2, maxDist: 60, pick: 'still' });
    this.mesh(flaskGlass, GLASS(1, 0.09), [X, T + 1.3, dz + 0.6], [0, 0, 0], 1, { radius: 2, maxDist: 60, pick: 'still' });
    this.mesh(g.cyl, { ...BRASS }, [X + 0.9, T + 1.5, dz + 0.1], [0, 0, 0], [0.04, 3, 0.04], { radius: 2, maxDist: 60 });
    // condensador em serpentina e frasco coletor
    const coil = []; for (let i = 0; i <= 80; i++) { const t = i / 80; const a = t * 6 * TAU; coil.push([X + 0.08 + t * 1.9 * 0, 0, 0]); }
    const run = [[X, T + 2.62, dz + 0.6], [X + 0.4, T + 2.7, dz + 0.3]];
    for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * 6 * TAU; run.push([X + 0.1 + Math.cos(a) * 0.18, T + 2.7 - t * 0.75, dz - 0.1 - t * 1.2 + Math.sin(a) * 0.18]); }
    run.push([X + 0.1, T + 1.45, dz - 1.5]);
    const condenser = G.tubeGeo(e, run, 0.045, 8, 0);
    this.mesh(condenser, GLASS(1, 0.2), [0, 0, 0], [0, 0, 0], 1, { radius: 3, maxDist: 60, pick: 'still' });
    this.mesh(G.latheGeo(e, [[0, 0.04], [0.32, 0.04], [0.32, 0.3], [0, 0.3]], 24), { color: [0.5, 0.85, 1.0], emit: [0.2, 0.5, 0.9], pat: 12, ps: 3 }, [X + 0.1, T, dz - 1.5], [0, 0, 0], 1, { radius: 2, maxDist: 50 });
    this.mesh(G.latheGeo(e, [[0, 0], [0.35, 0], [0.35, 0.9], [0.3, 1.2], [0.3, 1.3]], 24), GLASS(1, 0.09), [X + 0.1, T, dz - 1.5], [0, 0, 0], 1, { radius: 2, maxDist: 50, pick: 'still' });
    // bico de Bunsen com chama
    const bun = G.latheGeo(e, [[0, 0], [0.38, 0], [0.38, 0.08], [0.12, 0.14], [0.1, 0.9], [0.14, 0.95], [0.14, 1.0]], 20);
    this.mesh(bun, { ...BRASS, rough: 0.28 }, [X, T, dz + 0.6], [0, 0, 0], 1, { radius: 2, maxDist: 60, pick: 'still' });
    this.flameAt = [X, T + 1.02, dz + 0.6];
    this.mesh(g.cyl, { ...BRASS }, [X, T + 0.4, dz + 0.6 - 0.5], [0, 0, 0], [0.025, 0.7, 0.025], { radius: 2, maxDist: 50 });
    this.flameLight = this.light([X, T + 1.6, dz + 0.6], 9, [1.0, 0.5, 0.18].map((c) => c * 26), { flicker: 0.45 });

    // ---- projetor de moléculas (z = -43.2) ----
    const mz = -43.2;
    this.mesh(G.latheGeo(e, [[0.8, 0], [0.8, 0.15], [0.55, 0.3], [0.45, 0.9], [0.7, 1.05], [0.7, 1.1], [0, 1.1]], 32), { ...BRASS, rough: 0.3 }, [X, T, mz], [0, 0, 0], 1, { radius: 2, maxDist: 60, pick: 'molecule' });
    this.mesh(this.torus('xz', 0.62, 0.035, 40, 8), { color: [0.2, 0.7, 1], emit: [0.4, 1.6, 2.6] }, [X, T + 1.12, mz], [0, 0, 0], 1, { radius: 2, maxDist: 60, pick: 'molecule' });
    this.molPos = [X, T + 2.65, mz];
    this.holo(g.cyl, [0.3, 0.85, 1.0], [X, T + 1.7, mz], [0, 0, 0], [0.62, 1.2, 0.62], { grid: [24, 8], i: 0.28, radius: 2, maxDist: 60 });
    this.molSpheres = [];
    for (let i = 0; i < 12; i++) this.molSpheres.push(this.mesh(g.sphere, { color: [1, 1, 1], emit: [0.5, 0.5, 0.5], rough: 0.3, zone: 1 }, this.molPos, [0, 0, 0], 0.01, { radius: 2, maxDist: 60, pick: 'molecule' }));
    this.molBonds = [];
    for (let i = 0; i < 12; i++) this.molBonds.push(this.mesh(g.cyl, { color: [0.7, 0.8, 0.9], emit: [0.2, 0.3, 0.45], rough: 0.3 }, this.molPos, [0, 0, 0], 0.01, { radius: 2, maxDist: 60, pick: 'molecule' }));
    this.light(this.molPos, 9, [0.4, 0.8, 1.0].map((c) => c * 14), {});

    // ---- tabela periódica holográfica na parede ----
    const pt = G.periodicTableTexture(this.gl); this.textures.push(pt);
    this.screen(3, [16.85, 7.6, -38], [-Math.PI / 2, 0, 0], [17, 9.52], { tex: pt, i: 1.35, pick: 'periodic', maxDist: 90 });
  }

  /* ===================== PAINEL DE CONTROLE E SIMULAÇÕES ===================== */
  buildControl() {
    const g = this.g, e = this.engine;
    // portal no fundo
    const bw = { ...BRASS };
    this.screen(4, [0, 5.8, -70.2], [0, 0, 0], [7.2, 11.6], { i: 1.0, pick: 'portal', maxDist: 120 });
    for (const s of [-1, 1]) this.mesh(G.latheGeo(e, [[0.7, 0], [0.7, 0.4], [0.55, 0.4], [0.55, 9.2], [0.8, 9.2], [0.8, 10]], 24), bw, [s * 4.1, 0, -69.9], [0, 0, 0], 1, { radius: 4, maxDist: 100 });
    this.mesh(this.torus('xy', 3.9, 0.3, 48, 10, 0, Math.PI), bw, [0, 9.5, -69.9], [0, 0, 0], 1, { radius: 5, maxDist: 100 });
    this.mesh(g.box, { color: [0.5, 0.46, 0.4], rough: 0.7 }, [0, 0.12, -68.8], [0, 0, 0], [9.5, 0.25, 2.4], { radius: 5, maxDist: 100 });
    this.light([0, 6, -66], 22, [1.0, 0.7, 0.4].map((c) => c * 30), {});
    this.light([0, 6, -64], 20, [0.4, 0.6, 1.0].map((c) => c * 24), {});
    // telas na parede do fundo
    const frame = (x, y, w, h) => this.mesh(g.box, { ...bw, color: [0.45, 0.33, 0.16], rough: 0.4, pat: 0 }, [x, y, -70.25], [0, 0, 0], [w + 0.5, h + 0.5, 0.2], { radius: 6, maxDist: 100 });
    frame(-10.6, 7.8, 9.2, 5.5); this.circuit = this.screen(0, [-10.6, 7.8, -70.1], [0, 0, 0], [9.2, 5.5], { i: 1.1, pick: 'circuit', maxDist: 100, aspect: [1, 420] });
    frame(10.6, 7.8, 9.2, 5.5); this.scope = this.screen(1, [10.6, 7.8, -70.1], [0, 0, 0], [9.2, 5.5], { i: 1.1, pick: 'scope', maxDist: 100, aspect: [1, 420] });
    frame(-10.6, 3.35, 9.2, 3.0); this.screen(2, [-10.6, 3.35, -70.1], [0, 0, 0], [9.2, 3.0], { i: 1.0, maxDist: 100, aspect: [3.1, 300] });
    // consoles de comando com botões luminosos
    for (const s of [-1, 1]) {
      const x = s * 10.6, z = -66.5;
      this.mesh(g.box, { color: [0.28, 0.16, 0.08], color2: [0.12, 0.06, 0.03], pat: 1 }, [x, 1.2, z], [0, 0, 0], [8.6, 2.4, 2.6], { radius: 6, maxDist: 100 });
      const top = this.mesh(g.box, { ...DARK }, [x, 2.55, z + 0.1], [0, -0.28, 0], [8.8, 0.18, 2.5], { radius: 6, maxDist: 100 });
      top.model = m4.compose([x, 2.55, z + 0.1], 0, s * -0.28, [8.8, 0.18, 2.5], 0); top.s3 = [8.8, 0.18, 2.5]; top.rot = null;
      const hue = [[0.2, 1, 0.5], [1, 0.55, 0.15], [0.25, 0.7, 1], [1, 0.25, 0.3]];
      for (let i = 0; i < 12; i++) {
        const c = hue[i % 4], bx = x - 3.6 + i * 0.65, by = 2.72 + Math.sin(0) , bz = z + 0.35 + (i % 3) * 0.28;
        const it = this.mesh(g.cyl, { color: c.map((v) => v * 0.4), emit: c.map((v) => v * 1.4), rough: 0.3 }, [bx, by + (bz - z) * 0.28 * s * 0, bz], [0, 0, 0], [0.17, 0.1, 0.17], { radius: 1, maxDist: 70 });
        it.blink = 0.5 + (i % 5) * 0.37; it.baseEmit = c.map((v) => v * 1.4);
      }
      for (let i = 0; i < 4; i++) this.mesh(g.cyl, { ...BRASS, rough: 0.25 }, [x - 3.2 + i * 2.1, 2.72, z - 0.5], [0, 0, 0], [0.22, 0.2, 0.22], { radius: 1, maxDist: 70 }).knob = i;
    }
    // mesa de simulação de ondas (centro)
    const wx = 0, wz = -57;
    this.mesh(G.latheGeo(e, [[1.9, 0], [1.9, 0.3], [1.3, 0.5], [1.0, 1.0], [0.8, 1.8], [1.1, 2.1], [1.7, 2.35], [1.7, 2.4], [0, 2.4]], 36), { ...BRASS, rough: 0.3 }, [wx, 0, wz], [0, 0, 0], 1, { radius: 3, maxDist: 100, pick: 'waves' });
    this.mesh(this.torus('xz', 1.55, 0.05, 56, 8), { color: [0.2, 0.7, 1.0], emit: [0.4, 1.6, 2.6] }, [wx, 2.42, wz], [0, 0, 0], 1, { radius: 3, maxDist: 100, pick: 'waves' });
    this.waveItem = this.holo(this.g.grid, [0.25, 0.85, 1.0], [wx, 4.1, wz], [0, 0, 0], [2.9, 1.3, 2.9], { grid: [48, 48], i: 1.2, prog: 'wave', radius: 4, maxDist: 100, pick: 'waves' });
    this.holo(this.torus('xz', 1.0, 0.012, 120, 4), [0.4, 0.9, 1.0], [wx, 4.1, wz], [0, 0, 0], [2.9, 1, 2.9], { grid: [200, 2], i: 0.9, radius: 4, maxDist: 100 });
    this.light([wx, 4.1, wz], 14, [0.3, 0.8, 1.0].map((c) => c * 38), {});
    // atrator de Lorenz (esquerda)
    const lx = -7.2, lz = -60.5;
    this.mesh(G.latheGeo(e, [[1.0, 0], [1.0, 0.25], [0.7, 0.4], [0.55, 1.3], [0.9, 1.6], [0.9, 1.65], [0, 1.65]], 28), { ...BRASS, rough: 0.3 }, [lx, 0, lz], [0, 0, 0], 1, { radius: 2, maxDist: 100, pick: 'lorenz' });
    this.mesh(this.torus('xz', 0.8, 0.035, 40, 8), { color: [1, 0.55, 0.25], emit: [2.2, 1.0, 0.4] }, [lx, 1.67, lz], [0, 0, 0], 1, { radius: 2, maxDist: 100, pick: 'lorenz' });
    const lo = G.lorenzPoints(this.q.lorenz || 6500);
    this.lorenzGeo = G.pointCloud(e, lo.length, (i, p, d) => { p.set(lo[i], i * 3); d.set([i / lo.length, 0, 0, 0], i * 4); });
    this.lorenzCenter = [lx, 3.9, lz];
    this.light(this.lorenzCenter, 10, [1.0, 0.6, 0.3].map((c) => c * 16), {});
    // cabos luminosos pelo chão (circuitos que ligam as máquinas)
    const route = (pts) => {
      const dense = []; const n = pts.length;
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < 12; k++) {
        const t = k / 12, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
        dense.push([0, 1, 2].map((a) => 0.5 * ((2 * p1[a]) + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t * t * t)));
      }
      dense.push(pts[n - 1]);
      return G.tubeGeo(e, dense, 0.07, 6, 0.9);
    };
    const cables = [
      [[-9.2, 0.07, -41.8], [-6.5, 0.07, -41.8], [-6.5, 0.07, -50], [-1.5, 0.07, -53.5], [0, 0.07, -55]],
      [[9.4, 0.07, -38.8], [6.2, 0.07, -38.8], [6.2, 0.07, -49], [1.4, 0.07, -53.5], [0, 0.07, -55]],
      [[-1.8, 0.07, -19.2], [-4.5, 0.07, -26], [-4.5, 0.07, -48], [-1.0, 0.07, -55]],
      [[0, 0.07, -58.5], [-3, 0.07, -62], [-6.5, 0.07, -62], [-7.2, 0.07, -61]]
    ];
    cables.forEach((c, i) => this.mesh(route(c), { color: [0.1, 0.4, 0.6], emit: i % 2 ? [1.4, 0.8, 0.25] : [0.2, 1.0, 1.7], pat: 10, ps: 9 }, [0, 0, 0], [0, 0, 0], 1, { radius: 40, maxDist: 120 }));
  }

  /* ===================== PARTÍCULAS E EFEITOS ===================== */
  buildFx() {
    const e = this.engine, R = rng(11), n = (c) => Math.max(8, Math.round(c * (this.q.particles || 1)));
    this.dustGeo = G.pointCloud(e, n(900), (i, p, d) => { p.set([R(), R(), R()], i * 3); d.set([R(), R(), R(), R()], i * 4); });
    this.bubbleGeo = G.pointCloud(e, 36, (i, p, d) => { d.set([R(), R(), R(), R()], i * 4); });
    this.orbGeo = G.pointCloud(e, 3 * 2 * 12, (i, p, d) => { const k = Math.floor(i / 24), el = Math.floor((i % 24) / 12), tr = i % 12; d.set([k, el * 0.5 + k * 0.17, tr / 12, 0.9 + k * 0.1], i * 4); });
    this.boltGeo = G.pointCloud(e, 280, (i, p, d) => { d.set([i / 279, 0.37, R(), 0], i * 4); });
    this.flameGeo = G.pointCloud(e, 110, (i, p, d) => { d.set([R(), R(), R(), R()], i * 4); });
    this.emberGeo = G.pointCloud(e, n(150), (i, p, d) => { d.set([R(), R(), R(), R()], i * 4); });
    this.starGeo = G.pointCloud(e, 1, () => {});
    // poeira no salão e brasas da cúpula
    this.part(this.dustGeo, 0, { a: [0, 8, -36], p: [16, 8, 36, 0], color: [1.0, 0.85, 0.6], amt: 1.0, where: 'in', radius: 60, maxDist: 400 });
    this.part(this.emberGeo, 7, { a: [0, 20, -14], p: [12, 24, 0, 0], color: [0.5, 0.9, 1.0], amt: 1.0, where: 'out', maxDist: 600 });
    // elétrons do átomo
    this.atomPart = this.part(this.orbGeo, 2, { a: PLACES.atom, p: [1.0, 1, 0, 0], color: [0.5, 0.95, 1.0], amt: 1.0, pick: 'atom', radius: 6, maxDist: 100 });
    // bolhas nos líquidos
    const bub = (a, r, h, sp, col, pick) => this.part(this.bubbleGeo, 1, { a, p: [r, h, sp, 0], color: col, amt: 0.9, pick, radius: 2, maxDist: 55 });
    this.bubbleErl = bub([11.2, 2.8, -35.2], 0.38, 0.55, 0.45, [0.6, 1.0, 0.8], 'flask');
    bub([11.2, 2.8, -36.7], 0.3, 0.5, 0.35, [0.5, 0.8, 1.0], null);
    bub([11.2, 4.16, -38.2], 0.28, 0.2, 0.5, [1, 0.8, 0.5], 'still');
    // chama do bico de Bunsen
    this.part(this.flameGeo, 4, { a: this.flameAt, p: [0.1, 0.55, 0, 0], color: [1, 0.5, 0.2], amt: 1.0, pick: 'still', radius: 2, maxDist: 60 });
    // arcos elétricos: bobina de Tesla e entre as torres
    this.bolts = [];
    for (let i = 0; i < 5; i++) this.bolts.push(this.part(this.boltGeo, 3, { a: [0, 0, 0], b: [0, 0, 0], p: [1, 1, 0.3, i * 0.19], color: [0.7, 0.5, 1.0], amt: 1.0, where: 'in', pick: 'tesla', radius: 4, maxDist: 80 }));
    this.towerBolts = [];
    for (let i = 0; i < 4; i++) this.towerBolts.push(this.part(this.boltGeo, 3, { a: this.towerTips[0], b: this.towerTips[1], p: [0.9, 1.4, 0.25, i * 0.27 + 0.1], color: [0.6, 0.5, 1.0], amt: 1.0, where: 'out', radius: 30, maxDist: 700 }));
    // Lorenz
    this.part(this.lorenzGeo, 5, { a: this.lorenzCenter, p: [2.0, 0, 0, 0], color: [1, 1, 1], amt: 1.0, pick: 'lorenz', radius: 3, maxDist: 90, scalable: false });
  }

  buildLabels() {
    const defs = [['atom', 'Átomo', 'estrutura da matéria', [0, 3.1, 0]], ['magnet', 'Ímã', 'campo magnético', [0, 1.9, 0]], ['spring', 'Massa-mola', 'oscilador harmônico', [0, 1.3, 0]],
      ['cradle', 'Pêndulo', 'T = 2π√(L/g)', [0, 1.9, 0]], ['tesla', 'Bobina de Tesla', 'alta tensão', [0, 1.6, 0]], ['prism', 'Prisma', 'dispersão da luz', [0, 1.5, 0]],
      ['flask', 'Indicador de pH', 'ácido · neutro · básico', [0, 2.1, 0]], ['still', 'Destilação', 'separação por ebulição', [0, 2.1, 0]], ['molecule', 'Molécula', 'ligações e geometria', [0, 1.9, 0]],
      ['periodic', 'Tabela periódica', '118 elementos', [0, 5.6, 0]], ['equations', 'Equações', 'leis da Física', [0, 4.6, 0]], ['waves', 'Interferência', 'ondas de duas fontes', [0, 2.2, 0]],
      ['lorenz', 'Atrator de Lorenz', 'caos determinístico', [0, 2.1, 0]], ['scope', 'Osciloscópio', 'tensão × tempo', [0, 4.2, 0]], ['circuit', 'Circuito', 'corrente e trilhas', [0, 4.2, 0]], ['portal', 'Saída', 'para o Diário', [0, 7.4, 0]]];
    defs.forEach(([id, t, s, off]) => {
      const tex = G.labelTexture(this.gl, t, s); this.textures.push(tex);
      const c = PLACES[id]; this.labels.push({ id, tex, pos: [c[0] + off[0], c[1] + off[1], c[2] + off[2]], w: 2.2, h: 0.69 });
    });
  }

  /* ===================== ANIMAÇÃO ===================== */
  setParam(id, v) {
    this.params[id] = v;
    if (id === 'ph') this.liquidColor = phColor(v);
  }

  update(t, dt, camPos) {
    this.time = t;
    const P = this.params;
    // portas deslizam conforme a aproximação
    const open = smooth(46, 6, camPos[2]);
    this.openAmount = open;
    for (const d of this.doors.concat(this.doorGlass)) this.place(d, [d.slide * (2.5 + open * 4.8), d === this.doors[0] || d === this.doors[1] ? 5.5 : 6.2, d === this.doors[0] || d === this.doors[1] ? -0.4 : -0.22], [0, 0, 0], d.s3);
    // esfera armilar, anéis e órbitas ao redor da cúpula
    this.arm.forEach((it, i) => this.place(it, it.center, [t * it.spin[0] + i * 0.9, t * it.spin[1] + i * 0.6, t * it.spin[2] + i * 0.5], it.s3));
    this.rings.forEach((it, i) => this.place(it, it.center, [t * it.spin, 0.35 * i, 0.22 * (i - 1)], it.s3));
    this.groundRings.forEach((it, i) => this.place(it, it.center, [t * (0.03 + i * 0.015), 0, 0], it.s3));
    this.orbiters.forEach((it) => { const a = t * (0.35 + it.k * 0.12) + it.k * 2.1; const R = 22 + it.k * 5; this.place(it, [Math.cos(a) * R, 36 - it.k * 3 + Math.sin(a * 1.3) * 1.2, -14 + Math.sin(a) * R], [0, 0, 0], it.s3); });
    // átomo: nível de energia e rotação do núcleo
    this.atomLevel += (P.atom - this.atomLevel) * (1 - Math.exp(-dt * 3));
    const lvl = 0.85 + (this.atomLevel - 1) * 0.42;
    this.atomPart.p = [1.0, lvl, 0, 0];
    this.shells.forEach((it, k) => this.place(it, PLACES.atom, [k * 2.09, 0, k * 1.05 + 0.5], [lvl * (1 + k * 0.55), 1, lvl * (1 + k * 0.55) * 0.62]));
    this.atomGroup.forEach((it, i) => { const a = t * 0.8; const b = it.base; const x = b[0] * Math.cos(a) + b[2] * Math.sin(a), z = -b[0] * Math.sin(a) + b[2] * Math.cos(a); this.place(it, [PLACES.atom[0] + x, PLACES.atom[1] + b[1], PLACES.atom[2] + z], [0, 0, 0], it.s3); });
    // oscilador massa-mola
    const w = 2.6, amp = 0.55, len = 1.75 + amp * Math.cos(w * t);
    this.place(this.spring, [this.cradle.x, this.springTop - len, this.springZ], [0, 0, 0], [1, len, 1]);
    this.spring.center = [this.cradle.x, this.springTop - len / 2, this.springZ];
    this.place(this.springMass, [this.cradle.x, this.springTop - len - 0.25, this.springZ], [0, 0, 0], [0.7, 0.45, 0.7]);
    // pêndulo de Newton: o período depende do comprimento do fio
    const Lm = P.pend, Lvis = 1.4 + (Lm - 0.3) * 1.5, omega = Math.sqrt(9.8 / Lm);
    const s = ((omega * t) / Math.PI) % 2, th0 = 0.62;
    const swing = s < 1 ? th0 * Math.sin(Math.PI * s) : -th0 * Math.sin(Math.PI * (s - 1));
    for (let i = 0; i < 5; i++) {
      const th = (i === 0 && swing > 0) ? swing : (i === 4 && swing < 0) ? swing : 0;
      const pz = this.cradle.z + (i - 2) * 0.6, py = this.cradle.y;
      const bx = this.cradle.x, by = py - Math.cos(th) * Lvis, bz = pz + Math.sin(th) * Lvis;
      this.place(this.balls[i], [bx, by, bz], [0, 0, 0], 0.3);
      this.place(this.strings[i], [bx, (py + by) / 2, (pz + bz) / 2], [0, -th, 0].length ? [0, th, 0] : [0, 0, 0], [0.012, Lvis, 0.012]);
      this.strings[i].model = modelAlongY([bx, py, pz], [bx, by, bz], 0.011); this.strings[i].s3 = [1, 1, 1];
    }
    this.cradleInfo = { T: 2 * Math.PI * Math.sqrt(Lm / 9.8) };
    // bobina de Tesla: arcos conforme a "tensão"
    const V = P.tesla, tt = this.teslaTop;
    this.bolts.forEach((b, i) => {
      const active = i < Math.round(1 + V * 4.0);
      const rod = this.teslaRods[i % this.teslaRods.length];
      const ang = t * 1.7 + i * 1.9, far = [tt[0] + Math.cos(ang) * (1.0 + V * 1.6), tt[1] + 0.2 + Math.sin(ang * 1.3) * 0.8, tt[2] + Math.sin(ang) * (1.0 + V * 1.6)];
      b.a = [tt[0] + Math.cos(ang) * 0.55, tt[1] + 0.12, tt[2] + Math.sin(ang) * 0.55]; b.b = i % 2 === 0 ? rod : far; b.center = b.a;
      b.p = [0.55 + V * 0.9, active ? 0.4 + V * 0.9 : 0, 0.3 - V * 0.15, i * 0.19]; b.amt = active ? 1 : 0;
    });
    this.teslaLight.color = [0.6, 0.35, 1.0].map((c) => c * (6 + V * 55));
    // espectro do prisma
    const angI = P.prism, base = this.prismPos, ent = [base[0] + 0.08, base[1], base[2]];
    const dirIn = [Math.cos(angI), 0, Math.sin(angI)];
    const A = [base[0] - 0.8 - Math.cos(angI) * 0, base[1], base[2] - Math.sin(angI) * 0.8];
    const entry = [base[0] - 0.12, base[1], base[2]];
    const A0 = v3.sub(entry, v3.scale(dirIn, 0.9));
    this.beamIn.forEach((it) => { it.model = modelBetween(A0, entry, 0.05, this.beamIn.indexOf(it)); });
    const dev = 0.42 + 0.9 * Math.abs(Math.sin(angI * 1.3)) * 0.4 + angI * 0.25;
    this.spectrum.forEach((pair, i) => {
      const f = i / 6, ang = dev + (f - 0.5) * 0.34 + angI * 0.2;
      const out = [base[0] + 0.28, base[1], base[2]];
      const end = [out[0] + Math.cos(ang) * 2.7, out[1], out[2] + Math.sin(ang) * 2.7 * 0.0 + (-Math.sin(ang)) * 2.7];
      pair.forEach((it, m) => { it.model = modelBetween(out, end, 0.04, m); });
    });
    // molécula holográfica
    const mol = MOLECULES[P.mol] || MOLECULES.h2o, rot = t * 0.55;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const tc = Math.cos(0.6), ts = Math.sin(0.6);
    const pos = mol.atoms.map(([el, x, y, z]) => { const rx = x * cr + z * sr, rz = -x * sr + z * cr, ty = y * tc - rz * ts, tz = y * ts + rz * tc; return [this.molPos[0] + rx * mol.scale * 0.5, this.molPos[1] + ty * mol.scale * 0.5, this.molPos[2] + tz * mol.scale * 0.5]; });
    this.molSpheres.forEach((it, i) => {
      if (i >= mol.atoms.length) { this.place(it, this.molPos, [0, 0, 0], 0.0001); return; }
      const el = mol.atoms[i][0]; const rad = el === 'H' ? 0.17 : el === 'O' ? 0.3 : 0.27;
      it.mat.color = CPK[el]; it.mat.emit = CPK[el].map((c) => c * (el === 'C' ? 0.25 : 0.6)); this.place(it, pos[i], [0, 0, 0], rad * mol.scale * 0.42 + 0.03);
    });
    this.molBonds.forEach((it, i) => {
      if (i >= mol.bonds.length) { this.place(it, this.molPos, [0, 0, 0], 0.0001); return; }
      const [a, b] = mol.bonds[i]; it.model = modelAlongY(pos[a], pos[b], 0.04); it.s3 = [1, 1, 1]; it.center = v3.scale(v3.add(pos[a], pos[b]), 0.5);
    });
    this.molCurrent = mol;
    this.liquid.mat.color = this.liquidColor; this.liquid.mat.emit = this.liquidColor.map((c) => c * 0.8);
    // luzes que piscam
    for (const l of this.lights) l.on = l.flicker ? 1 + (Math.sin(t * 23 + l.seed) * 0.5 + Math.sin(t * 7.3 + l.seed * 2) * 0.5) * l.flicker : 1;
    // consoles
    for (const it of this.items) if (it.blink) { const k = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * it.blink * 3 + it.blink * 9)); it.mat.emit = it.baseEmit.map((c) => c * k); }
  }

  /* ===================== DESENHO ===================== */
  selectLights(cam) {
    const U = this.U, list = [];
    for (const l of this.lights) {
      if (l.zone === 'out' && cam[2] < -6) continue; if (l.zone === 'in' && cam[2] > 18) continue;
      const d = Math.hypot(l.pos[0] - cam[0], l.pos[1] - cam[1], l.pos[2] - cam[2]);
      list.push({ l, s: l.zone === 'out' && l.r > 100 ? -1e6 : d - l.r * 0.4 });
    }
    list.sort((a, b) => a.s - b.s);
    const n = Math.min(list.length, this.q.lights || 6);
    for (let i = 0; i < 8; i++) {
      const L = i < n ? list[i].l : null;
      U.uLP[i * 4] = L ? L.pos[0] : 0; U.uLP[i * 4 + 1] = L ? L.pos[1] : 0; U.uLP[i * 4 + 2] = L ? L.pos[2] : 0; U.uLP[i * 4 + 3] = L ? L.r : 1;
      U.uLC[i * 3] = L ? L.color[0] * L.on : 0; U.uLC[i * 3 + 1] = L ? L.color[1] * L.on : 0; U.uLC[i * 3 + 2] = L ? L.color[2] * L.on : 0;
    }
    U.uNL = n;
  }

  visible(it, cam, outside) {
    if (it.where === 'out' && !outside) return false;
    if (it.where === 'in' && cam[2] > 72) return false;
    const c = it.center, d = Math.hypot(c[0] - cam[0], c[1] - cam[1], c[2] - cam[2]);
    return d - it.radius < it.maxDist;
  }

  render(fr) {
    const e = this.engine, gl = this.gl, U = this.U, cam = fr.cam, P = this.p;
    const cp = cam.position, outside = cp[2] > -8;
    U.uViewProj = cam.viewProj; U.uCam = cp; U.uTime = fr.time; U.uFocal = fr.focal;
    this.selectLights(cp);
    const pass = (list, fn) => { for (const it of list) if (this.visible(it, cp, outside)) fn(it); };
    // céu
    if (cp[2] > -45) e.draw(e.quad, P.sky, { uInvViewProj: cam.invViewProj, uCam: cp, uTime: fr.time }, { depthTest: false, depthWrite: false, cull: 'none' });
    // opacos
    pass(this.opaque, (it) => {
      if (it.kind === 'mesh') this.drawMesh(it, false);
      else if (it.kind === 'screen') this.drawScreen(it, 'none');
    });
    // translúcidos, do mais longe para o mais perto
    const gl2 = this.glass.filter((it) => this.visible(it, cp, outside)).map((it) => ({ it, d: Math.hypot(it.center[0] - cp[0], it.center[1] - cp[1], it.center[2] - cp[2]) })).sort((a, b) => b.d - a.d);
    for (const { it } of gl2) { if (it.kind === 'mesh') this.drawMesh(it, true); else if (it.kind === 'screen') this.drawScreen(it, 'alpha'); }
    // aditivos
    for (const it of this.add) {
      if (!this.visible(it, cp, outside)) continue;
      const hl = this.highlight[it.pick] || 0;
      switch (it.kind) {
        case 'holo': {
          const prog = it.prog === 'wave' ? P.wave : P.holo;
          Object.assign(U, { uModel: it.model, uScale: it.s3, uColor: it.color, uI: it.i, uGrid: it.grid, uHL: hl, uSep: this.params.waveSep, uFreq: this.params.waveFreq, uAmp: 0.12 });
          e.draw(it.geo, prog, U, { blend: 'add', depthWrite: false, cull: 'none' }); break;
        }
        case 'beam':
          Object.assign(U, { uModel: it.model, uColor: it.color, uI: it.i, uShaft: it.shaft, uSoft: it.soft });
          e.draw(it.geo, P.beam, U, { blend: 'add', depthWrite: false, cull: 'none' }); break;
        case 'screen': this.drawScreen(it, 'add'); break;
        case 'part': {
          if (!(it.amt > 0.001)) break;
          Object.assign(U, { uMode: it.mode, uA: it.a, uB: it.b, uP: it.p, uColor: it.color, uAmt: it.amt, uHL: hl });
          const count = it.scalable ? Math.max(8, Math.round(it.count * (fr.q.particles ?? 1))) : it.count;
          e.draw(it.geo, P.particles, U, { blend: 'add', depthWrite: false, cull: 'none', count });
          break;
        }
        default: break;
      }
    }
    // rótulos holográficos
    const right = [cam.view[0], cam.view[4], cam.view[8]], up = [cam.view[1], cam.view[5], cam.view[9]];
    for (const lb of this.labels) {
      const d = Math.hypot(lb.pos[0] - cp[0], lb.pos[1] - cp[1], lb.pos[2] - cp[2]);
      const hl = this.highlight[lb.id] || 0;
      const a = Math.max(smooth(26, 15, d) * smooth(5, 8, d) * 0.8, hl * 0.9 * smooth(2.5, 5, d));
      if (a < 0.02 || (lb.pos[2] < -4 && cp[2] > 30) || (lb.pos[2] > -4 && cp[2] < -10)) continue;
      const scale = 1 + d * 0.02;
      Object.assign(U, { uC: lb.pos, uSize: [lb.w * scale, lb.h * scale], uRight: right, uUp: up, uTex: lb.tex, uColor: [0.75, 0.95, 1.0], uA: a });
      e.draw(e.quad, P.label, U, { blend: 'alpha', depthTest: true, depthWrite: false, cull: 'none' });
    }
  }

  drawMesh(it, blend) {
    const U = this.U, m = it.mat;
    Object.assign(U, { uModel: it.model, uScale: it.s3, uColor: m.color, uColor2: m.color2, uEmit: m.emit, uMetal: m.metal, uRough: m.rough, uAlpha: m.alpha, uPat: m.pat, uPS: m.ps, uGlass: m.glass, uZone: m.zone, uHL: this.highlight[it.pick] || 0 });
    this.engine.draw(it.geo, this.p.mesh, U, { blend: blend ? 'alpha' : 'none', depthWrite: !blend, cull: 'none' });
  }
  drawScreen(it, blend) {
    const U = this.U;
    Object.assign(U, { uModel: it.model, uMode: it.mode, uI: it.i, uColor: it.color, uAspect: it.aspect, uTex: it.tex || null, uHL: this.highlight[it.pick] || 0 });
    this.engine.draw(it.geo, this.p.screen, U, { blend: blend === 'add' ? 'add' : blend === 'alpha' ? 'alpha' : 'none', depthWrite: blend === 'none', cull: 'none' });
  }

  /* ===================== OBJETOS SELECIONÁVEIS ===================== */
  pickables() {
    const P = PLACES, R = (id, ch, r, c) => ({ id, chapter: ch, radius: r, center: c || P[id] });
    const sp = this.spring?.center;
    return [
      R('atom', 1, 3.2), R('equations', 1, 5.5), R('magnet', 2, 1.6), R('spring', 2, 1.4, sp ? [P.spring[0], sp[1] - 0.2, P.spring[2]] : null), R('cradle', 2, 1.9, [P.cradle[0], 4.6, P.cradle[2]]), R('tesla', 2, 1.8, [P.tesla[0], 4.6, P.tesla[2]]), R('prism', 2, 1.6),
      R('flask', 3, 1.3, [11.2, 3.5, -34.0]), R('still', 3, 1.5), R('molecule', 3, 1.5), R('periodic', 3, 6.0),
      R('waves', 4, 2.4), R('lorenz', 4, 1.7), R('scope', 4, 3.6), R('circuit', 4, 3.6)
    ];
  }

  describe(id) {
    const P = this.params;
    const D = {
      atom: { kind: 'Física e Química · Estrutura da matéria', title: 'Átomo', body: 'Modelo didático de camadas (Bohr): elétrons em órbitas em volta de um núcleo. Na mecânica quântica real eles ocupam orbitais, regiões de probabilidade. Excite o átomo com o controle abaixo e veja as órbitas se expandirem.',
        facts: ['O núcleo reúne prótons (+) e nêutrons e concentra quase toda a massa', 'Os níveis de energia dos elétrons são quantizados', 'Um salto entre níveis emite ou absorve um fóton: E = h · f'],
        controls: [{ id: 'atom', type: 'range', label: 'Nível de excitação', min: 1, max: 3, step: 0.1, fmt: (v) => `n ≈ ${v.toFixed(1)}` }] },
      equations: { kind: 'Física · Painel', title: 'Equações fundamentais', body: 'Algumas das leis que organizam a Física: do movimento de Newton às equações de Maxwell, da termodinâmica do gás ideal à equação de Schrödinger.',
        facts: ['F = m·a relaciona força, massa e aceleração', 'E = m·c² iguala massa e energia', 'As equações de Maxwell unificam eletricidade, magnetismo e luz'] },
      magnet: { kind: 'Física · Eletromagnetismo', title: 'Ímã e linhas de campo', body: 'As linhas de campo magnético saem do polo norte e entram no polo sul. Onde elas ficam mais juntas, o campo é mais intenso, e elas nunca se cruzam.',
        facts: ['O campo de um ímã é um dipolo', 'A bússola se alinha às linhas de campo', 'A Terra também se comporta como um grande ímã'] },
      spring: { kind: 'Física · Oscilações', title: 'Oscilador massa-mola', body: 'Uma massa presa a uma mola oscila em movimento harmônico simples. A energia alterna entre potencial elástica (mola esticada) e cinética (massa em movimento).',
        facts: ['Período: T = 2π√(m/k)', 'Para pequenas oscilações, o período não depende da amplitude', 'Lei de Hooke: F = −k·x'] },
      cradle: { kind: 'Física · Mecânica', title: 'Pêndulo de Newton', body: 'Ao colidir, a esfera da ponta transfere momento linear e energia para a outra ponta, e as do meio ficam quase paradas. Mude o comprimento do fio: o período do pêndulo acompanha.',
        facts: ['Conservação do momento linear e da energia nas colisões elásticas', 'Período de um pêndulo simples: T = 2π√(L/g)', 'O período não depende da massa'],
        controls: [{ id: 'pend', type: 'range', label: 'Comprimento do fio', min: 0.3, max: 1.5, step: 0.05, fmt: (v) => `L = ${v.toFixed(2)} m  ·  T ≈ ${(2 * Math.PI * Math.sqrt(v / 9.8)).toFixed(2)} s` }] },
      tesla: { kind: 'Física · Eletricidade', title: 'Bobina de Tesla', body: 'Um transformador ressonante de alta frequência: o campo elétrico intenso ioniza o ar e abre canais de plasma, os arcos. Eles seguem o caminho de menor resistência até as hastes aterradas.',
        facts: ['Dois circuitos ressonantes acoplados (primário e secundário)', 'O ar vira plasma quando o campo ultrapassa ~3 MV/m', 'Nunca se aproxime de uma bobina real em funcionamento'],
        controls: [{ id: 'tesla', type: 'range', label: 'Tensão', min: 0, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` }] },
      prism: { kind: 'Física · Óptica', title: 'Prisma e dispersão da luz', body: 'O índice de refração do vidro depende da cor: o violeta desvia mais que o vermelho, e a luz branca se abre em um espectro. Gire o feixe de entrada e veja o leque se deslocar.',
        facts: ['Lei de Snell: n₁·sen θ₁ = n₂·sen θ₂', 'O arco-íris nasce do mesmo fenômeno nas gotas de chuva', 'O espectro visível vai de ~700 nm (vermelho) a ~400 nm (violeta)'],
        controls: [{ id: 'prism', type: 'range', label: 'Ângulo do feixe', min: -0.35, max: 0.35, step: 0.01, fmt: (v) => `${(v * 180 / Math.PI).toFixed(0)}°` }] },
      flask: { kind: 'Química · Ácidos e bases', title: 'Indicador de pH (repolho roxo)', body: 'As antocianinas do repolho roxo mudam de cor com a acidez: vermelho em meio ácido, violeta perto do neutro e verde-amarelado em meio muito básico. Arraste o controle para mudar o pH da solução.',
        facts: ['pH = −log[H⁺]: cada unidade é um fator 10 na concentração', 'pH < 7 ácido, 7 neutro, > 7 básico', 'O suco de limão tem pH ≈ 2; a água sanitária, ≈ 12'],
        controls: [{ id: 'ph', type: 'range', label: 'pH da solução', min: 1, max: 13, step: 0.1, fmt: (v) => `pH ${v.toFixed(1)} · ${v < 6.5 ? 'ácida' : v > 7.5 ? 'básica' : 'neutra'}` }] },
      still: { kind: 'Química · Separação de misturas', title: 'Destilação', body: 'O balão é aquecido pelo bico de Bunsen, o líquido de menor ponto de ebulição vaporiza primeiro, condensa na serpentina resfriada e é coletado no outro frasco.',
        facts: ['Separa misturas pela diferença nos pontos de ebulição', 'A água ferve a 100 °C ao nível do mar; o etanol, a ≈ 78 °C', 'É assim que se produz água destilada e se refina o petróleo'] },
      molecule: null,
      periodic: { kind: 'Química · Organização dos elementos', title: 'Tabela periódica', body: 'Os 118 elementos conhecidos ordenados por número atômico. Cada coluna é um grupo, com propriedades químicas parecidas, e cada linha é um período, que corresponde a uma camada eletrônica.',
        facts: ['18 grupos e 7 períodos, mais lantanídeos e actinídeos', 'Metais à esquerda, ametais à direita, gases nobres na última coluna', 'Os elementos do mesmo grupo têm o mesmo número de elétrons de valência'] },
      waves: { kind: 'Física · Ondas', title: 'Interferência de duas fontes', body: 'Duas fontes coerentes produzem ondas que se somam: onde as cristas se encontram a amplitude dobra (construtiva), onde crista encontra vale elas se cancelam (destrutiva). Ajuste a distância entre as fontes e a frequência.',
        facts: ['Construtiva: diferença de caminho = n·λ', 'Destrutiva: diferença de caminho = (n + ½)·λ', 'É o princípio das franjas do experimento de Young'],
        controls: [{ id: 'waveSep', type: 'range', label: 'Distância entre as fontes', min: 0.1, max: 0.8, step: 0.01, fmt: (v) => `${(v * 2).toFixed(2)} u` }, { id: 'waveFreq', type: 'range', label: 'Frequência', min: 0.4, max: 2.0, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` }] },
      lorenz: { kind: 'Física · Sistemas caóticos', title: 'Atrator de Lorenz', body: 'Três equações simples (dx/dt = σ(y − x), dy/dt = x(ρ − z) − y, dz/dt = xy − βz) geram uma trajetória que nunca se repete. Uma diferença minúscula nas condições iniciais leva a caminhos completamente distintos.',
        facts: ['Parâmetros clássicos: σ = 10, ρ = 28, β = 8/3', 'Modelo simplificado da convecção na atmosfera (Edward Lorenz, 1963)', 'Origem do chamado "efeito borboleta"'] },
      scope: { kind: 'Física · Eletrônica', title: 'Osciloscópio', body: 'Mostra como a tensão varia no tempo. Ondas de frequências diferentes se somam e formam formas complexas, que podem ser decompostas de volta em senos e cossenos (análise de Fourier).',
        facts: ['A frequência é o inverso do período: f = 1/T', 'O traço vem da composição de várias ondas', 'Usado para analisar sinais elétricos, som e sensores'] },
      circuit: { kind: 'Física · Eletricidade', title: 'Placa de circuito', body: 'As trilhas de cobre conduzem a corrente entre os componentes. Os pontos luminosos que correm pelas linhas representam a corrente elétrica, o movimento ordenado das cargas.',
        facts: ['Lei de Ohm: V = R·I', 'Potência elétrica: P = V·I', 'Em série a corrente é a mesma; em paralelo a tensão é a mesma'] }
    };
    if (id === 'molecule') {
      const m = MOLECULES[P.mol] || MOLECULES.h2o;
      return { kind: 'Química · Estrutura molecular', title: `${m.name} · ${m.formula}`, body: m.body, facts: m.facts,
        controls: [{ id: 'mol', type: 'choice', label: 'Molécula', options: [['h2o', 'H₂O'], ['co2', 'CO₂'], ['ch4', 'CH₄'], ['c6h6', 'C₆H₆']] }] };
    }
    return D[id] || null;
  }

  dispose() {
    for (const t of this.textures) this.gl.deleteTexture(t);
    this.textures = [];
  }
}

export { MOLECULES, phColor };
