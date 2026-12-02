/* Diário dos BNs — Laboratório Antigo: núcleo do mundo 3D.
   Guarda materiais, lotes estáticos por zona, objetos animados, luzes, halos, sombras de contato,
   partículas, letras e telas; escolhe o que desenhar conforme a posição da câmera. */
import { m4 } from '../cosmos/engine.js';
import * as G from './geometry.js';
import * as S from './shaders.js';
import { modelFrom } from './letters.js';

export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const M = (pos = [0, 0, 0], rot = [0, 0, 0], s = 1) => m4.compose(pos, rot[1], rot[0], s, rot[2]);

/* paleta de materiais (cores lineares) */
export const MAT = {
  woodDark: { pat: 1, color: [0.15, 0.075, 0.035], color2: [0.06, 0.028, 0.012], rough: 0.42, ps: 1.3 },
  wood: { pat: 1, color: [0.30, 0.16, 0.07], color2: [0.14, 0.065, 0.025], rough: 0.36, ps: 1.2 },
  woodRed: { pat: 1, color: [0.28, 0.10, 0.05], color2: [0.12, 0.04, 0.018], rough: 0.33, ps: 1.1 },
  floor: { pat: 2, color: [0.27, 0.14, 0.06], color2: [0.11, 0.05, 0.02], rough: 0.4, extra: [0.17, 2.3, 0, 0] },
  wall: { pat: 4, color: [0.19, 0.095, 0.045], color2: [0.075, 0.095, 0.08], rough: 0.5, extra: [0, 0, 0, 0] },
  ceiling: { pat: 5, color: [0.16, 0.135, 0.10], rough: 0.95 },
  brass: { pat: 3, color: [0.80, 0.56, 0.25], color2: [0.20, 0.34, 0.27], metal: 1, rough: 0.28, ps: 1, extra: [0.3, 0, 0, 0] },
  brassClean: { pat: 3, color: [0.86, 0.62, 0.30], color2: [0.2, 0.34, 0.27], metal: 1, rough: 0.2, ps: 1, extra: [0.05, 0, 0, 0] },
  copper: { pat: 3, color: [0.82, 0.40, 0.22], color2: [0.18, 0.40, 0.33], metal: 1, rough: 0.3, ps: 1, extra: [0.4, 0, 0, 0] },
  bronze: { pat: 3, color: [0.55, 0.34, 0.15], color2: [0.17, 0.30, 0.24], metal: 1, rough: 0.34, ps: 1, extra: [0.5, 0, 0, 0] },
  iron: { pat: 12, color: [0.07, 0.07, 0.075], rough: 0.6, metal: 0.6 },
  black: { color: [0.018, 0.016, 0.015], rough: 0.25, metal: 0.1 },
  ivory: { color: [0.75, 0.70, 0.60], rough: 0.45 },
  glass: { color: [0.80, 0.88, 0.84], glass: 1, alpha: 0.10, rough: 0.05 },
  glassGreen: { color: [0.35, 0.55, 0.35], glass: 1, alpha: 0.22, rough: 0.05 },
  glassAmber: { color: [0.75, 0.42, 0.12], glass: 1, alpha: 0.35, rough: 0.05 },
  slate: { pat: 8, color: [0.038, 0.075, 0.056], rough: 0.8 },
  leather: { pat: 17, color: [0.20, 0.07, 0.035], rough: 0.6 },
  leatherGreen: { pat: 17, color: [0.05, 0.13, 0.07], rough: 0.6 },
  velvet: { pat: 10, color: [0.30, 0.025, 0.03] },
  paper: { pat: 18, color: [0.80, 0.73, 0.58], extra: [22, 0, 0, 0] },
  enamel: { color: [0.05, 0.17, 0.10], rough: 0.22, metal: 0.05 },
  enamelIn: { color: [0.92, 0.88, 0.78], rough: 0.4 },
  marble: { pat: 14, color: [0.78, 0.75, 0.70], color2: [0.32, 0.30, 0.28], rough: 0.3, ps: 0.8 },
  stone: { pat: 14, color: [0.42, 0.38, 0.33], color2: [0.22, 0.2, 0.18], rough: 0.7, ps: 1.6 },
  books: { pat: 6, color: [0.3, 0.1, 0.05], extra: [0.3, 1, 0, 0] },
  coil: { pat: 11, ps: 1 },
  felt: { color: [0.05, 0.12, 0.07], rough: 0.95 },
  window: { pat: 13, extra: [2.0, 5.2, 0, 0], rough: 0.5 },
  rug: { pat: 16, color: [0.30, 0.05, 0.04], color2: [0.05, 0.06, 0.15], extra: [1.5, 0, 0, 0] },
  bulb: { pat: 15, color: [1, 0.9, 0.7], emit: [6.0, 3.6, 1.6] },
  chalk: { color: [0.86, 0.86, 0.82], rough: 0.95 },
  red: { color: [0.40, 0.03, 0.02], rough: 0.3 }
};
const DEF = { color: [0.8, 0.8, 0.8], color2: [0, 0, 0], emit: [0, 0, 0], metal: 0, rough: 0.6, alpha: 1, pat: 0, ps: 1, glass: 0, grain: 0, extra: [0, 0, 0, 0], tex: null, reveal: 1, hl: 0 };
let texSeq = 1;

export class World {
  constructor(engine, quality) {
    this.e = engine; this.gl = engine.gl; this.q = quality;
    const e = engine;
    this.P = {
      mesh: e.program(S.mesh.vs, S.mesh.fs), letters: e.program(S.letters.vs, S.letters.fs), screen: e.program(S.screen.vs, S.screen.fs),
      particles: e.program(S.particles.vs, S.particles.fs), glow: e.program(S.glow.vs, S.glow.fs), decal: e.program(S.decal.vs, S.decal.fs)
    };
    this.unit = { box: G.box(), plane: G.plane(), cyl: G.cylinder(24), cyl12: G.cylinder(12), sphere: G.sphere(24, 16), sphereLo: G.sphere(12, 8) };
    this.gpu = new Map();
    this.batches = new Map(); this.items = []; this.lights = []; this.halos = []; this.decals = []; this.parts = []; this.picks = []; this.letterSets = [];
    this.zones = {}; this.zone = 'A0'; this.textures = []; this.updaters = [];
    this.U = {
      uViewProj: null, uCam: [0, 0, 0], uTime: 0, uNL: 0, uLP: new Float32Array(32), uLC: new Float32Array(24), uLD: new Float32Array(32),
      uSunDir: [0, 0, 0], uSunCol: [0, 0, 0], uWinA: new Float32Array(32), uNWA: 0, uWinB: new Float32Array(32), uNWB: 0, uWall: [-8, -52, 40, 41],
      uOcc0: new Float32Array(40), uOcc1: new Float32Array(40), uNO: 0, uAmbUp: [0, 0, 0], uAmbDn: [0, 0, 0], uHaze: [0, 0, 0, 0], uScat: [0, 0], uFocal: 800
    };
    // geometria instanciada dos halos e das sombras de contato
    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    this.glowCap = 160; this.glowData = { pos: new Float32Array(this.glowCap * 3), sz: new Float32Array(this.glowCap * 2), col: new Float32Array(this.glowCap * 3) };
    this.glowGeo = e.geometry({ attributes: { aPos: { data: quad, size: 2 }, aGPos: { data: this.glowData.pos, size: 3, divisor: 1 }, aGSz: { data: this.glowData.sz, size: 2, divisor: 1 }, aGCol: { data: this.glowData.col, size: 3, divisor: 1 } }, mode: this.gl.TRIANGLE_STRIP, count: 4 });
    this.dynDecalCap = 96; this.dynDecal = { pos: new Float32Array(this.dynDecalCap * 4), sz: new Float32Array(this.dynDecalCap * 4) };
    this.dynDecalGeo = e.geometry({ attributes: { aPos: { data: quad, size: 2 }, aDPos: { data: this.dynDecal.pos, size: 4, divisor: 1 }, aDSz: { data: this.dynDecal.sz, size: 4, divisor: 1 } }, mode: this.gl.TRIANGLE_STRIP, count: 4 });
    this.cubeGeo = this.upload(this.unit.box);
  }

  /* ---------- registro de zonas ---------- */
  defineZone(id, o) { this.zones[id] = { id, occl: [], decals: [], ...o }; }
  at(id) { this.zone = id; return this; }

  /* ---------- criação ---------- */
  upload(mesh) { let g = this.gpu.get(mesh); if (!g) { g = G.upload(this.e, mesh); this.gpu.set(mesh, g); } return g; }
  texture(canvas, o) { const t = G.canvasTexture(this.gl, canvas, o); t.__id = texSeq++; this.textures.push(t); return t; }
  add(mesh, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, o = {}) {
    const m = { ...DEF, ...mat };
    const s3 = Array.isArray(scale) ? scale : [scale, scale, scale];
    const local = M(pos, rot, s3);
    const zone = o.zone || this.zone;
    if (o.dyn || o.parent || m.glass || m.tex || o.pick || o.deform || m.alpha < 1) {
      const it = { geo: this.upload(mesh), mat: m, local, model: local, s3, zone, parent: o.parent || null, cull: o.cull ?? (m.glass ? false : !o.twoSided), pass: (m.glass || m.alpha < 1) ? 'glass' : 'opaque', pick: o.pick || null, deform: o.deform || 0, defP: o.defP || [0, 0, 0, 0], hidden: false, center: pos.slice(), visibleFn: o.visible };
      this.items.push(it); return it;
    }
    const key = zone + '|' + JSON.stringify(m) + '|' + (o.twoSided ? 'n' : 'c');
    let b = this.batches.get(key);
    if (!b) { b = { batch: new G.Batch(), mat: m, zone, cull: !o.twoSided }; this.batches.set(key, b); }
    b.batch.add(mesh, local, s3);
    return null;
  }
  box(mat, pos, size, rot, o) { return this.add(this.unit.box, mat, pos, rot, size, o); }
  bbox(mat, pos, size, b = 0.02, rot, o) { return this.add(G.bevelBox(size[0], size[1], size[2], b), mat, pos, rot, 1, o); }
  cyl(mat, pos, r, h, rot, o) { return this.add(this.unit.cyl, mat, pos, rot, [r, h, r], o); }
  ball(mat, pos, r, o) { return this.add(this.unit.sphere, mat, pos, [0, 0, 0], r, o); }
  lathe(mat, profile, pos, rot, s = 1, o, seg = 28) { return this.add(G.lathe(profile, seg), mat, pos, rot, s, o); }
  tube(mat, pts, r, o, sides = 8) { return this.add(G.tube(pts, r, sides), mat, [0, 0, 0], [0, 0, 0], 1, o); }
  torus(mat, pos, R, r, rot, o, opts = {}) { return this.add(G.torus(R, r, opts), mat, pos, rot, 1, o); }
  /* placa plana com textura (papel, cartaz, placa de latão) */
  sign(tex, pos, rot, size, mat = {}, o = {}) { return this.add(this.unit.plane, { pat: 9, color: [1, 1, 1], rough: 0.7, ...mat, tex }, pos, rot, [size[0], size[1], 1], { twoSided: true, ...o }); }
  light(pos, r, color, o = {}) {
    const l = { pos, r, color, zone: o.zone || this.zone, spot: o.spot || null, cos: o.cos ?? -2, flicker: o.flicker || 0, seed: (this.lights.length * 7.31) % 10, on: 1, k: 1, prio: o.prio || 0 };
    this.lights.push(l); return l;
  }
  halo(pos, size, color, intensity = 1, o = {}) { const h = { pos, size, color, i: intensity, zone: o.zone || this.zone, light: o.light || null, k: 1 }; this.halos.push(h); return h; }
  shadow(x, y, z, rx, rz = rx, s = 0.5, rot = 0, o = {}) { (this.zones[o.zone || this.zone].decals).push([x, y + 0.004, z, rot, rx, rz, s, 0]); }
  occluder(min, max, o = {}) { this.zones[o.zone || this.zone].occl.push([min, max]); }
  part(mode, count, o) {
    const fn = o.init || ((i, p, d, r) => { p[i * 3] = r(); p[i * 3 + 1] = r(); p[i * 3 + 2] = r(); d[i * 4] = r(); d[i * 4 + 1] = r(); d[i * 4 + 2] = r(); d[i * 4 + 3] = r(); });
    let s = 9 + this.parts.length * 13; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const p = new Float32Array(count * 3), d = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) fn(i, p, d, r);
    const geo = this.e.geometry({ attributes: { aPos: { data: p, size: 3 }, aData: { data: d, size: 4 } }, mode: this.gl.POINTS, count });
    const it = { geo, mode, count, a: o.a || [0, 0, 0], b: o.b || [0, 0, 0], p: o.p || [1, 1, 1, 0], color: o.color || [1, 1, 1], amt: o.amt ?? 1, zone: o.zone || this.zone, scalable: o.scalable !== false, dynamic: o.dynamic || null };
    this.parts.push(it); return it;
  }
  pick(id, o) { const p = { id, zone: o.zone || this.zone, ...o }; this.picks.push(p); return p; }
  onUpdate(fn) { this.updaters.push(fn); }

  finalize() {
    for (const b of this.batches.values()) { b.geo = b.batch.upload(this.e); b.batch = null; }
    for (const z of Object.values(this.zones)) {
      if (!z.decals.length) continue;
      const n = z.decals.length, pos = new Float32Array(n * 4), sz = new Float32Array(n * 4);
      z.decals.forEach((d, i) => { pos.set(d.slice(0, 4), i * 4); sz.set([d[4], d[5], d[6], 0], i * 4); });
      z.decalGeo = this.e.geometry({ attributes: { aPos: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 }, aDPos: { data: pos, size: 4, divisor: 1 }, aDSz: { data: sz, size: 4, divisor: 1 } }, mode: this.gl.TRIANGLE_STRIP, count: 4 });
      z.decalN = n;
    }
    this.batchList = [...this.batches.values()];
  }

  /* ---------- quadro ---------- */
  update(st) {
    this.time = st.time;
    for (const l of this.lights) {
      l.on = l.flicker && st.flicker ? 1 + (Math.sin(st.time * 23 + l.seed) * 0.5 + Math.sin(st.time * 7.3 + l.seed * 2) * 0.5) * l.flicker : 1;
    }
    for (const fn of this.updaters) fn(st);
    for (const it of this.items) if (it.parent) it.model = m4.multiply(it.parent.m, it.local);
  }

  visibleZones(cam) {
    if (this.zoneResolver) return this.zoneResolver(cam); // outras salas (ex.: laboratório de Física) definem suas zonas
    const [x, y, z] = cam;
    let id;
    if (x >= 41.3 && z < -27) {
      const bx = [[62, 'B0'], [78, 'B1'], [94, 'B2'], [108, 'B3'], [124, 'B4'], [136, 'B5'], [1e9, 'B6']];
      id = bx.find(([lim]) => x < lim)[1];
    } else if (z < -8.2 && x > 17) id = 'AU';
    else id = x < 10.5 ? 'A0' : x < 22.5 ? 'A1' : 'A2';
    const near = { A0: ['A0', 'A1'], A1: ['A0', 'A1', 'A2'], A2: ['A1', 'A2', 'AU'], AU: ['A2', 'AU', 'B0'], B0: ['AU', 'B0', 'B1'], B1: ['B0', 'B1', 'B2'], B2: ['B1', 'B2', 'B3'], B3: ['B2', 'B3', 'B4'], B4: ['B3', 'B4', 'B5'], B5: ['B4', 'B5', 'B6'], B6: ['B5', 'B6'] };
    return { id, set: new Set(near[id] || [id]) };
  }

  prepareUniforms(fr) {
    const U = this.U, cp = fr.cam.position;
    U.uViewProj = fr.cam.viewProj; U.uCam = cp; U.uTime = fr.time; U.uFocal = fr.focal;
    const vis = fr.vis;
    // luzes mais relevantes (distância, com prioridade para as importantes)
    const list = [];
    for (const l of this.lights) {
      if (!vis.set.has(l.zone)) continue;
      const d = Math.hypot(l.pos[0] - cp[0], l.pos[1] - cp[1], l.pos[2] - cp[2]);
      list.push([d - l.r * 0.5 - l.prio, l]);
    }
    list.sort((a, b) => a[0] - b[0]);
    const n = Math.min(list.length, this.q.lights || 8);
    for (let i = 0; i < 8; i++) {
      const L = i < n ? list[i][1] : null;
      U.uLP.set(L ? [L.pos[0], L.pos[1], L.pos[2], L.r] : [0, 0, 0, 1], i * 4);
      const k = L ? L.on * L.k : 0;
      U.uLC.set(L ? [L.color[0] * k, L.color[1] * k, L.color[2] * k] : [0, 0, 0], i * 3);
      U.uLD.set(L && L.spot ? [L.spot[0], L.spot[1], L.spot[2], L.cos] : [0, -1, 0, -2], i * 4);
    }
    U.uNL = n;
    // oclusores do sol nas zonas visíveis
    let k = 0;
    for (const zid of vis.set) for (const [a, b] of this.zones[zid]?.occl || []) { if (k >= 10) break; U.uOcc0.set([a[0], a[1], a[2], 0], k * 4); U.uOcc1.set([b[0], b[1], b[2], 0], k * 4); k++; }
    U.uNO = k;
  }

  render(fr) {
    const e = this.e, U = this.U, P = this.P, cp = fr.cam.position, vis = fr.vis;
    this.prepareUniforms(fr);
    this._decals = [];
    // opacos estáticos (lotes por zona)
    for (const b of this.batchList) {
      if (!vis.set.has(b.zone)) continue;
      this.setMat(b.mat, null, [1, 1, 1]);
      U.uModel = IDENT; U.uScale = ONE; U.uLScale = ONE; U.uDeform = 0;
      e.draw(b.geo, P.mesh, U, { cull: b.cull ? 'back' : 'none' });
    }
    // opacos animados
    const glassList = [];
    for (const it of this.items) {
      if (it.hidden || !vis.set.has(it.zone) || (it.visibleFn && !it.visibleFn())) continue;
      if (it.pass === 'glass') { glassList.push(it); continue; }
      this.drawItem(it);
    }
    // letras 3D
    for (const set of this.letterSets) if (vis.set.has(set.zone) && set.visible !== false) this.drawLetters(set, fr);
    // telas
    for (const sc of this.screens || []) if (vis.set.has(sc.zone) && !sc.hidden) this.drawScreen(sc, fr);
    // sombras de contato
    for (const zid of vis.set) { const z = this.zones[zid]; if (z?.decalGeo) e.draw(z.decalGeo, P.decal, { uViewProj: U.uViewProj }, { blend: 'alpha', depthWrite: false, cull: 'none', instances: z.decalN }); }
    this.setDynamicDecals(this._decals);
    if (this.dynDecalN) e.draw(this.dynDecalGeo, P.decal, { uViewProj: U.uViewProj }, { blend: 'alpha', depthWrite: false, cull: 'none', instances: this.dynDecalN });
    // vidros, do mais longe ao mais perto
    glassList.sort((a, b) => dist2(b.model, cp) - dist2(a.model, cp));
    for (const it of glassList) this.drawItem(it, true);
    // aditivos: partículas e halos
    for (const it of this.parts) {
      if (!vis.set.has(it.zone) || !(it.amt > 0.001)) continue;
      if (it.dynamic) it.dynamic(this, it);
      Object.assign(U, { uMode: it.mode, uA: it.a, uB: it.b, uP: it.p, uColor: it.color, uAmt: it.amt * (fr.partAmt ?? 1) });
      const count = it.scalable ? Math.max(4, Math.round(it.count * (this.q.particles ?? 1))) : it.count;
      e.draw(it.geo, P.particles, U, { blend: 'add', depthWrite: false, cull: 'none', count });
    }
    this.drawHalos(fr);
  }

  setMat(m, it, s3) {
    const U = this.U;
    U.uColor = m.color; U.uColor2 = m.color2; U.uEmit = m.emit; U.uMetal = m.metal; U.uRough = m.rough; U.uAlpha = m.alpha;
    U.uPat = m.pat; U.uPS = m.ps; U.uGlass = m.glass; U.uGrain = m.grain; U.uExtra = m.extra; U.uReveal = m.reveal; U.uHL = it?.hl || m.hl || 0;
    U.uTex = m.tex || this.textures[0] || null;
  }
  drawItem(it, glass = false) {
    const U = this.U;
    this.setMat(it.mat, it, it.s3);
    U.uModel = it.model; U.uScale = it.s3; U.uLScale = it.s3; U.uDeform = it.deform; U.uDefP = it.defP;
    this.e.draw(it.geo, this.P.mesh, U, { blend: glass ? 'alpha' : 'none', depthWrite: !glass, cull: it.cull ? 'back' : 'none' });
  }

  drawHalos(fr) {
    const vis = fr.vis, D = this.glowData; let n = 0;
    for (const h of this.halos) {
      if (n >= this.glowCap || !vis.set.has(h.zone)) continue;
      const k = h.i * h.k * (h.light ? h.light.on * h.light.k : 1);
      if (k < 0.01) continue;
      D.pos.set(h.pos, n * 3); D.sz.set([h.size, k], n * 2); D.col.set(h.color, n * 3); n++;
    }
    if (!n) return;
    const gl = this.gl, b = this.glowGeo.buffers;
    gl.bindBuffer(gl.ARRAY_BUFFER, b.aGPos.buf); gl.bufferData(gl.ARRAY_BUFFER, D.pos, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.aGSz.buf); gl.bufferData(gl.ARRAY_BUFFER, D.sz, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.aGCol.buf); gl.bufferData(gl.ARRAY_BUFFER, D.col, gl.DYNAMIC_DRAW);
    const v = fr.cam.view;
    this.e.draw(this.glowGeo, this.P.glow, { uViewProj: this.U.uViewProj, uRight: [v[0], v[4], v[8]], uUp: [v[1], v[5], v[9]], uCam: fr.cam.position }, { blend: 'add', depthWrite: false, cull: 'none', instances: n });
  }

  /* sombras de contato que se movem (letras, peças) */
  setDynamicDecals(list) {
    const n = Math.min(list.length, this.dynDecalCap), D = this.dynDecal;
    for (let i = 0; i < n; i++) { D.pos.set(list[i].slice(0, 4), i * 4); D.sz.set([list[i][4], list[i][5], list[i][6], 0], i * 4); }
    this.dynDecalN = n;
    if (!n) return;
    const gl = this.gl, b = this.dynDecalGeo.buffers;
    gl.bindBuffer(gl.ARRAY_BUFFER, b.aDPos.buf); gl.bufferData(gl.ARRAY_BUFFER, D.pos, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.aDSz.buf); gl.bufferData(gl.ARRAY_BUFFER, D.sz, gl.DYNAMIC_DRAW);
  }

  /* ---------- letras 3D ---------- */
  addLetters(set, atlasTex, mat, zone) {
    set.zone = zone; set.tex = atlasTex; set.mat = mat; set.tau = 0; set.bob = 1;
    this.letterSets.push(set);
    return set;
  }
  drawLetters(set, fr) {
    const U = this.U, A = set.atlas, poses = set.poses(set.tau, set._poses || (set._poses = []));
    const steps = this.q.letterSteps || 48;
    const decals = [];
    set.pieces.forEach((pc, i) => {
      let ps = poses[i]; if (!ps) return;
      let pos = ps.pos, q = ps.q;
      if (set.bob > 0.001) { // flutuação suave enquanto estão suspensas
        const L = set.letters[pc.letter]; const t = fr.time;
        pos = [pos[0], pos[1] + Math.sin(t * 1.1 + L.index * 0.7) * 0.035 * set.bob, pos[2]];
      }
      const model = modelFrom(pos, q, pc._m || (pc._m = new Float32Array(16)));
      const inv = m4.invert(model);
      const gl = pc.gl;
      const seeds = new Float32Array(16);
      if (pc.seeds) pc.seeds.forEach((s, k) => { seeds[k * 2] = s[0]; seeds[k * 2 + 1] = s[1]; });
      Object.assign(U, {
        uModel: model, uInvModel: inv, uBoxMin: pc.box[0], uBoxMax: pc.box[1], uSDF: set.tex, uAtlas: [A.W, A.H], uCellO: [gl.cx, gl.cy], uInkC: gl.inkC,
        uCell: A.cell, uMPerPx: set.mPerPx, uRange: A.range, uPieceOff: pc.off, uSeeds: seeds, uNSeeds: pc.seeds ? pc.seeds.length : 0, uSeedIdx: pc.seedIdx,
        uHalfD: set.halfD, uBevel: Math.min(0.02, set.halfD * 0.2), uSteps: steps, uColor: set.mat.color, uPatina: set.mat.patina, uRaw: set.mat.raw,
        uMetal: set.mat.metal, uRough: set.mat.rough, uPatAmt: set.mat.patAmt, uHL: 0, uFade: 1
      });
      this.e.draw(this.cubeGeo, this.P.letters, U, { cull: 'back' });
      const hgt = pos[1] - set.floorY; const r = Math.max(pc.half[0], pc.half[1]) * 1.1;
      decals.push([pos[0], set.floorY + 0.006, pos[2], 0, r * (1 + hgt * 0.25), r * 0.7 * (1 + hgt * 0.25), clamp(0.55 - hgt * 0.14, 0.05, 0.55)]);
    });
    (this._decals || (this._decals = [])).push(...decals);
  }

  /* ---------- telas ---------- */
  addScreen(sc) { (this.screens || (this.screens = [])).push({ zone: this.zone, i: 1, tint: [1, 1, 1], p: [0, 0, 0, 0], hl: 0, ...sc, geo: this.upload(sc.mesh) }); return this.screens.at(-1); }
  drawScreen(sc, fr) {
    const model = sc.parent ? m4.multiply(sc.parent.m, sc.local) : sc.local;
    Object.assign(this.U, { uModel: model, uTex: sc.tex, uMode: sc.mode, uI: sc.i, uTint: sc.tint, uP: sc.p, uHL: sc.hl });
    this.e.draw(sc.geo, this.P.screen, this.U, { cull: 'none', blend: sc.blend || 'none', depthWrite: !sc.blend });
  }

  dispose() {
    for (const r of [...this.e.resources]) if (r !== this.e.quad) this.e.release(r);
    for (const t of this.textures) this.gl.deleteTexture(t);
    this.textures = [];
  }
}
const IDENT = m4.identity(); const ONE = [1, 1, 1];
const dist2 = (m, c) => (m[12] - c[0]) ** 2 + (m[13] - c[1]) ** 2 + (m[14] - c[2]) ** 2;
