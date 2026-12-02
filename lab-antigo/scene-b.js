/* Diário dos BNs — Laboratório Antigo: ala B (bancada experimental e escolha do laboratório,
   galeria, biblioteca, simulações, descobertas, diário científico e acessibilidade).
   Piso em y = -4.2, parede do fundo em z = -52. */
import * as G from './geometry.js';
import { MAT, M, TAU, clamp, smooth, lerp } from './world.js';
import { m4, v3 } from '../cosmos/engine.js';
import { wallWithHoles, archWindow, pendant, bottle, bookcase } from './scene-a.js';

export const FY = -4.2, ZB = -52, ZF = -30, CEIL = 2.8;
export const WINDOWS_B = [[43.6, -2.6, 46.0, 2.0], [56.0, -2.6, 58.4, 2.0], [66.6, -2.6, 69.0, 2.0], [85.0, -2.6, 87.4, 2.0], [99.8, -2.6, 102.2, 2.0], [133.0, -2.6, 135.4, 2.0], [140.8, -2.6, 143.2, 2.0]];
const WARM = [1.0, 0.7, 0.4]; const warm = (k) => WARM.map((c) => c * k);
const ease = (t) => t * t * (3 - 2 * t);
const seg = (u, a, b) => ease(clamp((u - a) / (b - a), 0, 1));

export function buildShellB(w) {
  const segs = [['B0', 41.6, 62], ['B1', 62, 78], ['B2', 78, 94], ['B3', 94, 108], ['B4', 108, 124], ['B5', 124, 136], ['B6', 136, 148]];
  const wallB = { ...MAT.wall, extra: [FY, 0, 0, 0] };
  for (const [id, a, b] of segs) {
    w.at(id);
    w.box(MAT.floor, [(a + b) / 2, FY - 0.05, (ZB + ZF) / 2], [b - a, 0.1, ZF - ZB]);
    if (id !== 'B4') {
      w.box(MAT.ceiling, [(a + b) / 2, CEIL + 0.05, (ZB + ZF) / 2], [b - a, 0.1, ZF - ZB]);
      for (let x = a + 1.2; x < b; x += 2.4) w.box(MAT.woodDark, [x, CEIL - 0.2, (ZB + ZF) / 2], [0.26, 0.4, ZF - ZB]);
    }
    w.box(wallB, [(a + b) / 2, (FY + CEIL) / 2, ZF + 0.15], [b - a, CEIL - FY, 0.3]);
    const wins = WINDOWS_B.filter((q) => q[0] >= a && q[2] <= b);
    wallWithHoles(w, wallB, { z: ZB - 0.15, x0: a, x1: b, y0: FY, y1: CEIL, holes: wins });
    wins.forEach((q) => archWindow(w, q, ZB, FY));
    w.box(MAT.woodDark, [(a + b) / 2, FY + 0.08, ZB + 0.03], [b - a, 0.16, 0.06]);
    w.box(MAT.woodDark, [(a + b) / 2, CEIL - 0.12, ZB + 0.06], [b - a, 0.24, 0.12]);
  }
  // fim da ala
  w.at('B6'); w.box(wallB, [148.15, (FY + CEIL) / 2, (ZB + ZF) / 2], [0.3, CEIL - FY, ZF - ZB]);
  // arcadas entre as salas
  for (const [x, id] of [[62, 'B0'], [78, 'B1'], [94, 'B2'], [108, 'B3'], [124, 'B4'], [136, 'B5']]) {
    w.at(id);
    w.bbox(MAT.woodDark, [x, (FY + CEIL) / 2, ZB + 1.25], [0.7, CEIL - FY, 2.5], 0.03);
    w.bbox(MAT.woodDark, [x, (FY + CEIL) / 2, ZF - 1.25], [0.7, CEIL - FY, 2.5], 0.03);
    w.bbox(MAT.woodDark, [x, CEIL - 0.6, (ZB + ZF) / 2], [0.7, 1.2, ZF - ZB - 5], 0.03);
    w.bbox(MAT.brass, [x, CEIL - 1.25, ZB + 2.52], [0.76, 0.1, 0.12], 0.02);
  }
  for (const [id, a, b] of segs) { w.at(id); if (id !== 'B4') w.light([(a + b) / 2, 1.6, -42], 14, warm(22), { prio: 1 }); w.part(0, 900, { a: [(a + b) / 2, (FY + CEIL) / 2, (ZB + ZF) / 2], p: [(b - a) / 2, (CEIL - FY) / 2, (ZF - ZB) / 2, 0], color: [1, 0.9, 0.7] }); }
}

/* bico de Bunsen com chama azul */
export function bunsen(w, x, y, z) {
  w.lathe(MAT.brass, [[0.0, 0], [0.06, 0], [0.06, 0.015], [0.018, 0.03], [0.014, 0.16], [0.016, 0.17], [0.0, 0.17]], [x, y, z]);
  w.cyl(MAT.iron, [x + 0.03, y + 0.06, z], 0.008, 0.05, [0, 0, Math.PI / 2]);
  w.part(2, 160, { a: [x, y + 0.17, z], p: [0.012, 0.09, 1, 0], scalable: false });
  w.light([x, y + 0.28, z], 1.6, [0.4, 0.55, 1.0]);
}
/* suporte universal com balão de fundo redondo */
export function retort(w, x, y, z, liquid = [0.15, 0.5, 0.35]) {
  w.bbox(MAT.iron, [x, y + 0.01, z], [0.22, 0.02, 0.32], 0.005);
  w.cyl(MAT.iron, [x - 0.07, y + 0.33, z - 0.1], 0.008, 0.64);
  w.cyl(MAT.iron, [x - 0.03, y + 0.36, z - 0.1], 0.006, 0.09, [0, 0, Math.PI / 2]);
  w.lathe({ ...MAT.glass, alpha: 0.16 }, [[0.0, -0.08], [0.06, -0.065], [0.08, 0.0], [0.06, 0.065], [0.02, 0.08], [0.018, 0.2], [0.022, 0.21]], [x, y + 0.36, z], [0, 0, 0], 1, {}, 20);
  w.ball({ pat: 7, color: liquid, emit: liquid.map((c) => c * 0.15), ps: 6 }, [x, y + 0.34, z], 0.062, { dyn: true });
  w.part(1, 50, { a: [x, y + 0.29, z], p: [0.035, 0.08, 0.7, 0], color: liquid.map((c) => c + 0.3), scalable: false });
  bunsen(w, x, y, z);
}
/* tubo de ensaio com líquido */
export function testTube(w, x, y, z, color, fill = 0.5, h = 0.16, r = 0.014) {
  w.lathe({ ...MAT.glass, alpha: 0.16 }, [[0.0, 0], [r * 0.6, 0.002], [r, r], [r, h], [r * 1.15, h + 0.004]], [x, y, z], [0, 0, 0], 1, {}, 12);
  w.lathe({ pat: 7, color, emit: color.map((c) => c * 0.12), ps: 1 / (h * fill) }, [[0.0, 0.002], [r * 0.85, r], [r * 0.85, h * fill], [0.0, h * fill]], [x, y, z], [0, 0, 0], 1, {}, 10);
}
/* erlenmeyer, béquer e proveta */
export function erlenmeyer(w, x, y, z, s = 1, color = [0.1, 0.4, 0.5], fill = 0.45) {
  const P = [[0.0, 0], [0.08, 0], [0.085, 0.01], [0.03, 0.15], [0.022, 0.2], [0.025, 0.21]].map(([a, b]) => [a * s, b * s]);
  w.lathe({ ...MAT.glass, alpha: 0.16 }, P, [x, y, z], [0, 0, 0], 1, {}, 22);
  const hf = 0.15 * fill * s, rt = (0.08 - 0.05 * fill) * s;
  w.lathe({ pat: 7, color, emit: color.map((c) => c * 0.12), ps: 1 / hf }, [[0.0, 0.003], [0.076 * s, 0.006], [rt, hf], [0.0, hf]], [x, y, z], [0, 0, 0], 1, {}, 18);
}
export function beaker(w, x, y, z, r = 0.05, h = 0.12, color = [0.6, 0.3, 0.05], fill = 0.5) {
  w.lathe({ ...MAT.glass, alpha: 0.14 }, [[0.0, 0], [r, 0], [r, h], [r * 1.08, h + 0.006]], [x, y, z], [0, 0, 0], 1, {}, 20);
  w.lathe({ pat: 7, color, emit: color.map((c) => c * 0.1), ps: 1 / (h * fill) }, [[0.0, 0.003], [r * 0.94, 0.003], [r * 0.94, h * fill], [0.0, h * fill]], [x, y, z], [0, 0, 0], 1, {}, 16);
}
/* balança de precisão sob redoma de vidro */
export function balance(w, x, y, z) {
  w.bbox(MAT.woodRed, [x, y + 0.03, z], [0.5, 0.06, 0.3], 0.01);
  w.cyl(MAT.brass, [x, y + 0.2, z], 0.012, 0.3);
  w.box(MAT.brassClean, [x, y + 0.36, z], [0.36, 0.012, 0.012]);
  for (const sx of [-0.17, 0.17]) { w.cyl(MAT.brass, [x + sx, y + 0.27, z], 0.002, 0.18); w.lathe(MAT.brassClean, [[0.0, 0], [0.06, 0.0], [0.065, 0.012], [0.0, 0.01]], [x + sx, y + 0.17, z]); }
  w.lathe(MAT.brass, [[0.0, 0], [0.012, 0], [0.004, 0.05], [0.0, 0.06]], [x, y + 0.36, z]);
  w.add(G.bevelBox(0.48, 0.5, 0.28, 0.01), { ...MAT.glass, alpha: 0.07 }, [x, y + 0.31, z]);
  w.shadow(x, y, z, 0.3, 0.2, 0.5);
}
/* bobina de cobre e ímã em ferradura */
export function coilMagnet(w, x, y, z) {
  w.bbox(MAT.woodRed, [x, y + 0.02, z], [0.5, 0.04, 0.26], 0.01);
  w.add(G.tube(G.helix(0.06, 9, 0.24, 18).map(([a, b, c]) => [x - 0.12 + b, y + 0.1 + a, z + c]), 0.009, 6), MAT.copper);
  w.cyl(MAT.woodDark, [x - 0.0, y + 0.1, z], 0.045, 0.27, [0, 0, Math.PI / 2]);
  w.add(G.torus(0.07, 0.022, { plane: 'xy', seg: 20, sides: 8, a0: Math.PI, a1: TAU }), MAT.red, [x + 0.18, y + 0.12, z], [Math.PI / 2, 0, 0]);
  for (const sz of [-0.07, 0.07]) w.box({ color: [0.7, 0.7, 0.72], metal: 1, rough: 0.25 }, [x + 0.18, y + 0.12, z + sz], [0.045, 0.045, 0.03]);
}
/* galvanômetro com ponteiro */
export function galvanometer(w, x, y, z) {
  w.lathe(MAT.woodRed, [[0.0, 0], [0.12, 0], [0.12, 0.08], [0.0, 0.08]], [x, y, z], [0, 0, 0], 1, {}, 24);
  w.lathe(MAT.brass, [[0.11, 0.08], [0.11, 0.1], [0.0, 0.1]], [x, y, z], [0, 0, 0], 1, {}, 24);
  w.add(G.plane(), { color: [0.85, 0.8, 0.68], rough: 0.7 }, [x, y + 0.082, z], [-Math.PI / 2, 0, 0], [0.19, 0.19, 1]);
  const needle = w.box(MAT.black, [0, 0, 0], [0.004, 0.002, 0.08], [0, 0, 0], { dyn: true });
  return (t, k) => { needle.model = M([x + Math.sin(Math.sin(t * k) * 0.8) * 0.04, y + 0.086, z + Math.cos(Math.sin(t * k) * 0.8) * 0.04 - 0.0], [0, Math.sin(t * k) * 0.8, 0], [0.004, 0.002, 0.08]); };
}
/* tabuleiro com circuito: chave-faca, lâmpada e pilha */
export function circuit(w, x, y, z) {
  w.bbox(MAT.wood, [x, y + 0.02, z], [0.6, 0.04, 0.34], 0.01);
  w.lathe({ ...MAT.glass, alpha: 0.2 }, [[0.0, 0], [0.05, 0], [0.05, 0.16], [0.0, 0.16]], [x - 0.2, y + 0.04, z], [0, 0, 0], 1, {}, 16);
  w.cyl(MAT.copper, [x - 0.2, y + 0.12, z], 0.035, 0.12);
  w.cyl(MAT.iron, [x - 0.2, y + 0.2, z], 0.008, 0.05);
  w.cyl(MAT.brass, [x + 0.2, y + 0.07, z], 0.018, 0.05);
  w.ball({ ...MAT.glass, alpha: 0.25 }, [x + 0.2, y + 0.13, z], 0.04);
  const fil = w.ball(MAT.bulb, [x + 0.2, y + 0.13, z], 0.012, { dyn: true });
  const l = w.light([x + 0.2, y + 0.16, z + 0.05], 1.8, warm(1.4), { flicker: 0.05 });
  w.halo([x + 0.2, y + 0.13, z], 0.12, [1, 0.7, 0.35], 0.9, { light: l });
  w.box(MAT.brass, [x + 0.02, y + 0.05, z], [0.08, 0.02, 0.05]);
  w.box(MAT.brassClean, [x + 0.0, y + 0.09, z], [0.11, 0.008, 0.02], [0, 0, 0.6]);
  w.add(G.tube([[x - 0.2, y + 0.23, z], [x - 0.1, y + 0.08, z + 0.1], [x + 0.0, y + 0.05, z], [x + 0.12, y + 0.06, z - 0.08], [x + 0.2, y + 0.05, z]], 0.004, 4), MAT.copper);
  return { fil, l };
}
/* molécula de bolas e varetas */
function molecule(w, parent, atoms, bonds, s = 1) {
  const CPK = { C: [[0.12, 0.12, 0.13], 0.04], H: [[0.92, 0.92, 0.9], 0.026], O: [[0.75, 0.1, 0.08], 0.042], N: [[0.15, 0.2, 0.7], 0.04] };
  atoms.forEach(([el, x, y, z]) => w.add(w.unit.sphereLo === undefined ? w.unit.sphere : w.unit.sphere, { color: CPK[el][0], rough: 0.3 }, [x * s, y * s, z * s], [0, 0, 0], CPK[el][1] * s / 0.1 * 0.1, { parent }));
  bonds.forEach(([a, b]) => {
    const A = atoms[a].slice(1).map((v) => v * s), B = atoms[b].slice(1).map((v) => v * s);
    w.add(G.tube([A, B], 0.008 * s, 6), { color: [0.75, 0.75, 0.75], rough: 0.4 }, [0, 0, 0], [0, 0, 0], 1, { parent });
  });
}
const BENZENE = (() => {
  const at = [], bo = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; at.push(['C', Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0]); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; at.push(['H', Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0]); bo.push([i, (i + 1) % 6], [i, i + 6]); }
  return [at, bo];
})();

/* ============================ B0 · bancada experimental e escolha do laboratório ============================ */
export function buildB0(w, assets, links) {
  w.at('B0');
  const top = FY + 0.95, bz = -46.5;
  // bancada maciça com tampo de pedra escura e um vão central (o elevador secreto)
  const slate = { ...MAT.stone, color: [0.06, 0.06, 0.065], color2: [0.12, 0.12, 0.13], rough: 0.35, ps: 3 };
  w.bbox(slate, [47.35, top - 0.03, bz], [5.1, 0.06, 1.8], 0.012);
  w.bbox(slate, [54.65, top - 0.03, bz], [5.1, 0.06, 1.8], 0.012);
  w.bbox(slate, [51, top - 0.03, bz + 0.55], [2.2, 0.06, 0.7], 0.012);
  for (const sx of [45.6, 49.1, 52.9, 56.4]) w.bbox(MAT.woodDark, [sx, FY + 0.45, bz], [1.6, 0.9, 1.7], 0.02);
  w.bbox(MAT.woodDark, [51, FY + 0.47, bz + 0.82], [2.2, 0.86, 0.06], 0.01);
  for (const sx of [45.6, 49.1, 52.9, 56.4]) for (const dy of [0.22, 0.5, 0.75]) { w.bbox(MAT.wood, [sx, FY + dy, bz + 0.86], [1.4, 0.22, 0.03], 0.008); w.cyl(MAT.brass, [sx, FY + dy, bz + 0.885], 0.02, 0.02, [Math.PI / 2, 0, 0]); }
  w.occluder([44.8, FY, bz - 0.9], [57.2, top, bz + 0.9]);
  w.shadow(51, FY, bz, 6.4, 1.1, 0.5);
  // tampas do alçapão
  const lidL = w.bbox(MAT.wood, [0, 0, 0], [2.2, 0.04, 0.55], 0.008, [0, 0, 0], { dyn: true });
  const lidR = w.bbox(MAT.wood, [0, 0, 0], [2.2, 0.04, 0.55], 0.008, [0, 0, 0], { dyn: true });
  // instrumentos (o centro fica livre para o painel passar)
  microscopeB(w, 45.3, top, bz - 0.35);
  balance(w, 46.3, top, bz - 0.4);
  retort(w, 47.4, top, bz - 0.35);
  for (let i = 0; i < 6; i++) testTube(w, 48.35 + i * 0.07, top + 0.05, bz + 0.25, [[0.7, 0.1, 0.1], [0.1, 0.5, 0.2], [0.2, 0.3, 0.8], [0.8, 0.6, 0.1], [0.5, 0.1, 0.6], [0.1, 0.6, 0.6]][i], 0.4 + (i % 3) * 0.15);
  w.bbox(MAT.wood, [48.53, top + 0.05, bz + 0.25], [0.5, 0.02, 0.08], 0.005); w.bbox(MAT.wood, [48.53, top + 0.015, bz + 0.25], [0.5, 0.03, 0.1], 0.005);
  erlenmeyer(w, 45.9, top, bz + 0.25, 1.4, [0.1, 0.45, 0.55]); beaker(w, 46.6, top, bz + 0.3, 0.06, 0.14, [0.6, 0.35, 0.06]);
  w.lathe({ ...MAT.glass, alpha: 0.14 }, [[0.0, 0], [0.04, 0], [0.04, 0.012], [0.017, 0.02], [0.017, 0.36], [0.022, 0.37]], [47.1, top, bz + 0.3], [0, 0, 0], 1, {}, 14);
  w.lathe({ pat: 7, color: [0.12, 0.25, 0.5], emit: [0.01, 0.03, 0.06], ps: 1 / 0.2 }, [[0.0, 0.02], [0.015, 0.02], [0.015, 0.22], [0.0, 0.22]], [47.1, top, bz + 0.3], [0, 0, 0], 1, {}, 10);
  coilMagnet(w, 53.1, top, bz - 0.3);
  const galv = galvanometer(w, 54.0, top, bz + 0.2);
  const circ = circuit(w, 55.1, top, bz - 0.35);
  const molB = { m: m4.identity() }; molecule(w, molB, ...BENZENE, 1.1);
  w.cyl(MAT.brass, [56.3, top + 0.15, bz - 0.2], 0.008, 0.3); w.lathe(MAT.woodDark, [[0.0, 0], [0.07, 0], [0.07, 0.02], [0.0, 0.02]], [56.3, top, bz - 0.2]);
  beaker(w, 56.6, top, bz + 0.35, 0.05, 0.11, [0.15, 0.55, 0.2]); erlenmeyer(w, 55.9, top, bz + 0.35, 1.0, [0.55, 0.1, 0.35]);
  // prateleiras com frascos e um cartaz na parede
  for (const [sx, n] of [[47.1, 5], [54.9, 5]]) {
    for (const sy of [-1.6, -0.9]) { w.bbox(MAT.woodDark, [sx, sy, ZB + 0.25], [2.4, 0.05, 0.42], 0.01); for (let i = 0; i < n; i++) bottle(w, sx - 0.95 + i * 0.47, sy + 0.025, ZB + 0.3, 0.2 + (i % 3) * 0.05, 0.05, [[0.5, 0.25, 0.05], [0.1, 0.35, 0.15], [0.4, 0.06, 0.05], [0.15, 0.2, 0.45], [0.55, 0.45, 0.2]][(i + sy * 3) & 3 + (i % 2)] || [0.5, 0.3, 0.1], 0.5); }
  }
  w.bbox(MAT.woodDark, [51, -0.7, ZB + 0.04], [1.42, 1.85, 0.05], 0.01);
  w.sign(assets.posterOptics, [51, -0.7, ZB + 0.075], [0, 0, 0], [1.3, 1.73], { rough: 0.85 });
  pendant(w, 47.8, 0.6, -45.4, CEIL, 9, 7); pendant(w, 54.2, 0.6, -45.4, CEIL, 9, 7);

  // ---------- painel "ESCOLHA SEU LABORATÓRIO" ----------
  const P = { m: m4.identity() }, rel = (loc) => ({ m: m4.identity(), loc });
  const W = 3.6, H = 2.36;
  w.bbox(MAT.woodDark, [0, 0, -0.06], [W, H, 0.16], 0.04, [0, 0, 0], { parent: P });
  for (const [dx, dy, sw, sh] of [[0, H / 2 - 0.04, W, 0.08], [0, -H / 2 + 0.04, W, 0.08], [-W / 2 + 0.04, 0, 0.08, H], [W / 2 - 0.04, 0, 0.08, H], [0, -0.08, 0.06, H - 0.6]]) w.bbox(MAT.brass, [dx, dy, 0.035], [sw, sh, 0.04], 0.012, [0, 0, 0], { parent: P });
  w.sign(assets.choice.title, [0, H / 2 - 0.17, 0.04], [0, 0, 0], [2.6, 0.3], { rough: 0.35 }, { parent: P });
  for (const [x, y] of [[-W / 2 + 0.12, H / 2 - 0.12], [W / 2 - 0.12, H / 2 - 0.12], [-W / 2 + 0.12, -H / 2 + 0.12], [W / 2 - 0.12, -H / 2 + 0.12]]) w.ball(MAT.brassClean, [x, y, 0.06], 0.025, { parent: P });
  // engrenagens decorativas nas laterais
  const gears = [];
  for (const [gx, gy, r, n] of [[-W / 2 - 0.12, 0.25, 0.34, 18], [W / 2 + 0.12, 0.25, 0.34, 18], [-W / 2 + 0.05, -0.55, 0.18, 11], [W / 2 - 0.05, -0.55, 0.18, 11], [0, H / 2 + 0.06, 0.2, 12]]) {
    const g = { m: m4.identity(), loc: M([gx, gy, -0.02]), r, dir: gx < 0 ? 1 : -1 };
    w.add(G.gear(n, r, r * 0.84, 0.05), MAT.brass, [0, 0, 0], [0, 0, 0], 1, { parent: g });
    w.cyl(MAT.brassClean, [0, 0, 0.03], r * 0.25, 0.04, [Math.PI / 2, 0, 0], { parent: g });
    gears.push(g);
  }
  // dois compartimentos
  const opts = [];
  for (const [id, sx, label] of [['fisica', -0.88, 'Laboratório de Física'], ['quimica', 0.88, 'Laboratório de Química']]) {
    const C = { m: m4.identity(), sx, push: 0 };
    w.box(id === 'fisica' ? { ...MAT.felt, color: [0.04, 0.1, 0.07] } : { ...MAT.velvet, color: [0.16, 0.025, 0.03] }, [0, 0.33, 0.035], [1.56, 1.1, 0.01], [0, 0, 0], { parent: C });
    for (const [dx, dy, ww, hh] of [[0, 0.9, 1.6, 0.05], [0, -0.24, 1.6, 0.05], [-0.8, 0.33, 0.05, 1.18], [0.8, 0.33, 0.05, 1.18]]) w.bbox(MAT.brassClean, [dx, dy, 0.05], [ww, hh, 0.06], 0.012, [0, 0, 0], { parent: C });
    const frame = w.bbox(MAT.brassClean, [0, -0.83, 0.04], [1.62, 0.32, 0.04], 0.015, [0, 0, 0], { parent: C });
    w.sign(assets.choice[id + 'Card'], [0, -0.46, 0.035], [0, 0, 0], [1.5, 0.4], { rough: 0.8 }, { parent: C });
    const btn = w.sign(assets.choice[id + 'Btn'], [0, -0.83, 0.07], [0, 0, 0], [1.52, 0.24], { rough: 0.3, extra: [0.0, 0.5, 0, 0] }, { parent: C });
    w.add(G.plane(), { ...MAT.glass, alpha: 0.06 }, [0, 0.33, 0.1], [0, 0, 0], [1.56, 1.1, 1], { parent: C });
    const shutter = w.box(MAT.brass, [0, 0, 0], [1.56, 1.1, 0.02], [0, 0, 0], { dyn: true });
    const lamp = w.light([0, 0, 0], 2.6, warm(2.5));
    const dio = { m: m4.identity() };
    const anim = {};
    if (id === 'fisica') {
      w.box(MAT.brass, [0, 0.78, 0.1], [0.9, 0.02, 0.02], [0, 0, 0], { parent: dio });
      for (const sx2 of [-0.43, 0.43]) w.cyl(MAT.brass, [sx2, 0.42, 0.1], 0.008, 0.72, [0, 0, 0], { parent: dio });
      anim.pend = { m: m4.identity() };
      w.cyl({ color: [0.85, 0.8, 0.7], rough: 0.8 }, [0, -0.22, 0], 0.0025, 0.44, [0, 0, 0], { parent: anim.pend });
      w.ball(MAT.brassClean, [0, -0.47, 0], 0.055, { parent: anim.pend });
      w.add(G.torus(0.1, 0.03, { plane: 'xy', seg: 20, sides: 8, a0: Math.PI, a1: TAU }), MAT.red, [0.3, 0.08, 0.12], [0, 0, 0], 1, { parent: dio });
      for (const s2 of [-0.1, 0.1]) w.box({ color: [0.75, 0.75, 0.78], metal: 1, rough: 0.2 }, [0.3 + s2, 0.04, 0.12], [0.06, 0.06, 0.06], [0, 0, 0], { parent: dio });
      w.add(G.tube(G.helix(0.05, 7, 0.2, 18).map(([a, b, c]) => [-0.3 + b - 0.1, 0.05 + a, 0.12 + c]), 0.007, 5), MAT.copper, [0, 0, 0], [0, 0, 0], 1, { parent: dio });
      anim.field = w.part(7, 300, { a: [0, 0, 0], p: [0.1, 1, 1, 0], color: [1.0, 0.8, 0.45], amt: 0.6, scalable: false });
    } else {
      const E = [[0.0, 0], [0.13, 0], [0.135, 0.015], [0.045, 0.24], [0.034, 0.33], [0.038, 0.345]];
      w.lathe({ ...MAT.glass, alpha: 0.16 }, E, [-0.32, -0.2, 0.12], [0, 0, 0], 1, { parent: dio }, 22);
      w.lathe({ pat: 7, color: [0.1, 0.55, 0.45], emit: [0.02, 0.12, 0.1], ps: 1 / 0.13 }, [[0.0, 0.004], [0.125, 0.008], [0.08, 0.13], [0.0, 0.13]], [-0.32, -0.2, 0.12], [0, 0, 0], 1, { parent: dio }, 18);
      anim.bub = w.part(1, 60, { a: [0, 0, 0], p: [0.06, 0.12, 0.6, 0], color: [0.4, 0.9, 0.8], scalable: false });
      anim.mol = { m: m4.identity() }; molecule(w, anim.mol, ...BENZENE, 1.2);
      for (let i = 0; i < 3; i++) { const cs = [[0.7, 0.15, 0.1], [0.85, 0.65, 0.1], [0.2, 0.3, 0.8]][i]; w.lathe({ ...MAT.glass, alpha: 0.16 }, [[0.0, 0], [0.012, 0.002], [0.018, 0.02], [0.018, 0.2], [0.021, 0.205]], [0.18 + i * 0.1, -0.2, 0.12], [0, 0, 0], 1, { parent: dio }, 12); w.lathe({ pat: 7, color: cs, emit: cs.map((c) => c * 0.15), ps: 9 }, [[0.0, 0.003], [0.015, 0.02], [0.015, 0.11], [0.0, 0.11]], [0.18 + i * 0.1, -0.2, 0.12], [0, 0, 0], 1, { parent: dio }, 10); }
      w.box(MAT.wood, [0.28, -0.12, 0.12], [0.36, 0.02, 0.06], [0, 0, 0], { parent: dio });
    }
    opts.push({ id, C, frame, btn, shutter, lamp, dio, anim, label, hl: 0 });
  }
  const panelSpot = w.light([51, 1.6, -42.5], 9, warm(16), { spot: [0, -0.62, -0.78], cos: 0.6, prio: 5 });
  const steam = w.part(4, 140, { a: [51, top, bz - 0.35], p: [3, 0.9, 2.2, 0], amt: 0 });

  // geometria de colisão dos compartimentos (no espaço do compartimento)
  const ray2local = (ray, Mx) => { const inv = m4.invert(Mx); const o = m4.transformPoint(inv, ray.origin); const e = m4.transformPoint(inv, v3.add(ray.origin, ray.dir)); return { o, d: v3.norm(v3.sub(e, o)) }; };
  const boxHit = ({ o, d }, mn, mx) => { let t0 = -1e9, t1 = 1e9; for (let i = 0; i < 3; i++) { const inv = 1 / d[i]; let a = (mn[i] - o[i]) * inv, b = (mx[i] - o[i]) * inv; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); } return t1 >= Math.max(t0, 0) ? t0 : -1; };
  let ready = 0;
  for (const o of opts) {
    w.pick('lab-' + o.id, {
      center: () => [o.C.m[12], o.C.m[13], o.C.m[14]], radius: 1.2, label: `Entrar no ${o.label.toLowerCase()}`, alwaysLabel: true,
      enabled: () => ready > 0.95,
      hit: (ray) => boxHit(ray2local(ray, o.C.m), [-0.82, -1.0, -0.1], [0.82, 0.92, 0.3]),
      click: () => assets.go(o.id === 'fisica' ? links.fisica : links.quimica, o.id)
    });
  }

  w.onUpdate((st) => {
    const u = st.reduce ? (st.u[4] > 0.05 ? 1 : 0) * 1 : st.u[4];
    // mecanismo: tampas abrem, painel sobe, persianas recolhem, painel avança
    const lid = seg(u, 0.32, 0.39), rise = seg(u, 0.35, 0.5), open = seg(u, 0.47, 0.55), fwd = seg(u, 0.52, 0.6); // depois de a bancada estar enquadrada (0,31)
    const R = st.reduce;
    const L = R ? (u > 0 ? 1 : 0) : 1;
    const lidA = (R ? L : lid) * 1.75;
    lidL.model = m4.multiply(M([51, top - 0.01, bz - 0.85]), M([0, 0, 0.275], [-lidA, 0, 0]));
    lidR.model = m4.multiply(M([51, top - 0.01, bz + 0.25]), M([0, 0, -0.275], [lidA, 0, 0]));
    lidL.model = m4.multiply(M([51, top - 0.01, bz - 0.86]), m4.multiply(M([0, 0, 0], [-lidA, 0, 0]), M([0, 0, 0.275])));
    lidR.model = m4.multiply(M([51, top - 0.01, bz + 0.26]), m4.multiply(M([0, 0, 0], [lidA, 0, 0]), M([0, 0, -0.275])));
    const rr = R ? L : rise, oo = R ? L : open, ff = R ? L : fwd;
    ready = ff;
    const py = lerp(-6.0, -1.62, rr) - Math.sin(ff * Math.PI) * 0.06, pz = lerp(bz - 0.3, -44.95, ff);
    const pitch = lerp(0, 0.1, ff) + (1 - rr) * 0.04 * Math.sin(st.time * 30) * (rr > 0 && rr < 1 ? 1 : 0);
    P.m = M([51, py, pz], [-pitch, 0, 0]);
    const spin = (rr * 6 + oo * 3 + ff * 4);
    for (const g of gears) { const k = g.dir * (spin / g.r * 0.5 + st.time * 0.15 * (st.hover?.startsWith('lab-') ? 3 : 1)); g.m = m4.multiply(P.m, m4.multiply(g.loc, M([0, 0, 0], [0, 0, k]))); }
    steam.amt = st.calm ? 0 : clamp(1 - Math.abs(u - 0.49) / 0.05, 0, 1) * 1.2;
    steam.a = [51, top + 0.05, bz - 0.4];
    for (const o of opts) {
      const hov = st.hover === 'lab-' + o.id || st.focusLab === o.id;
      o.hl += ((hov ? 1 : 0) - o.hl) * (1 - Math.exp(-st.dt * 8));
      const other = st.hover?.startsWith('lab-') && !hov ? 1 : 0;
      o.C.m = m4.multiply(P.m, M([o.C.sx, -0.1, 0.02 + o.hl * 0.1], [0, -o.C.sx * 0.05 * o.hl, 0]));
      o.dio.m = o.C.m;
      o.frame.hl = o.btn.hl = o.hl;
      o.btn.mat.extra = [o.hl * 0.3, 0.5, 0, 0];
      const sh = (1 - oo);
      o.shutter.model = m4.multiply(o.C.m, M([0, 0.33 + (1 - sh) * 0.62, 0.11], [0, 0, 0], [1.56, Math.max(0.001, 1.1 * sh), 0.02]));
      o.shutter.hidden = sh < 0.01;
      const lp = m4.transformPoint(o.C.m, [0, 0.82, 0.25]); o.lamp.pos = lp.slice(0, 3);
      o.lamp.k = (0.35 + 0.65 * oo) * (1 + o.hl * 2.2) * (1 - other * 0.45);
      o.lamp.color = [1.0, 0.7 + o.hl * 0.08, 0.4 + o.hl * 0.12].map((c) => c * 2.5);
      const sp = 1 + o.hl * 2.5;
      if (o.anim.pend) { o.anim.pend.m = m4.multiply(o.C.m, M([0, 0.78, 0.1], [0, 0, Math.sin(st.time * 2.4 * sp) * (0.3 + o.hl * 0.25) * Math.max(0.2, st.motion)])); const fp = m4.transformPoint(o.C.m, [0.3, 0.06, 0.12]); o.anim.field.a = fp.slice(0, 3); o.anim.field.p = [0.11, 1, sp, 0]; o.anim.field.amt = oo * (0.5 + o.hl); }
      if (o.anim.mol) { o.anim.mol.m = m4.multiply(o.C.m, M([0.25, 0.5, 0.12], [st.time * 0.5 * sp, st.time * 0.8 * sp, 0])); const bp = m4.transformPoint(o.C.m, [-0.32, -0.19, 0.12]); o.anim.bub.a = bp.slice(0, 3); o.anim.bub.p = [0.07, 0.12, 0.5 * sp, 0]; o.anim.bub.amt = oo; }
    }
    panelSpot.k = 0.4 + 0.6 * ff;
    molB.m = M([56.3, top + 0.42, bz - 0.2], [st.time * 0.3, st.time * 0.5, 0]);
    galv(st.time, 1.3);
    circ.fil.mat.emit = [4 + Math.sin(st.time * 13) * 0.3, 2.4, 1.0];
  });
  return { opts, focus: (id) => { for (const o of opts) o.focused = o.id === id; } };
}

/* microscópio (versão da ala B) */
function microscopeB(w, x, y, z) {
  w.bbox(MAT.iron, [x, y + 0.015, z], [0.16, 0.03, 0.2], 0.01);
  w.cyl(MAT.brass, [x, y + 0.12, z - 0.06], 0.018, 0.2);
  w.bbox(MAT.brass, [x, y + 0.13, z], [0.1, 0.012, 0.09], 0.004);
  w.cyl(MAT.brassClean, [x, y + 0.3, z + 0.01], 0.026, 0.24, [0.25, 0, 0]);
  w.cyl(MAT.black, [x, y + 0.43, z + 0.045], 0.018, 0.05, [0.25, 0, 0]);
  w.shadow(x, y, z, 0.13, 0.16, 0.5);
}
