/* Diário dos BNs — Laboratório Antigo: galeria, biblioteca, simulações, descobertas,
   diário científico e mesa de acessibilidade (ala B, depois da bancada experimental). */
import * as G from './geometry.js';
import { MAT, M, TAU, clamp, lerp } from './world.js';
import { m4 } from '../cosmos/engine.js';
import { pendant, bookcase, bottle } from './scene-a.js';
import { FY, ZB, CEIL } from './scene-b.js';

const warm = (k) => [1.0, 0.7, 0.4].map((c) => c * k);

/* vitrine: base de madeira, caixa de vidro com cantoneiras de latão, placa e luz interna */
function vitrine(w, x, z, tex, k = 4) {
  w.bbox(MAT.woodDark, [x, FY + 0.47, z], [1.3, 0.94, 0.8], 0.02);
  w.bbox(MAT.wood, [x, FY + 0.955, z], [1.36, 0.04, 0.86], 0.01);
  w.add(G.bevelBox(1.22, 1.0, 0.72, 0.008), { ...MAT.glass, alpha: 0.06 }, [x, FY + 1.48, z]);
  for (const sx of [-0.6, 0.6]) for (const sz of [-0.35, 0.35]) w.box(MAT.brass, [x + sx, FY + 1.48, z + sz], [0.025, 1.0, 0.025]);
  w.bbox(MAT.brass, [x, FY + 1.99, z], [1.26, 0.03, 0.76], 0.008);
  w.sign(tex, [x, FY + 0.62, z + 0.405], [0, 0, 0], [0.9, 0.26], { rough: 0.8 });
  const l = w.light([x, FY + 1.9, z + 0.2], 2.4, warm(k), { flicker: 0.02 });
  w.shadow(x, FY, z, 0.8, 0.5, 0.5);
  return l;
}

export function buildB1(w, assets) {
  w.at('B1');
  const z = -48.6, base = FY + 0.975;
  // 1. pêndulo de Newton
  const x1 = 64.8; vitrine(w, x1, z, assets.gallery[0]);
  for (const sz of [-0.12, 0.12]) { w.box(MAT.brass, [x1, base + 0.62, z + sz], [0.6, 0.015, 0.015]); for (const sx of [-0.29, 0.29]) w.cyl(MAT.brass, [x1 + sx, base + 0.31, z + sz], 0.008, 0.62); }
  w.bbox(MAT.woodDark, [x1, base + 0.015, z], [0.66, 0.03, 0.34], 0.006);
  const balls = [];
  for (let i = 0; i < 5; i++) { const g = { m: m4.identity(), x: x1 + (i - 2) * 0.081 }; w.ball(MAT.brassClean, [0, -0.42, 0], 0.04, { parent: g }); w.add(G.tube([[0, 0, -0.12], [0, -0.39, 0], [0, 0, 0.12]], 0.0015, 3), { color: [0.8, 0.8, 0.78] }, [0, 0, 0], [0, 0, 0], 1, { parent: g }); balls.push(g); }
  // 2. radiômetro de Crookes
  const x2 = 68.4; vitrine(w, x2, z, assets.gallery[1]);
  w.lathe(MAT.woodRed, [[0.0, 0], [0.1, 0], [0.1, 0.04], [0.03, 0.06], [0.03, 0.2], [0.0, 0.2]], [x2, base, z]);
  w.lathe({ ...MAT.glass, alpha: 0.12 }, [[0.03, 0.2], [0.05, 0.25], [0.17, 0.4], [0.18, 0.5], [0.15, 0.62], [0.06, 0.7], [0.02, 0.76], [0.0, 0.77]], [x2, base, z], [0, 0, 0], 1, {}, 28);
  w.cyl({ color: [0.8, 0.8, 0.8], metal: 1, rough: 0.2 }, [x2, base + 0.4, z], 0.003, 0.3);
  const vanes = { m: m4.identity() };
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; w.box(i % 2 ? MAT.black : { color: [0.8, 0.8, 0.78], rough: 0.5 }, [Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08], [0.06, 0.05, 0.003], [0, -a + Math.PI / 2, 0], { parent: vanes }); w.cyl({ color: [0.8, 0.8, 0.8], metal: 1 }, [Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04], 0.002, 0.08, [0, -a, Math.PI / 2], { parent: vanes }); }
  // 3. prisma decompondo a luz
  const x3 = 72.0; vitrine(w, x3, z, assets.gallery[2], 2);
  w.add(G.lathe([[0.0, 0], [0.13, 0], [0.13, 0.01], [0.0, 0.01]], 3), { ...MAT.glass, alpha: 0.25 }, [x3, base + 0.3, z], [0, Math.PI / 6, 0], [1, 18, 1]);
  w.cyl(MAT.brass, [x3, base + 0.15, z], 0.01, 0.3);
  w.add(G.tube([[x3 - 0.58, base + 0.39, z], [x3 - 0.08, base + 0.37, z]], 0.006, 6), { color: [1, 1, 1], emit: [3, 3, 2.8] });
  const cols = [[1, 0.15, 0.1], [1, 0.5, 0.1], [1, 0.9, 0.15], [0.2, 1, 0.3], [0.2, 0.5, 1], [0.5, 0.2, 1]];
  cols.forEach((c, i) => w.add(G.tube([[x3 + 0.06, base + 0.37, z], [x3 + 0.52, base + 0.48 - i * 0.04, z + (i - 2.5) * 0.02]], 0.005, 5), { color: c, emit: c.map((v) => v * 2.4) }));
  w.box({ color: [0.85, 0.83, 0.78] }, [x3 + 0.54, base + 0.38, z], [0.01, 0.34, 0.25]);
  w.light([x3 + 0.3, base + 0.4, z + 0.2], 1.6, [0.9, 0.9, 1.0]);
  // 4. tubo de raios catódicos
  const x4 = 75.6; vitrine(w, x4, z, assets.gallery[3], 2);
  for (const sx of [-0.35, 0.35]) w.lathe(MAT.woodRed, [[0.0, 0], [0.06, 0], [0.06, 0.02], [0.015, 0.03], [0.015, 0.28], [0.0, 0.28]], [x4 + sx, base, z]);
  const tubeIt = w.add(G.lathe([[0.0, -0.45], [0.03, -0.44], [0.035, -0.38], [0.04, -0.2], [0.09, 0.05], [0.13, 0.25], [0.13, 0.38], [0.11, 0.44], [0.0, 0.46]], 28), { ...MAT.glass, alpha: 0.18, color: [0.4, 1, 0.5], emit: [0.05, 0.4, 0.12] }, [x4, base + 0.36, z], [0, 0, -Math.PI / 2]);
  w.box({ color: [0.7, 0.7, 0.7], metal: 1 }, [x4 + 0.22, base + 0.36, z], [0.004, 0.12, 0.12], [0.7, 0, 0]);
  const glow = w.light([x4 + 0.2, base + 0.36, z + 0.2], 2.2, [0.3, 1.0, 0.45], { flicker: 0.08 });
  w.halo([x4 + 0.3, base + 0.36, z], 0.35, [0.3, 1, 0.45], 0.6, { light: glow });
  // bancos e quadros nas paredes
  w.bbox(MAT.leather, [70.2, FY + 0.45, -41.8], [2.2, 0.12, 0.6], 0.04);
  for (const sx of [69.3, 71.1]) w.bbox(MAT.woodDark, [sx, FY + 0.2, -41.8], [0.12, 0.4, 0.5], 0.01);
  pendant(w, 66.6, 0.7, -46.6, CEIL, 7, 7); pendant(w, 73.8, 0.7, -46.6, CEIL, 7, 7);
  w.pick('cradle', { center: [x1, base + 0.3, z], radius: 0.6, label: 'Pêndulo de Newton (clique para soltar)', alwaysLabel: true, click: () => { cradleT0 = w.time; } });
  w.pick('radiometer', { center: [x2, base + 0.45, z], radius: 0.5, label: 'Radiômetro de Crookes (passe o cursor: mais luz, mais giro)', alwaysLabel: true });
  let cradleT0 = 0, vaneA = 0;
  w.onUpdate((st) => {
    const t = st.time - cradleT0, amp = 0.55 * Math.max(0.2, Math.exp(-t * 0.02)) * (st.motion > 0 ? 1 : 0);
    const ph = Math.sin(t * 3.4);
    balls.forEach((g, i) => { let a = 0; if (i === 0 && ph < 0) a = ph * amp; if (i === 4 && ph > 0) a = ph * amp; g.m = M([g.x, base + 0.62, z], [0, 0, a]); });
    vaneA += st.dt * (st.motion > 0 ? (st.hover === 'radiometer' ? 9 : 2.5) : 0);
    vanes.m = M([x2, base + 0.48, z], [0, vaneA, 0]);
    tubeIt.mat.emit = [0.05, 0.4 + (st.flicker ? Math.random() * 0.12 : 0), 0.12];
  });
}

/* ============================ B2 · biblioteca ============================ */
export function buildB2(w, assets) {
  w.at('B2');
  bookcase(w, 81.8, ZB + 0.02, 5.6, 6.3, FY, 9, 21);
  bookcase(w, 90.4, ZB + 0.02, 5.4, 6.3, FY, 9, 33);
  // escada com trilho de latão
  w.add(G.tube([[79.1, 1.9, ZB + 0.62], [93.0, 1.9, ZB + 0.62]], 0.02, 6), MAT.brass);
  for (const sx of [-0.25, 0.25]) w.add(G.tube([[89.0 + sx, FY, ZB + 1.6], [89.0 + sx, 1.95, ZB + 0.65]], 0.025, 6), MAT.wood);
  for (let i = 1; i < 14; i++) { const t = i / 14; w.cyl(MAT.wood, [89.0, FY + 6.15 * t, ZB + 1.6 - 0.95 * t], 0.018, 0.5, [0, 0, Math.PI / 2]); }
  w.sign(assets.libSign, [86.2, 2.25, ZB + 0.08], [0, 0, 0], [2.4, 0.36], { rough: 0.35 });
  // mesa de leitura, livro que vira as páginas, luminária verde, globo e tapete
  const dx = 86.2, dz = -46.4, dt = FY + 0.78;
  w.add(w.unit.box, { ...MAT.rug, color: [0.22, 0.05, 0.04], color2: [0.04, 0.07, 0.12], extra: [5.5 / 3.6, 0, 0, 0] }, [dx, FY + 0.008, dz + 0.3], [0, 0, 0], [5.5, 0.016, 3.6]);
  w.bbox(MAT.woodRed, [dx, dt - 0.02, dz], [2.2, 0.05, 1.1], 0.015);
  w.bbox(MAT.leatherGreen, [dx, dt + 0.006, dz], [1.6, 0.01, 0.75], 0.004);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.lathe(MAT.woodRed, [[0.0, 0], [0.04, 0], [0.035, 0.1], [0.05, 0.4], [0.03, 0.7], [0.045, 0.76], [0.0, 0.76]], [dx + sx * 0.98, FY, dz + sz * 0.45], [0, 0, 0], 1, {}, 14);
  w.occluder([dx - 1.1, FY, dz - 0.55], [dx + 1.1, dt, dz + 0.55]);
  w.shadow(dx, FY, dz, 1.4, 0.75, 0.5);
  const bx = dx - 0.15, by = dt + 0.035, bz = dz + 0.05;
  w.bbox(MAT.leather, [bx, by - 0.01, bz], [0.7, 0.02, 0.46], 0.005);
  w.add(G.bevelBox(0.32, 0.035, 0.42, 0.01), { pat: 9, color: [1, 1, 1], rough: 0.85, tex: assets.pagesTex }, [bx - 0.17, by + 0.01, bz], [0, 0, 0], 1, { dyn: true });
  w.add(G.bevelBox(0.32, 0.035, 0.42, 0.01), { pat: 9, color: [1, 1, 1], rough: 0.85, tex: assets.pagesTex }, [bx + 0.17, by + 0.01, bz], [0, 0, 0], 1, { dyn: true });
  const page = w.add(G.grid(14, 3), { ...MAT.paper, color: [0.86, 0.8, 0.66], extra: [16, 0, 0, 0] }, [bx, by + 0.03, bz], [-Math.PI / 2, 0, 0], [0.31, 0.4, 1], { deform: 1, twoSided: true, defP: [0, 0.8, 0, 0] });
  w.lathe(MAT.brass, [[0.0, 0], [0.09, 0], [0.09, 0.02], [0.02, 0.05], [0.015, 0.38], [0.0, 0.4]], [dx + 0.75, dt, dz - 0.25]);
  w.add(G.lathe([[0.2, 0.0], [0.19, 0.05], [0.12, 0.09], [0.0, 0.1]], 24), { ...MAT.glassGreen, alpha: 0.6, emit: [0.02, 0.08, 0.03] }, [dx + 0.75, dt + 0.36, dz - 0.18], [0, 0, 0], [1, 1, 0.6]);
  const lamp = w.light([dx + 0.75, dt + 0.3, dz - 0.1], 4.5, warm(7), { prio: 3 });
  w.halo([dx + 0.75, dt + 0.32, dz - 0.15], 0.16, [1, 0.72, 0.4], 0.9, { light: lamp });
  w.lathe({ ...MAT.glass, alpha: 0.3, color: [0.1, 0.1, 0.2] }, [[0.0, 0], [0.04, 0], [0.042, 0.05], [0.02, 0.06], [0.02, 0.07]], [dx - 0.75, dt, dz - 0.25], [0, 0, 0], 1, {}, 16);
  w.lathe(MAT.wood, [[0.0, 0], [0.22, 0], [0.22, 0.04], [0.06, 0.08], [0.04, 0.7], [0.0, 0.72]], [91.3, FY, -45.2]);
  const globeIt = w.add(w.unit.sphere, { pat: 9, color: [1, 1, 1], rough: 0.45, tex: assets.globeTex }, [91.3, FY + 1.06, -45.2], [0, 0, 0.41], 0.34, { dyn: true });
  w.add(G.torus(0.37, 0.012, { plane: 'xy', seg: 48, sides: 6 }), MAT.brass, [91.3, FY + 1.06, -45.2], [0, 0, 0.41]);
  // poltrona de couro
  const ax = 82.6, az = -45.3;
  w.bbox(MAT.leather, [ax, FY + 0.32, az], [0.95, 0.24, 0.85], 0.08);
  w.bbox(MAT.leather, [ax, FY + 0.75, az - 0.38], [0.95, 0.7, 0.2], 0.08, [-0.12, 0, 0]);
  for (const sx of [-0.45, 0.45]) w.bbox(MAT.leather, [ax + sx, FY + 0.52, az], [0.18, 0.4, 0.85], 0.07);
  w.shadow(ax, FY, az, 0.7, 0.6, 0.5);
  pendant(w, dx, 0.9, dz + 0.1, CEIL, 6, 6);
  for (const [lx, ww] of [[81.8, 5.6], [90.4, 5.4]]) for (const k of [-1, 1]) w.light([lx + k * ww * 0.25, 1.9, ZB + 2.2], 9, warm(14), { spot: [0, -0.45, -0.89], cos: 0.5, prio: 3 });
  w.onUpdate((st) => {
    // uma página vira devagar de tempos em tempos
    const cyc = (st.time * (st.motion > 0 ? 1 : 0)) % 9, k = clamp((cyc - 6) / 2.2, 0, 1);
    const th = k * k * (3 - 2 * k) * Math.PI;
    page.defP = [th, 0.55 * Math.sin(th), 0, 0];
    page.hidden = k <= 0 || k >= 1;
    globeIt.model = M([91.3, FY + 1.06, -45.2], [0, st.time * 0.1, 0.41], 0.34);
  });
}

/* ============================ B3 · simulações sob redomas ============================ */
export function buildB3(w, assets, params) {
  w.at('B3');
  const z = -47.2, ped = (x, i) => {
    w.lathe(MAT.marble, [[0.0, 0], [0.4, 0], [0.4, 0.08], [0.3, 0.14], [0.24, 0.2], [0.24, 0.9], [0.32, 0.96], [0.36, 1.02], [0.0, 1.02]], [x, FY, z], [0, 0, 0], 1, {}, 28);
    w.lathe(MAT.woodDark, [[0.0, 0], [0.38, 0], [0.38, 0.04], [0.0, 0.04]], [x, FY + 1.02, z], [0, 0, 0], 1, {}, 28);
    w.lathe({ ...MAT.glass, alpha: 0.07 }, [[0.36, 0], [0.37, 0.02], [0.36, 0.7], [0.3, 0.9], [0.15, 0.98], [0.04, 1.0], [0.04, 1.06], [0.0, 1.07]], [x, FY + 1.06, z], [0, 0, 0], 1, {}, 32);
    w.ball(MAT.brassClean, [x, FY + 2.14, z], 0.035);
    w.sign(assets.simPlaques[i], [x, FY + 0.6, z + 0.245], [0, 0, 0], [0.42, 0.13], { rough: 0.4 });
    w.light([x, FY + 2.5, z + 0.6], 3, warm(5), { spot: [0, -0.8, -0.6], cos: 0.6 });
    w.shadow(x, FY, z, 0.5, 0.5, 0.5);
  };
  const xs = [97.9, 101, 104.1]; xs.forEach((x, i) => ped(x, i));
  const top = FY + 1.06;
  // 1. pêndulo simples
  w.box(MAT.brass, [xs[0], top + 0.9, z], [0.4, 0.015, 0.015]);
  for (const sx of [-0.19, 0.19]) w.cyl(MAT.brass, [xs[0] + sx, top + 0.45, z], 0.006, 0.9);
  const pend = { m: m4.identity() }; const rod = w.cyl({ color: [0.85, 0.82, 0.75] }, [0, 0, 0], 0.002, 1, [0, 0, 0], { dyn: true }); const bob = w.ball(MAT.brassClean, [0, 0, 0], 0.035, { dyn: true });
  // 2. plano inclinado com esfera
  const ramp = { m: m4.identity() }; const rampIt = w.box(MAT.wood, [0, 0, 0], [0.56, 0.02, 0.16], [0, 0, 0], { dyn: true }); const ball = w.ball(MAT.brassClean, [0, 0, 0], 0.03, { dyn: true });
  w.bbox(MAT.woodDark, [xs[1], top + 0.015, z], [0.6, 0.03, 0.2], 0.005);
  // 3. massa-mola
  w.box(MAT.brass, [xs[2], top + 0.9, z], [0.3, 0.015, 0.1]);
  for (const sx of [-0.14, 0.14]) w.cyl(MAT.brass, [xs[2] + sx, top + 0.45, z], 0.006, 0.9);
  const spring = w.add(G.tube(G.helix(0.035, 12, 1, 14), 0.004, 5), { color: [0.75, 0.75, 0.78], metal: 1, rough: 0.25 }, [0, 0, 0], [0, 0, 0], 1, { dyn: true });
  const mass = w.cyl(MAT.brassClean, [0, 0, 0], 0.045, 0.07, [0, 0, 0], { dyn: true });
  let rampT0 = 0;
  w.pick('sim-pendulum', { center: [xs[0], top + 0.5, z], radius: 0.45, label: 'Pêndulo: mude o comprimento no cartão', alwaysLabel: true, click: () => document.getElementById('ol-sim-len')?.focus() });
  w.pick('sim-ramp', { center: [xs[1], top + 0.3, z], radius: 0.45, label: 'Plano inclinado: clique para soltar a esfera', alwaysLabel: true, click: () => { rampT0 = w.time; } });
  w.pick('sim-spring', { center: [xs[2], top + 0.5, z], radius: 0.45, label: 'Massa-mola: mude a massa no cartão', alwaysLabel: true, click: () => document.getElementById('ol-sim-mass')?.focus() });
  w.onUpdate((st) => {
    const g = 9.8, t = st.time;
    const L = params.simLen * 0.7, w0 = Math.sqrt(g / params.simLen), a = 0.3 * Math.cos(w0 * t) * (st.motion > 0 ? 1 : 0);
    const px = xs[0] + Math.sin(a) * L, py = top + 0.9 - Math.cos(a) * L;
    rod.model = M([(xs[0] + px) / 2, (top + 0.9 + py) / 2, z], [0, 0, a], [0.002, L, 0.002]); bob.model = M([px, py, z], [0, 0, 0], 0.035);
    const th = params.simRamp * Math.PI / 180, acc = g * Math.sin(th) * 5 / 7, len = 0.5;
    const T = Math.sqrt(2 * len / Math.max(0.01, acc)) * 3.2;
    const tt = ((t - rampT0) % (T + 1.2) + (T + 1.2)) % (T + 1.2), s = Math.min(len, 0.5 * acc / 10.24 * tt * tt);
    const cx = xs[1], baseY = top + 0.03;
    rampIt.model = M([cx, baseY + Math.sin(th) * 0.28, z], [0, 0, th], [0.56, 0.02, 0.16]);
    const sx0 = cx - Math.cos(th) * 0.26, sy0 = baseY + Math.sin(th) * 0.54;
    ball.model = M([sx0 + Math.cos(th) * s + Math.sin(th) * 0.04, sy0 - Math.sin(th) * s + Math.cos(th) * 0.04 + 0.01, z], [0, 0, 0], 0.03);
    const k = 40, wm = Math.sqrt(k / params.simMass), ext = 0.4 + params.simMass * 0.12 + 0.08 * Math.cos(wm * t * 0.6) * (st.motion > 0 ? 1 : 0);
    spring.model = M([xs[2], top + 0.9 - ext, z], [0, 0, 0], [1, ext, 1]);
    mass.model = M([xs[2], top + 0.9 - ext - 0.035, z], [0, 0, 0], [0.045 * (0.8 + params.simMass * 0.25), 0.07, 0.045 * (0.8 + params.simMass * 0.25)]);
  });
}

/* ============================ B4 · espaço de descobertas (cúpula) ============================ */
export function buildB4(w, assets) {
  w.at('B4');
  const cx = 116, cz = -41, R = 8;
  // cúpula estrelada
  const dome = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI / 2; dome.push([Math.cos(a) * R, Math.sin(a) * R * 0.7]); }
  w.add(G.lathe(dome.reverse().map(([r, y]) => [r, y]).reverse(), 48), { pat: 5, color: [0.02, 0.026, 0.05], rough: 0.95 }, [cx, CEIL - 0.05, cz], [0, 0, 0], 1, { twoSided: true });
  w.add(G.torus(R, 0.08, { plane: 'xz', seg: 64, sides: 6 }), MAT.brass, [cx, CEIL, cz]);
  w.part(5, 1400, { a: [cx, CEIL, cz], p: [R * 0.97, 1, 1, 0], scalable: false, init: (i, p, d, r) => { const u = r() * TAU, v = Math.acos(r() * 0.95); p[i * 3] = Math.sin(v) * Math.cos(u); p[i * 3 + 1] = Math.cos(v) * 0.7; p[i * 3 + 2] = Math.sin(v) * Math.sin(u); d[i * 4] = Math.pow(r(), 3); d[i * 4 + 1] = r(); d[i * 4 + 2] = r(); d[i * 4 + 3] = r(); } });
  // planetário mecânico
  const ox = 115.4, oz = -45.4, ot = FY + 0.92;
  w.lathe(MAT.woodRed, [[0.0, 0], [0.5, 0], [0.5, 0.05], [0.2, 0.1], [0.12, 0.8], [0.6, 0.86], [0.62, 0.92], [0.0, 0.92]], [ox, FY, oz], [0, 0, 0], 1, {}, 36);
  w.add(G.torus(0.6, 0.02, { plane: 'xz', seg: 56, sides: 6 }), MAT.brass, [ox, ot, oz]);
  w.cyl(MAT.brass, [ox, ot + 0.25, oz], 0.02, 0.5);
  w.ball({ color: [1, 0.8, 0.4], emit: [6, 3.6, 1.2] }, [ox, ot + 0.55, oz], 0.12);
  const sunL = w.light([ox, ot + 0.55, oz], 5, [1, 0.72, 0.35].map((c) => c * 5), { prio: 3 });
  w.halo([ox, ot + 0.55, oz], 0.5, [1, 0.7, 0.3], 1.3);
  const PL = [[0.26, 0.025, [0.6, 0.55, 0.5], 4.1], [0.38, 0.04, [0.9, 0.7, 0.4], 1.6], [0.52, 0.045, [0.25, 0.45, 0.8], 1.0], [0.66, 0.035, [0.8, 0.35, 0.2], 0.53], [0.86, 0.09, [0.85, 0.7, 0.5], 0.084], [1.06, 0.075, [0.9, 0.8, 0.55], 0.034]];
  const arms = PL.map(([r, s, c, sp], i) => {
    const g = { m: m4.identity(), sp, r };
    w.add(G.tube([[0, 0.3 - i * 0.04, 0], [r, 0.3 - i * 0.04, 0], [r, 0.55, 0]], 0.006, 5), MAT.brass, [0, 0, 0], [0, 0, 0], 1, { parent: g });
    w.add(w.unit.sphere, { color: c, rough: 0.6 }, [r, 0.55, 0], [0, 0, 0], s, { parent: g });
    if (i === 5) w.add(G.torus(s * 1.7, s * 0.25, { plane: 'xz', seg: 32, sides: 4 }), { color: [0.85, 0.75, 0.55] }, [r, 0.55, 0], [0.4, 0, 0], 1, { parent: g });
    return g;
  });
  // modelo de buraco negro numa esfera de vidro
  const bx = 121.4, bz = -46.6, by = FY + 1.45;
  w.lathe(MAT.marble, [[0.0, 0], [0.35, 0], [0.35, 0.1], [0.18, 0.16], [0.14, 0.9], [0.24, 1.0], [0.0, 1.0]], [bx, FY, bz], [0, 0, 0], 1, {}, 28);
  w.add(G.sphere(28, 18), { ...MAT.glass, alpha: 0.05 }, [bx, by, bz], [0, 0, 0], 0.45);
  w.ball({ color: [0, 0, 0], rough: 1 }, [bx, by, bz], 0.1);
  w.add(G.torus(0.13, 0.006, { plane: 'xz', seg: 48, sides: 6 }), { color: [1, 0.6, 0.2], emit: [5, 2.4, 0.6] }, [bx, by, bz], [0.35, 0, 0.1]);
  const disk = w.part(6, 2200, { a: [bx, by, bz], p: [0.15, 0.4, 1.0, 0], scalable: false });
  w.light([bx, by, bz + 0.5], 2.8, [1, 0.55, 0.2].map((c) => c * 3));
  w.sign(assets.bhPlaque, [bx, FY + 0.6, bz + 0.17], [0, 0, 0], [0.42, 0.13], { rough: 0.4 });
  // luneta apontada para a cúpula
  const tx = 110.6, tz = -43.6;
  for (const a of [0, 2.1, 4.2]) w.add(G.tube([[tx, FY + 1.1, tz], [tx + Math.cos(a) * 0.5, FY, tz + Math.sin(a) * 0.5]], 0.018, 6), MAT.wood);
  w.add(w.unit.cyl, MAT.brassClean, [tx + 0.2, FY + 1.55, tz - 0.2], [-0.5, 0.6, 0.6], [0.06, 1.4, 0.06]);
  w.sign(assets.discoverySign, [116, FY + 2.9, ZB + 0.1], [0, 0, 0], [2.6, 0.38], { rough: 0.35 });
  w.light([116, 2.2, -42], 14, [0.5, 0.55, 0.8].map((c) => c * 4), { prio: 1 });
  w.onUpdate((st) => {
    arms.forEach((g) => { g.m = M([ox, ot, oz], [0, st.time * g.sp * 0.9, 0]); });
    disk.p = [0.15, 0.4, st.motion > 0 ? 1.0 : 0.0, 0];
  });
}

/* ============================ B5 · diário científico ============================ */
export function buildB5(w, assets) {
  w.at('B5');
  const bx = 130, by = -0.9, bz = ZB + 0.06;
  w.bbox(MAT.woodRed, [bx, by, bz], [3.4, 2.3, 0.06], 0.02);
  const cork = w.sign(assets.corkTex, [bx, by, bz + 0.04], [0, 0, 0], [3.2, 2.1], { rough: 0.9 });
  w.sign(assets.diarySign, [bx, by + 1.45, bz + 0.05], [0, 0, 0], [2.4, 0.34], { rough: 0.35 });
  // tribuna com o jornal aberto
  w.bbox(MAT.woodRed, [127.6, FY + 0.55, -45.6], [0.8, 1.1, 0.55], 0.03);
  w.add(G.bevelBox(0.9, 0.04, 0.62, 0.01), MAT.wood, [127.6, FY + 1.14, -45.6], [0.3, 0, 0]);
  w.sign(assets.newsTex, [127.6, FY + 1.17, -45.59], [-Math.PI / 2 + 0.3, 0, 0], [0.84, 0.56], { rough: 0.85 });
  // prelo de ferro
  const px = 133.4, pz = -46.6;
  w.bbox(MAT.iron, [px, FY + 0.45, pz], [1.3, 0.9, 0.9], 0.03);
  for (const sx of [-0.5, 0.5]) w.bbox(MAT.iron, [px + sx, FY + 1.35, pz], [0.12, 1.0, 0.16], 0.02);
  w.bbox(MAT.iron, [px, FY + 1.9, pz], [1.2, 0.16, 0.2], 0.03);
  const wheel = { m: m4.identity() };
  w.add(G.torus(0.42, 0.03, { plane: 'xy', seg: 40, sides: 6 }), MAT.iron, [0, 0, 0], [0, Math.PI / 2, 0], 1, { parent: wheel });
  for (let i = 0; i < 6; i++) w.box(MAT.iron, [0, 0, 0], [0.02, 0.84, 0.03], [i / 6 * Math.PI, 0, 0], { parent: wheel });
  w.bbox(MAT.paper, [px, FY + 0.92, pz + 0.05], [0.6, 0.02, 0.45], 0.004);
  w.shadow(px, FY, pz, 0.9, 0.7, 0.5);
  pendant(w, 129, 0.7, -45.5, CEIL, 8, 7);
  w.light([130, 1.4, -48.4], 8, warm(18), { spot: [0, -0.55, -0.83], cos: 0.55, prio: 4 });
  for (const sx of [-1.1, 1.1]) { w.lathe(MAT.brass, [[0.1, 0], [0.11, 0.02], [0.07, 0.16], [0.0, 0.18]], [130 + sx, 0.75, ZB + 0.3], [1.2, 0, 0]); w.add(G.tube([[130 + sx, 0.95, ZB + 0.03], [130 + sx, 0.85, ZB + 0.3]], 0.012, 6), MAT.brass); }
  w.onUpdate((st) => { wheel.m = M([px + 0.72, FY + 1.0, pz], [st.time * 0.3, 0, 0]); });
  return { cork };
}

/* ============================ B6 · mesa de acessibilidade e saída ============================ */
export function buildB6(w, assets, settings) {
  w.at('B6');
  const dx = 142, dz = -47.2, top = FY + 1.0;
  w.bbox(MAT.woodRed, [dx, FY + 0.5, dz], [3.0, 1.0, 1.0], 0.03);
  w.add(G.bevelBox(3.1, 0.06, 1.15, 0.012), MAT.wood, [dx, top + 0.1, dz - 0.05], [0.35, 0, 0]);
  w.bbox(MAT.black, [dx, top + 0.14, dz - 0.03], [2.8, 0.02, 0.95], 0.01, [0.35, 0, 0]);
  const levers = ['motion', 'contrast', 'text', 'sound', 'calm'].map((k, i) => {
    const x = dx - 1.1 + i * 0.55;
    w.lathe(MAT.brass, [[0.0, 0], [0.07, 0], [0.07, 0.03], [0.0, 0.03]], [x, top + 0.2, dz + 0.05], [0.35, 0, 0], 1, {}, 20);
    const g = { m: m4.identity() };
    w.cyl(MAT.brassClean, [0, 0.14, 0], 0.012, 0.28, [0, 0, 0], { parent: g });
    w.ball(MAT.black, [0, 0.3, 0], 0.035, { parent: g });
    w.sign(assets.leverPlaques[i], [x, top + 0.2, dz + 0.27], [-Math.PI / 2 + 0.35, 0, 0], [0.44, 0.11], { rough: 0.4 });
    const bulb = w.ball({ color: [0.3, 0.2, 0.05], emit: [0, 0, 0] }, [x, top + 0.31, dz - 0.25], 0.02, { dyn: true });
    w.pick('lever-' + k, { center: [x, top + 0.4, dz + 0.05], radius: 0.18, label: 'Abrir o painel de acessibilidade', alwaysLabel: true, click: () => assets.openSettings() });
    return { k, g, x, bulb };
  });
  w.sign(assets.accessSign, [dx, FY + 2.6, ZB + 0.08], [0, 0, 0], [2.6, 0.38], { rough: 0.35 });
  // porta dupla de saída na parede do fim
  const ex = 147.95;
  w.bbox(MAT.woodDark, [ex, FY + 1.6, -41], [0.12, 3.4, 2.8], 0.03);
  for (const sz of [-0.68, 0.68]) w.bbox(MAT.wood, [ex - 0.07, FY + 1.45, -41 + sz], [0.05, 2.9, 1.3], 0.02);
  for (const sz of [-0.12, 0.12]) w.cyl(MAT.brassClean, [ex - 0.12, FY + 1.3, -41 + sz], 0.015, 0.3, [Math.PI / 2, 0, 0]);
  w.sign(assets.exitSign, [ex - 0.1, FY + 3.55, -41], [0, -Math.PI / 2, 0], [1.6, 0.3], { rough: 0.35, extra: [0.3, 0, 0, 0] });
  w.light([145.5, FY + 3.2, -41], 6, warm(5));
  pendant(w, dx, 0.8, dz + 1.0, CEIL, 9, 7);
  w.onUpdate((st) => {
    const S = settings();
    const v = { motion: S.motion / 100, contrast: S.contrast === 'alto' ? 1 : 0, text: (Number(S.text) - 0.9) / 0.4, sound: S.sound ? 1 : 0, calm: S.calm ? 1 : 0 };
    for (const L of levers) { const a = lerp(-0.6, 0.6, clamp(v[L.k], 0, 1)); L.g.m = M([L.x, top + 0.2, dz + 0.05], [0.35 + a, 0, 0]); L.bulb.mat.emit = v[L.k] > 0.5 ? [2.5, 1.5, 0.3] : [0.05, 0.03, 0.01]; }
  });
}
