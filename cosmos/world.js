/* Diário dos BNs — construção do universo em capítulos.
   Cada capítulo cria seus recursos na GPU só quando a câmera se aproxima e os libera ao se afastar. */
import { m4, v3, rng, sphereGeometry, ringGeometry, rockGeometry } from './engine.js';
import * as S from './shaders.js';

/* ---------- Posições de referência (unidades da cena) ---------- */
export const PLACES = {
  sun: [150, 10, -720], sunR: 90,
  system: [-60, -20, -1750], systemR: 26,
  nebula: [0, 40, -2750],
  galaxy: [-420, -180, -3750], galaxyR: 720,
  bh: [80, 0, -4950], rs: 22,
  web: [0, 0, -7600]
};

/* Inclinação do disco de acreção (rotação mundo → referencial do disco) */
const DISK_TILT_X = 0.32, DISK_TILT_Z = -0.18;
export const diskModel = m4.compose(PLACES.bh, 0, DISK_TILT_X, 1, DISK_TILT_Z);
const diskRotInv = (() => { // inverso de uma rotação pura = transposta
  const m = m4.compose([0, 0, 0], 0, DISK_TILT_X, 1, DISK_TILT_Z);
  return new Float32Array([m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1]);
})();

/* ---------- Planetas do capítulo 3 ---------- */
export const PLANETS = [
  { id: 'ignea', name: 'Ígnea', type: 0, radius: 9, orbit: 95, speed: 0.045, phase: 0.6, tilt: 0.2, spin: 0.25, seed: 3.1,
    colors: [[0.32, 0.12, 0.06], [0.62, 0.32, 0.18], [0.85, 0.7, 0.55]], atmo: [1.0, 0.55, 0.35], atmoGain: 0.6,
    info: { kind: 'Planeta rochoso', facts: ['Superfície sólida com crateras de impacto', 'Atmosfera fina e poeirenta', 'Órbita mais próxima da estrela'], body: 'Planetas rochosos se formam nas regiões internas dos sistemas, onde o calor da estrela jovem evapora os gelos e só restam rochas e metais. As crateras guardam o histórico de colisões com asteroides.' } },
  { id: 'aurora', name: 'Aurora', type: 1, radius: 14, orbit: 150, speed: 0.03, phase: 2.2, tilt: 0.41, spin: 0.18, seed: 7.7, clouds: true,
    colors: [[0.04, 0.16, 0.42], [0.2, 0.42, 0.16], [0.55, 0.5, 0.38]], atmo: [0.35, 0.6, 1.0], atmoGain: 1.4,
    moons: [{ radius: 3.2, orbit: 30, speed: 0.4, seed: 2.0 }],
    info: { kind: 'Planeta oceânico', facts: ['Oceanos de água líquida e nuvens', 'Calotas de gelo nos polos', 'Uma lua em órbita'], body: 'A água líquida só é estável numa faixa de distâncias da estrela, a chamada zona habitável. A atmosfera espalha mais a luz azul, por isso o brilho azulado na borda iluminada.' } },
  { id: 'titan', name: 'Colosso', type: 2, radius: 34, orbit: 290, speed: 0.016, phase: 4.1, tilt: 0.05, spin: 0.35, seed: 1.9,
    colors: [[0.78, 0.62, 0.44], [0.52, 0.36, 0.25], [0.95, 0.9, 0.82]], atmo: [0.95, 0.8, 0.6], atmoGain: 0.8,
    moons: [{ radius: 4.5, orbit: 62, speed: 0.22, seed: 5.0 }, { radius: 2.8, orbit: 84, speed: 0.15, seed: 8.0 }],
    info: { kind: 'Gigante gasoso', facts: ['Composto principalmente de hidrogênio e hélio', 'Faixas de nuvens e uma grande tempestade', 'Rotação rápida achata os polos'], body: 'Gigantes gasosos não têm superfície sólida. As faixas coloridas são correntes de jato alternadas, e as tempestades podem durar séculos, como a Grande Mancha Vermelha de Júpiter.' } },
  { id: 'anelado', name: 'Anelado', type: 3, radius: 24, orbit: 400, speed: 0.011, phase: 1.0, tilt: 0.47, spin: 0.3, seed: 4.4, ring: [34, 66],
    colors: [[0.78, 0.74, 0.62], [0.62, 0.56, 0.45], [0.9, 0.88, 0.8]], atmo: [0.9, 0.85, 0.7], atmoGain: 0.5,
    info: { kind: 'Planeta com anéis', facts: ['Anéis de gelo e rocha', 'Divisões causadas por ressonâncias com luas', 'A sombra do planeta cobre parte dos anéis'], body: 'Os anéis são bilhões de fragmentos em órbita, cada um seguindo as leis de Kepler: os internos giram mais rápido que os externos. As falhas entre eles aparecem onde a gravidade de luas perturba as órbitas.' } }
];

export function planetPosition(p, time) {
  const a = p.phase + time * p.speed;
  const c = PLACES.system;
  return [c[0] + Math.cos(a) * p.orbit, c[1] + Math.sin(a * 0.5) * p.orbit * 0.03, c[2] + Math.sin(a) * p.orbit];
}

/* ---------- Corpos selecionáveis ---------- */
export function pickables(time) {
  const list = [
    { id: 'sun', chapter: 1, radius: PLACES.sunR, center: PLACES.sun, title: 'Supergigante azul-branca', kind: 'Estrela',
      facts: ['Superfície com granulação de convecção', 'Protuberâncias de plasma presas ao campo magnético', 'Brilho milhares de vezes maior que o do Sol'],
      body: 'Estrelas são esferas de plasma que convertem hidrogênio em hélio no núcleo por fusão nuclear. A energia sobe por convecção e aparece na superfície como células brilhantes (granulação). Arcos de plasma seguem as linhas do campo magnético.' },
    { id: 'system-star', chapter: 2, radius: PLACES.systemR * 1.3, center: PLACES.system, title: 'Estrela do sistema', kind: 'Estrela anã laranja',
      facts: ['Menor e mais fria que o Sol', 'Vive dezenas de bilhões de anos', 'Ilumina os planetas desta cena'],
      body: 'A cor de uma estrela indica a temperatura da superfície: estrelas laranja ficam por volta de 4 000 a 5 000 kelvin. A luz dela é a única fonte de iluminação dos planetas, por isso cada um tem um lado diurno e um noturno.' },
    ...PLANETS.map((p) => ({ id: p.id, chapter: 2, radius: p.radius * (p.ring ? 2.2 : 1.15), center: planetPosition(p, time), title: p.name, kind: p.info.kind, facts: p.info.facts, body: p.info.body })),
    { id: 'galaxy', chapter: 3, radius: PLACES.galaxyR * 0.55, center: PLACES.galaxy, title: 'Galáxia espiral', kind: 'Galáxia',
      facts: ['Centenas de bilhões de estrelas', 'Braços espirais com regiões de formação estelar (rosa)', 'O centro gira mais rápido que a borda'],
      body: 'Galáxias espirais têm um bojo central de estrelas antigas e braços onde nascem estrelas novas. A rotação diferencial e as ondas de densidade mantêm o desenho espiral. Na animação, as estrelas internas completam a volta antes das externas.' },
    { id: 'blackhole', chapter: 4, radius: PLACES.rs * 3.2, center: PLACES.bh, title: 'Buraco negro em rotação', kind: 'Buraco negro (visualização ilustrativa)',
      facts: ['Horizonte de eventos: nada escapa de dentro dele', 'Disco de acreção com gás a milhões de graus', 'A luz de trás é curvada e forma o anel brilhante'],
      body: 'A imagem é calculada traçando o caminho da luz perto de um buraco negro (aproximação de Schwarzschild). O lado do disco que vem em nossa direção fica mais brilhante e azulado (efeito Doppler relativístico). A ergosfera e o arrasto de referenciais de um buraco negro em rotação (Kerr) são mostrados de forma esquemática: é uma visualização didática, não uma observação real.' }
  ];
  return list;
}

/* ---------- Construção ---------- */
export class World {
  constructor(engine, quality) {
    this.e = engine;
    this.q = quality;
    this.chapters = new Map();
    this.programs = {};
    this.time = 0;
    this.highlight = {};
    this.buildGlobal();
  }

  prog(name, vs, fs) { return this.programs[name] ||= this.e.program(vs, fs); }

  buildGlobal() {
    const e = this.e, R = rng(42);
    this.p = {
      sky: this.prog('sky', S.sky.vs, S.sky.fs),
      stars: this.prog('stars', S.stars.vs, S.stars.fs),
      dust: this.prog('dust', S.dust.vs, S.dust.fs)
    };
    const n = Math.round(16000 * this.q.particles);
    const pos = new Float32Array(n * 3), data = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      // concentra mais estrelas perto do percurso e espalha o resto
      const near = R() < 0.55;
      pos[i * 3] = (R() - 0.5) * (near ? 1600 : 6000);
      pos[i * 3 + 1] = (R() - 0.5) * (near ? 1000 : 4000);
      pos[i * 3 + 2] = 700 - R() * 10500;
      const big = R() < 0.04;
      data[i * 4] = big ? 2.5 + R() * 3 : 0.6 + R() * 1.4;
      data[i * 4 + 1] = R();
      data[i * 4 + 2] = R();
      data[i * 4 + 3] = big ? 1 : 0;
    }
    this.starGeo = e.geometry({ attributes: { aPos: { data: pos, size: 3 }, aData: { data, size: 4 } }, mode: e.gl.POINTS });
    const d = Math.round(1800 * this.q.particles);
    const dp = new Float32Array(d * 3), dd = new Float32Array(d * 4);
    for (let i = 0; i < d; i++) { dp[i * 3] = R(); dp[i * 3 + 1] = R(); dp[i * 3 + 2] = R(); dd[i * 4] = 0.6 + R() * 1.6; dd[i * 4 + 1] = 0.3 + R() * 0.7; dd[i * 4 + 2] = R(); dd[i * 4 + 3] = R(); }
    this.dustGeo = e.geometry({ attributes: { aPos: { data: dp, size: 3 }, aData: { data: dd, size: 4 } }, mode: e.gl.POINTS });
    this.sphere = sphereGeometry(e, 96, 64);
    this.sphereLow = sphereGeometry(e, 40, 24);
  }

  /* qual capítulo está perto de cada trecho do percurso */
  ensure(active) {
    for (let i = 0; i < 6; i++) {
      const want = Math.abs(i - active) <= 1;
      if (want && !this.chapters.has(i)) this.chapters.set(i, this.buildChapter(i));
      if (!want && this.chapters.has(i)) this.releaseChapter(i);
    }
  }

  releaseChapter(i) {
    const ch = this.chapters.get(i);
    if (!ch) return;
    (ch.resources || []).forEach((r) => this.e.release(r));
    this.chapters.delete(i);
  }

  buildChapter(i) {
    const e = this.e, gl = e.gl, R = rng(100 + i), res = [];
    const keep = (r) => { res.push(r); return r; };
    const ch = { resources: res };
    const quad = e.quad;
    const inst = (count, fill) => { // atributos instanciados para quads
      const a = new Float32Array(count * 4), b = new Float32Array(count * 4);
      for (let k = 0; k < count; k++) fill(k, a, b);
      return keep(e.geometry({ attributes: { aPos: { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 }, aInst: { data: a, size: 4, divisor: 1 }, aData: { data: b, size: 4, divisor: 1 } }, mode: gl.TRIANGLE_STRIP, count: 4, instanceCount: count }));
    };
    void quad;

    if (i === 1 || i === 2) {
      this.p.star = this.prog('star', S.starSurface.vs, S.starSurface.fs);
      this.p.corona = this.prog('corona', S.corona.vs, S.corona.fs);
      this.p.ejecta = this.prog('ejecta', S.ejecta.vs, S.ejecta.fs);
    }
    if (i === 1) {
      this.p.prom = this.prog('prom', S.prominence.vs, S.prominence.fs);
      // arcos de protuberância: faixa (s, w) instanciada
      const segs = 48, arc = [];
      for (let s = 0; s <= segs; s++) arc.push(s / segs, -1, s / segs, 1);
      const nInst = 9, insts = new Float32Array(nInst * 4);
      for (let k = 0; k < nInst; k++) { insts[k * 4] = 0.5 + R() * 2.1; insts[k * 4 + 1] = R() * Math.PI * 2; insts[k * 4 + 2] = 0.12 + R() * 0.22; insts[k * 4 + 3] = R(); }
      ch.prom = keep(e.geometry({ attributes: { aArc: { data: new Float32Array(arc), size: 2 }, aInst: { data: insts, size: 4, divisor: 1 } }, mode: gl.TRIANGLE_STRIP, count: (segs + 1) * 2, instanceCount: nInst }));
      const n = Math.round(1400 * this.q.particles), p = new Float32Array(n * 3), d = new Float32Array(n * 4);
      for (let k = 0; k < n; k++) { const t = R() * Math.PI * 2, u = R() * 2 - 1, s = Math.sqrt(1 - u * u); p.set([s * Math.cos(t), u, s * Math.sin(t)], k * 3); d.set([0.03 + R() * 0.06, R(), 0.8 + R() * 1.5, 0], k * 4); }
      ch.ejecta = keep(e.geometry({ attributes: { aPos: { data: p, size: 3 }, aData: { data: d, size: 4 } }, mode: gl.POINTS }));
    }
    if (i === 2) {
      this.p.planet = this.prog('planet', S.planet.vs, S.planet.fs);
      this.p.clouds = this.prog('clouds', S.clouds.vs, S.clouds.fs);
      this.p.atmo = this.prog('atmo', S.atmosphere.vs, S.atmosphere.fs);
      this.p.ring = this.prog('ring', S.ring.vs, S.ring.fs);
      this.p.rocks = this.prog('rocks', S.asteroids.vs, S.asteroids.fs);
      const rp = rockGeometry(e);
      const nR = Math.round(1500 * this.q.particles), orb = new Float32Array(nR * 4), rock = new Float32Array(nR * 4);
      for (let k = 0; k < nR; k++) {
        const r = 205 + R() * 45 + (R() - 0.5) * 10;
        orb.set([r, R() * Math.PI * 2, 0.012 * Math.pow(220 / r, 1.5) * (0.9 + R() * 0.2), R() * 1.5], k * 4);
        rock.set([0.25 + Math.pow(R(), 4) * 1.9, R(), 0.1 + R() * 0.6, (R() - 0.5) * 8], k * 4);
      }
      ch.rocks = keep(e.geometry({ attributes: { aPos: { data: new Float32Array(rp), size: 3 }, aOrbit: { data: orb, size: 4, divisor: 1 }, aRock: { data: rock, size: 4, divisor: 1 } }, instanceCount: nR }));
      ch.rings = new Map();
      PLANETS.filter((p) => p.ring).forEach((p) => ch.rings.set(p.id, keep(ringGeometry(e, p.ring[0], p.ring[1], 200))));
      const n = Math.round(500 * this.q.particles), pp = new Float32Array(n * 3), d = new Float32Array(n * 4);
      for (let k = 0; k < n; k++) { const t = R() * Math.PI * 2, u = R() * 2 - 1, s = Math.sqrt(1 - u * u); pp.set([s * Math.cos(t), u, s * Math.sin(t)], k * 3); d.set([0.02 + R() * 0.04, R(), 0.6 + R(), 0], k * 4); }
      ch.ejecta = keep(e.geometry({ attributes: { aPos: { data: pp, size: 3 }, aData: { data: d, size: 4 } }, mode: gl.POINTS }));
    }
    if (i === 3) {
      this.p.sprites = this.prog('sprites', S.cloudSprites.vs, S.cloudSprites.fs);
      this.p.galaxy = this.prog('galaxy', S.galaxy.vs, S.galaxy.fs);
      const N = PLACES.nebula;
      const nNeb = Math.round(900 * this.q.particles);
      ch.nebula = inst(nNeb, (k, a, b) => {
        // nuvem com dois lobos e um vão escuro: volume real que a câmera atravessa
        const lobe = R() < 0.5 ? -1 : 1;
        const r = Math.pow(R(), 0.6) * 320;
        const t = R() * Math.PI * 2, u = R() * 2 - 1, s = Math.sqrt(1 - u * u);
        a.set([N[0] + lobe * 140 + s * Math.cos(t) * r * 1.3, N[1] + u * r * 0.7, N[2] + s * Math.sin(t) * r * 1.6], k * 4);
        a[k * 4 + 3] = 60 + R() * 140;
        b.set([R(), R(), R(), 0.035 + R() * 0.09], k * 4);
      });
      const nG = Math.round(60000 * this.q.particles), gp = new Float32Array(nG * 3), gd = new Float32Array(nG * 4);
      for (let k = 0; k < nG; k++) {
        const bulge = R() < 0.18;
        let r, th;
        if (bulge) { r = Math.pow(R(), 2.2) * 0.16; th = R() * Math.PI * 2; }
        else { r = 0.08 + Math.pow(R(), 0.9) * 0.92; const arm = Math.floor(R() * 2); th = arm * Math.PI + Math.log(r / 0.05) * 2.1 + (R() - 0.5) * (0.5 + r * 0.6); }
        gp.set([r, th, (R() - 0.5) * (bulge ? 0.12 : 0.025) * (1.2 - r)], k * 3);
        gd.set([bulge ? 1.3 + R() : 0.7 + R() * 1.0, !bulge && R() < 0.05 ? 1 : 0, R() * 0.6, (bulge ? 0.18 : 0.22) + R() * 0.25], k * 4);
      }
      ch.galaxy = keep(e.geometry({ attributes: { aPos: { data: gp, size: 3 }, aData: { data: gd, size: 4 } }, mode: gl.POINTS }));
    }
    if (i === 4) {
      this.p.bh = this.prog('bh', S.blackHole.vs, S.blackHole.fs);
      this.p.infall = this.prog('infall', S.infall.vs, S.infall.fs);
      this.p.ergo = this.prog('ergo', S.ergosphere.vs, S.ergosphere.fs);
      this.p.grid = this.prog('grid', S.grid.vs, S.grid.fs);
      const n = Math.round(2600 * this.q.particles), p = new Float32Array(n * 3), d = new Float32Array(n * 4);
      for (let k = 0; k < n; k++) { p.set([3.2 + Math.pow(R(), 0.7) * 12, R() * Math.PI * 2, (R() - 0.5) * 2], k * 3); d.set([0.4 + R(), R(), 0.6 + R() * 1.2, 0], k * 4); }
      ch.infall = keep(e.geometry({ attributes: { aPos: { data: p, size: 3 }, aData: { data: d, size: 4 } }, mode: gl.POINTS }));
      // grade de Flamm: z = -2·sqrt(rs·(r − rs)), em unidades de r_s
      const lines = [], ringsN = 16, spokes = 36;
      const depth = (r) => -2 * Math.sqrt(Math.max(r - 1, 0)) - 5;
      for (let k = 1; k <= ringsN; k++) { const r = 1.3 + k * 1.75; for (let s = 0; s < 96; s++) { const a0 = s / 96 * Math.PI * 2, a1 = (s + 1) / 96 * Math.PI * 2; lines.push(Math.cos(a0) * r, depth(r), Math.sin(a0) * r, Math.cos(a1) * r, depth(r), Math.sin(a1) * r); } }
      for (let s = 0; s < spokes; s++) { const a = s / spokes * Math.PI * 2; for (let k = 0; k < 40; k++) { const r0 = 1.3 + k * 0.72, r1 = r0 + 0.72; lines.push(Math.cos(a) * r0, depth(r0), Math.sin(a) * r0, Math.cos(a) * r1, depth(r1), Math.sin(a) * r1); } }
      ch.grid = keep(e.geometry({ attributes: { aPos: { data: new Float32Array(lines), size: 3 } }, mode: gl.LINES }));
    }
    if (i === 5) {
      this.p.far = this.prog('far', S.farGalaxies.vs, S.farGalaxies.fs);
      this.p.web = this.prog('web', S.web.vs, S.web.fs);
      const W = PLACES.web;
      // nós (aglomerados) e filamentos entre vizinhos
      const nodes = [];
      for (let k = 0; k < 26; k++) nodes.push([W[0] + (R() - 0.5) * 5200, W[1] + (R() - 0.5) * 2600, W[2] + (R() - 0.5) * 5200]);
      const nF = Math.round(26000 * this.q.particles), fp = new Float32Array(nF * 3), fd = new Float32Array(nF * 4);
      const pairs = [];
      nodes.forEach((a, ia) => { nodes.map((b, ib) => [ib, v3.len(v3.sub(a, b))]).sort((x, y) => x[1] - y[1]).slice(1, 4).forEach(([ib]) => { if (ia < ib) pairs.push([a, nodes[ib]]); }); });
      for (let k = 0; k < nF; k++) {
        const inNode = R() < 0.3;
        if (inNode) { const c = nodes[Math.floor(R() * nodes.length)]; const r = Math.pow(R(), 2) * 260; const t = R() * 6.283, u = R() * 2 - 1, s = Math.sqrt(1 - u * u); fp.set([c[0] + s * Math.cos(t) * r, c[1] + u * r, c[2] + s * Math.sin(t) * r], k * 3); }
        else { const [a, b] = pairs[Math.floor(R() * pairs.length)]; const t = R(); const j = 90 * (1 - Math.abs(t - 0.5)); fp.set([a[0] + (b[0] - a[0]) * t + (R() - 0.5) * j, a[1] + (b[1] - a[1]) * t + (R() - 0.5) * j, a[2] + (b[2] - a[2]) * t + (R() - 0.5) * j], k * 3); }
        fd.set([0.6 + R() * 1.4, inNode ? 0.9 : 0.45 + R() * 0.3, R(), R() < 0.2 ? 1 : 0], k * 4);
      }
      ch.web = keep(e.geometry({ attributes: { aPos: { data: fp, size: 3 }, aData: { data: fd, size: 4 } }, mode: gl.POINTS }));
      const nGal = Math.round(420 * this.q.particles);
      ch.far = inst(nGal, (k, a, b) => {
        const c = R() < 0.6 ? nodes[Math.floor(R() * nodes.length)] : null;
        const spread = c ? 300 : 4000;
        const base = c || W;
        a.set([base[0] + (R() - 0.5) * spread, base[1] + (R() - 0.5) * spread * 0.6, base[2] + (R() - 0.5) * spread], k * 4);
        a[k * 4 + 3] = 18 + R() * 60;
        b.set([R() < 0.65 ? 1 : 0, R(), R(), 0.3 + R() * 0.7], k * 4);
      });
      // galáxias de fundo também visíveis na primeira tela (profundidade do capítulo 1)
    }
    return ch;
  }

  /* ---------- Desenho ---------- */
  render(frame) {
    const e = this.e, gl = e.gl, t = frame.time, P = PLACES;
    const common = { uViewProj: frame.cam.viewProj, uView: frame.cam.view, uCamPos: frame.cam.position, uTime: t, uPx: frame.px, uMotion: frame.motion, uMouse: frame.mouse, uRepel: frame.repel };
    const hl = (id) => this.highlight[id] || 0;

    e.draw(e.quad, this.p.sky, { uInvViewProj: frame.cam.invViewProj, uCamPos: frame.cam.position, uTime: t, uDepth: -frame.cam.position[2] }, { depthTest: false, depthWrite: false, cull: 'none' });
    e.draw(this.starGeo, this.p.stars, common, { blend: 'add', depthWrite: false, cull: 'none' });

    const ch = (i) => this.chapters.get(i);
    const draws = []; // transparentes depois dos opacos

    // ---- Capítulo 2: estrela gigante
    if (ch(1) && frame.visible[1]) {
      const model = m4.compose(P.sun, t * frame.motion * 0.01, 0.2, P.sunR);
      e.draw(this.sphere, this.p.star, { ...common, uModel: model, uHot: [0.95, 1.0, 1.22], uCool: [0.22, 0.3, 0.7], uIntensity: 1.0, uSeed: 1.3, uHighlight: hl('sun'), uOct: this.q.octaves });
      draws.push(() => {
        e.draw(e.quad, this.p.corona, { ...common, uCenter: P.sun, uSize: P.sunR * 3.4, uColor: [0.5, 0.62, 1.25], uInner: 0.27, uStrength: frame.fx ? 0.9 : 0.55, uRays: 1 }, { blend: 'add', depthWrite: false, cull: 'none' });
        e.draw(ch(1).prom, this.p.prom, { ...common, uCenter: P.sun, uRadius: P.sunR }, { blend: 'add', depthWrite: false, cull: 'none' });
        e.draw(ch(1).ejecta, this.p.ejecta, { ...common, uCenter: P.sun, uRadius: P.sunR }, { blend: 'add', depthWrite: false, cull: 'none' });
      });
    }

    // ---- Capítulo 3: sistema planetário
    if (ch(2) && frame.visible[2]) {
      const light = P.system, lightColor = [1.5, 1.25, 0.95];
      e.draw(this.sphere, this.p.star, { ...common, uModel: m4.compose(light, t * frame.motion * 0.02, 0, P.systemR), uHot: [1.5, 1.05, 0.5], uCool: [0.8, 0.35, 0.1], uIntensity: 1.7, uSeed: 6.1, uHighlight: hl('system-star'), uOct: this.q.octaves });
      draws.push(() => {
        e.draw(e.quad, this.p.corona, { ...common, uCenter: light, uSize: P.systemR * 6, uColor: [1.6, 0.95, 0.45], uInner: 0.17, uStrength: frame.fx ? 1.6 : 0.8, uRays: 1 }, { blend: 'add', depthWrite: false, cull: 'none' });
        e.draw(ch(2).ejecta, this.p.ejecta, { ...common, uCenter: light, uRadius: P.systemR }, { blend: 'add', depthWrite: false, cull: 'none' });
      });
      e.draw(ch(2).rocks, this.p.rocks, { ...common, uCenter: light, uLightPos: light, uLightColor: lightColor });
      PLANETS.forEach((pl) => {
        const pos = planetPosition(pl, t);
        const spin = t * frame.motion * pl.spin * (1 + hl(pl.id) * 2);
        const model = m4.compose(pos, spin, pl.tilt, pl.radius);
        e.draw(this.sphere, this.p.planet, { ...common, uModel: model, uLightPos: light, uLightColor: lightColor, uType: pl.type, uSeed: pl.seed, uA: pl.colors[0], uB: pl.colors[1], uC: pl.colors[2], uHighlight: hl(pl.id), uOct: this.q.octaves });
        (pl.moons || []).forEach((mn, k) => {
          const a = t * frame.motion * mn.speed + k * 2.3;
          const mp = [pos[0] + Math.cos(a) * mn.orbit, pos[1] + Math.sin(a) * mn.orbit * 0.12, pos[2] + Math.sin(a) * mn.orbit];
          e.draw(this.sphereLow, this.p.planet, { ...common, uModel: m4.compose(mp, a, 0, mn.radius), uLightPos: light, uLightColor: lightColor, uType: 0, uSeed: mn.seed, uA: [0.28, 0.27, 0.26], uB: [0.5, 0.48, 0.45], uC: [0.75, 0.73, 0.7], uHighlight: 0, uOct: Math.min(this.q.octaves, 4) });
        });
        draws.push(() => {
          if (pl.clouds) e.draw(this.sphere, this.p.clouds, { ...common, uModel: m4.compose(pos, spin * 1.15, pl.tilt, pl.radius * 1.018), uLightPos: light, uSeed: pl.seed, uOct: this.q.octaves }, { blend: 'alpha', depthWrite: false });
          e.draw(this.sphere, this.p.atmo, { ...common, uModel: m4.compose(pos, 0, 0, pl.radius * 1.07), uLightPos: light, uColor: pl.atmo, uStrength: pl.atmoGain * (1 + hl(pl.id)) }, { blend: 'add', depthWrite: false, cull: 'none' });
          if (pl.ring) e.draw(ch(2).rings.get(pl.id), this.p.ring, { ...common, uModel: m4.compose(pos, 0.4, pl.tilt, 1), uLightPos: light, uPlanet: pos, uPlanetR: pl.radius, uA: [0.85, 0.78, 0.65], uB: [0.6, 0.55, 0.48], uSeed: pl.seed }, { blend: 'alpha', depthWrite: false, cull: 'none' });
        });
      });
    }

    // ---- Capítulo 4: nebulosa e galáxia
    if (ch(3) && frame.visible[3]) {
      draws.push(() => {
        e.draw(ch(3).nebula, this.p.sprites, { ...common, uColA: [0.85, 0.16, 0.3], uColB: [0.1, 0.45, 0.62], uColC: [0.95, 0.62, 0.38], uGain: frame.fx ? 0.75 : 0.5 }, { blend: 'add', depthWrite: false, cull: 'none' });
        const gm = m4.compose(P.galaxy, 0.3, -0.45, 1, 0.25);
        e.draw(ch(3).galaxy, this.p.galaxy, { ...common, uModel: gm, uScale: P.galaxyR * (1 + hl('galaxy') * 0.04) }, { blend: 'add', depthWrite: false, cull: 'none' });
      });
    }

    // ---- Capítulo 5: buraco negro (partículas e ergosfera entram na cena; a lente é um passe à parte)
    if (ch(4) && frame.visible[4]) {
      draws.push(() => {
        e.draw(ch(4).grid, this.p.grid, { ...common, uModel: m4.multiply(diskModel, m4.compose([0, 0, 0], 0, 0, P.rs)), uStrength: 0.35 + hl('blackhole') * 0.5 }, { blend: 'add', depthWrite: false, cull: 'none' });
        e.draw(this.sphere, this.p.ergo, { ...common, uModel: m4.multiply(diskModel, m4.compose([0, 0, 0], 0, 0, P.rs * 2.05)), uStrength: 0.35 + hl('blackhole') * 0.9 }, { blend: 'add', depthWrite: false, cull: 'none' });
        e.draw(ch(4).infall, this.p.infall, { ...common, uModel: diskModel, uRs: P.rs }, { blend: 'add', depthWrite: false, cull: 'none' });
      });
    }

    // ---- Capítulo 6: espaço profundo
    if (ch(5) && frame.visible[5]) {
      draws.push(() => {
        e.draw(ch(5).web, this.p.web, common, { blend: 'add', depthWrite: false, cull: 'none' });
        e.draw(ch(5).far, this.p.far, common, { blend: 'add', depthWrite: false, cull: 'none' });
      });
    }

    draws.forEach((fn) => fn());
    e.draw(this.dustGeo, this.p.dust, { ...common, uBox: 260 }, { blend: 'add', depthWrite: false, cull: 'none' });
  }

  /* passe de lente gravitacional do buraco negro (tela cheia) */
  renderLens(frame, sceneTex) {
    if (!this.chapters.get(4) || !frame.lens) return false;
    this.e.draw(this.e.quad, this.p.bh, {
      uScene: sceneTex, uInvViewProj: frame.cam.invViewProj, uViewProj: frame.cam.viewProj, uCamPos: frame.cam.position,
      uCenter: PLACES.bh, uRs: PLACES.rs, uDiskRot: diskRotInv, uTime: frame.time, uMotion: frame.motion,
      uSteps: this.q.bhSteps, uInfluence: 26, uDiskIn: 3.0, uDiskOut: 11.5, uDiskGain: frame.fx ? 1.35 : 0.9, uHighlight: this.highlight.blackhole || 0
    }, { depthTest: false, depthWrite: false, cull: 'none' });
    return true;
  }

  dispose() {
    [...this.chapters.keys()].forEach((i) => this.releaseChapter(i));
    this.chapters.clear();
  }
}
