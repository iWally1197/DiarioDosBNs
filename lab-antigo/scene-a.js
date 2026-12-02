/* Diário dos BNs — Laboratório Antigo: ala A (sala do quadro, salão das letras, bancada das telas).
   Coordenadas em metros; piso da ala A em y = 0, parede do fundo em z = -8. */
import * as G from './geometry.js';
import { MAT, M, TAU, clamp, smooth } from './world.js';
import { m4 } from '../cosmos/engine.js';
import * as T from './textures.js';
import { LetterSet } from './letters.js';

export const SUN_DIR = (() => { const v = [0.62, -0.45, 0.64], l = Math.hypot(...v); return v.map((x) => x / l); })();
export const WINDOWS_A = [[-9.4, 1.6, -7.0, 6.2], [6.6, 1.6, 9.0, 6.2], [15.3, 1.6, 17.7, 6.2]];
const WARM = [1.0, 0.70, 0.40];
const warm = (k) => WARM.map((c) => c * k);

/* parede com aberturas retangulares (x0..x1, y0..y1) num plano z (normal ±z) */
export function wallWithHoles(w, mat, { z, x0, x1, y0 = 0, y1 = 7, thick = 0.3, holes = [] }) {
  const hs = holes.slice().sort((a, b) => a[0] - b[0]);
  let x = x0;
  for (const [hx0, hy0, hx1, hy1] of hs) {
    if (hx0 > x) w.box(mat, [(x + hx0) / 2, (y0 + y1) / 2, z], [hx0 - x, y1 - y0, thick]);
    if (hy0 > y0) w.box(mat, [(hx0 + hx1) / 2, (y0 + hy0) / 2, z], [hx1 - hx0, hy0 - y0, thick]);
    if (hy1 < y1) w.box(mat, [(hx0 + hx1) / 2, (hy1 + y1) / 2, z], [hx1 - hx0, y1 - hy1, thick]);
    x = hx1;
  }
  if (x < x1) w.box(mat, [(x + x1) / 2, (y0 + y1) / 2, z], [x1 - x, y1 - y0, thick]);
}

/* janela em arco com vista para o fim de tarde, peitoril e moldura */
export function archWindow(w, [x0, y0, x1, y1], z, floorY = 0) {
  const W = x1 - x0, H = y1 - y0, cx = (x0 + x1) / 2;
  w.add(w.unit.plane, { ...MAT.window, extra: [H / W, 1.7, 0, 0] }, [cx, (y0 + y1) / 2, z - 0.12], [0, 0, 0], [W, H, 1], { twoSided: true });
  w.bbox(MAT.wood, [cx, y0 - 0.04, z + 0.1], [W + 0.3, 0.08, 0.34], 0.015);
  w.box(MAT.woodDark, [cx, y0 - 0.25, z + 0.04], [W + 0.1, 0.35, 0.1]);
  w.torus(MAT.woodDark, [cx, y1 - W / 2, z + 0.02], W / 2 + 0.06, 0.07, [0, 0, 0], {}, { plane: 'xy', a0: 0, a1: Math.PI, seg: 24, sides: 8 });
  for (const sx of [x0 - 0.06, x1 + 0.06]) w.box(MAT.woodDark, [sx, (y0 + y1 - W / 2) / 2, z + 0.02], [0.12, H - W / 2, 0.14]);
}

/* casca da ala A: piso, teto com vigas, paredes e arcadas entre as salas */
export function buildShellA(w) {
  const Z0 = -8, Z1 = 9, H = 7;
  const segs = [['A0', -12, 10.5], ['A1', 10.5, 22.5], ['A2', 22.5, 40.5]];
  for (const [id, a, b] of segs) {
    w.at(id);
    w.box(MAT.floor, [(a + b) / 2, -0.05, (Z0 + Z1) / 2], [b - a, 0.1, Z1 - Z0]);
    w.box(MAT.ceiling, [(a + b) / 2, H + 0.05, (Z0 + Z1) / 2], [b - a, 0.1, Z1 - Z0]);
    for (let x = a + 1.2; x < b; x += 2.4) w.box(MAT.woodDark, [x, H - 0.2, (Z0 + Z1) / 2], [0.26, 0.4, Z1 - Z0], [0, 0, 0], {});
    w.box(MAT.wall, [(a + b) / 2, H / 2, Z1 + 0.15], [b - a, H, 0.3]);
    // rodapé e cornija
    w.box(MAT.woodDark, [(a + b) / 2, 0.08, Z0 + 0.03], [b - a, 0.16, 0.06]);
    w.box(MAT.woodDark, [(a + b) / 2, H - 0.12, Z0 + 0.06], [b - a, 0.24, 0.12]);
  }
  w.at('A0');
  wallWithHoles(w, MAT.wall, { z: Z0 - 0.15, x0: -12, x1: 10.5, holes: WINDOWS_A.slice(0, 2) });
  w.box(MAT.wall, [-12.15, H / 2, (Z0 + Z1) / 2], [0.3, H, Z1 - Z0]);
  WINDOWS_A.slice(0, 2).forEach((win) => archWindow(w, win, Z0));
  w.at('A1');
  wallWithHoles(w, MAT.wall, { z: Z0 - 0.15, x0: 10.5, x1: 22.5, holes: [WINDOWS_A[2]] });
  archWindow(w, WINDOWS_A[2], Z0);
  w.at('A2');
  wallWithHoles(w, MAT.wall, { z: Z0 - 0.15, x0: 22.5, x1: 40.5, holes: [[26, 0, 34, 6.4]] });
  w.box(MAT.wall, [40.65, H / 2, (Z0 + Z1) / 2], [0.3, H, Z1 - Z0]);
  // arcadas entre as salas: pilastras junto às paredes e uma verga no alto
  for (const [x, id] of [[10.5, 'A0'], [22.5, 'A1']]) {
    w.at(id);
    w.bbox(MAT.woodDark, [x, H / 2, -6.85], [0.7, H, 2.3], 0.03);
    w.bbox(MAT.woodDark, [x, H / 2, 7.85], [0.7, H, 2.3], 0.03);
    w.bbox(MAT.woodDark, [x, 6.3, 0.5], [0.7, 1.4, 13.4], 0.03);
    for (const z of [-5.62, 6.62]) { w.bbox(MAT.brass, [x, 5.52, z], [0.76, 0.1, 0.16], 0.02); w.bbox(MAT.wood, [x, 0.6, z], [0.78, 1.2, 0.2], 0.02); }
    // arandelas nas pilastras
    for (const sx of [-0.4, 0.4]) {
      const p = [x + sx, 2.7, -5.85];
      w.cyl(MAT.brass, [p[0], p[1] - 0.12, p[2]], 0.035, 0.3);
      w.lathe(MAT.glassAmber, [[0.02, 0], [0.07, 0.04], [0.08, 0.16], [0.05, 0.2]], [p[0], p[1], p[2]], [0, 0, 0], 1, {});
      const l = w.light([p[0], p[1] + 0.1, p[2] + 0.1], 5, warm(2.2), { flicker: 0.04 });
      w.halo([p[0], p[1] + 0.1, p[2]], 0.28, [1.0, 0.62, 0.3], 0.9, { light: l });
    }
  }
}

/* lâmpada pendente com cúpula de esmalte verde */
export function pendant(w, x, y, z, ceil = 7, k = 15, r = 7.5) {
  w.cyl(MAT.iron, [x, (ceil + y + 0.32) / 2, z], 0.008, ceil - y - 0.32);
  w.lathe(MAT.brass, [[0.0, 0.3], [0.05, 0.3], [0.05, 0.26], [0.035, 0.2], [0.0, 0.2]], [x, y, z]);
  w.lathe(MAT.enamel, [[0.27, 0.0], [0.26, 0.01], [0.2, 0.1], [0.08, 0.2], [0.03, 0.23]], [x, y, z]);
  w.lathe(MAT.enamelIn, [[0.03, 0.22], [0.075, 0.195], [0.19, 0.1], [0.25, 0.012]], [x, y - 0.004, z]);
  w.ball(MAT.bulb, [x, y + 0.06, z], 0.05);
  const l = w.light([x, y - 0.05, z], r, warm(k), { flicker: 0.02 });
  w.halo([x, y + 0.04, z], 0.32, [1.0, 0.7, 0.4], 1.3, { light: l });
  return l;
}

/* garrafas e frascos de vidro com líquido */
export function bottle(w, x, y, z, h = 0.3, r = 0.06, color = [0.6, 0.3, 0.1], fill = 0.6) {
  const prof = [[0.001, 0], [r, 0.0], [r, h * 0.62], [r * 0.45, h * 0.8], [r * 0.32, h * 0.86], [r * 0.32, h], [r * 0.38, h * 1.02]];
  w.lathe({ ...MAT.glass, alpha: 0.18 }, prof, [x, y, z], [0, 0, 0], 1, {}, 18);
  if (fill > 0) w.lathe({ pat: 7, color, emit: color.map((c) => c * 0.08), rough: 0.1, ps: 1 / Math.max(0.05, h * 0.62 * fill) }, [[0.001, 0.004], [r * 0.9, 0.004], [r * 0.9, h * 0.62 * fill], [0.001, h * 0.62 * fill]], [x, y, z], [0, 0, 0], 1, { dyn: true }, 16);
  w.cyl(MAT.woodRed, [x, y + h + 0.02, z], r * 0.3, 0.05, [0, 0, 0], {});
}

/* livro fechado (deitado) */
function book(w, x, y, z, s = [0.26, 0.05, 0.19], rotY = 0, mat = MAT.leather) {
  w.bbox(mat, [x, y + s[1] / 2, z], s, 0.006, [0, rotY, 0]);
  w.box({ ...MAT.paper, color: [0.78, 0.70, 0.55] }, [x + Math.sin(rotY) * 0.006, y + s[1] / 2, z + Math.cos(rotY) * 0.006], [s[0] * 0.94, s[1] * 0.8, s[2] * 0.98], [0, rotY, 0]);
}

/* microscópio de latão */
function microscope(w, x, y, z) {
  w.bbox(MAT.iron, [x, y + 0.015, z], [0.16, 0.03, 0.2], 0.01);
  w.cyl(MAT.brass, [x, y + 0.12, z - 0.06], 0.018, 0.2);
  w.bbox(MAT.brass, [x, y + 0.13, z], [0.1, 0.012, 0.09], 0.004);
  w.add(G.tube([[0, 0.22, -0.06], [0, 0.26, -0.03], [0, 0.3, 0.0]].map(([a, b, c]) => [x + a, y + b, z + c]), 0.014, 8), MAT.brass);
  w.cyl(MAT.brassClean, [x, y + 0.3, z + 0.01], 0.026, 0.24, [0.25, 0, 0]);
  w.cyl(MAT.black, [x, y + 0.43, z + 0.045], 0.018, 0.05, [0.25, 0, 0]);
  w.cyl(MAT.brass, [x, y + 0.17, z + 0.0], 0.02, 0.05);
  w.shadow(x, y, z, 0.13, 0.16, 0.5);
}

/* globo terrestre sobre pé de latão */
function globe(w, x, y, z, tex) {
  w.lathe(MAT.wood, [[0.0, 0], [0.11, 0], [0.11, 0.02], [0.05, 0.05], [0.025, 0.2], [0.0, 0.22]], [x, y, z]);
  const g = w.add(w.unit.sphere, { pat: 9, color: [1, 1, 1], rough: 0.45, tex }, [x, y + 0.42, z], [0, 0, 0.41], 0.17, { dyn: true });
  w.torus(MAT.brass, [x, y + 0.42, z], 0.19, 0.008, [0, 0, 0.41], {}, { plane: 'xy', seg: 40, sides: 6 });
  w.shadow(x, y, z, 0.16, 0.16, 0.45);
  return g;
}

/* garrafa de Leyden */
function leyden(w, x, y, z) {
  w.lathe({ ...MAT.glass, alpha: 0.2 }, [[0.001, 0], [0.07, 0], [0.07, 0.22], [0.06, 0.24], [0.04, 0.25]], [x, y, z], [0, 0, 0], 1, {}, 20);
  w.lathe({ ...MAT.copper, extra: [0.1, 0, 0, 0] }, [[0.001, 0.003], [0.072, 0.003], [0.072, 0.14], [0.001, 0.14]], [x, y, z], [0, 0, 0], 1, {}, 20);
  w.cyl(MAT.woodRed, [x, y + 0.255, z], 0.045, 0.02);
  w.cyl(MAT.brass, [x, y + 0.33, z], 0.006, 0.17);
  w.ball(MAT.brassClean, [x, y + 0.42, z], 0.025);
  w.shadow(x, y, z, 0.09, 0.09, 0.5);
}

/* ============================ A0 · sala do quadro ============================ */
export function buildA0(w, assets) {
  w.at('A0');
  const Z0 = -8;
  // quadro de giz: moldura, lousa e calha
  const bx = 0, by = 2.75, bz = -7.93;
  w.bbox(MAT.woodDark, [bx, by + 1.91, -7.9], [8.84, 0.22, 0.12], 0.02);
  w.bbox(MAT.woodDark, [bx, by - 1.91, -7.9], [8.84, 0.22, 0.12], 0.02);
  w.bbox(MAT.woodDark, [bx - 4.31, by, -7.9], [0.22, 3.6, 0.12], 0.02);
  w.bbox(MAT.woodDark, [bx + 4.31, by, -7.9], [0.22, 3.6, 0.12], 0.02);
  w.bbox(MAT.wood, [bx, by - 1.83, -7.74], [8.5, 0.035, 0.24], 0.008);
  w.box(MAT.wood, [bx, by - 1.8, -7.62], [8.5, 0.05, 0.02]);
  const board = w.add(w.unit.plane, { ...MAT.slate, tex: assets.boardTex, reveal: 0 }, [bx, by, bz], [0, 0, 0], [8.4, 3.6, 1], { dyn: true });
  // giz e apagador na calha
  for (const [dx, a] of [[-2.9, 0.2], [-2.75, -0.4], [3.1, 1.2]]) w.cyl(MAT.chalk, [dx, by - 1.795, -7.7], 0.011, 0.085, [0, a, Math.PI / 2]);
  w.bbox(MAT.woodRed, [2.2, by - 1.78, -7.72], [0.24, 0.05, 0.08], 0.01);
  w.box(MAT.felt, [2.2, by - 1.81, -7.72], [0.23, 0.02, 0.075]);
  // luminárias de quadro
  const spots = [];
  for (const sx of [-2.6, 2.6]) {
    w.add(G.tube([[sx, 5.0, -7.97], [sx, 5.42, -7.7], [sx, 5.5, -7.2], [sx, 5.4, -6.85]], 0.016, 8), MAT.brass);
    w.cyl(MAT.brass, [sx, 5.0, -7.96], 0.05, 0.03, [Math.PI / 2, 0, 0]);
    w.lathe(MAT.enamel, [[0.2, 0.0], [0.19, 0.014], [0.08, 0.14], [0.035, 0.165]], [sx, 5.3, -6.82], [0.75, 0, 0]);
    w.lathe(MAT.enamelIn, [[0.035, 0.155], [0.075, 0.13], [0.185, 0.014]], [sx, 5.298, -6.822], [0.75, 0, 0]);
    const dir = [-sx * 0.1, -0.72, -0.62]; const l = Math.hypot(...dir);
    spots.push(w.light([sx, 5.22, -6.9], 11, warm(13), { spot: dir.map((v) => v / l), cos: 0.3, prio: 6 }));
    w.halo([sx, 5.22, -6.92], 0.3, [1.0, 0.8, 0.5], 1.1);
  }
  // relógio de parede com pêndulo
  const cx = 5.55, cy = 3.35, cz = -7.86;
  w.bbox(MAT.woodRed, [cx, cy - 0.35, cz], [0.62, 1.5, 0.16], 0.03);
  w.bbox(MAT.woodRed, [cx, cy + 0.48, cz + 0.02], [0.7, 0.12, 0.2], 0.02);
  w.lathe(MAT.brass, [[0.27, 0], [0.27, 0.025], [0.25, 0.03], [0.001, 0.03]], [cx, cy + 0.12, cz + 0.08], [Math.PI / 2, 0, 0], 1, {}, 40);
  w.add(G.lathe([[0.001, 0], [0.245, 0], [0.245, 0.002], [0.001, 0.002]], 48), { pat: 9, color: [1, 1, 1], rough: 0.6, tex: assets.clockTex }, [cx, cy + 0.12, cz + 0.112], [Math.PI / 2, Math.PI, 0], 1, { dyn: true });
  const hand = (len, wid, mat) => w.box(mat, [0, 0, 0], [wid, len, 0.006], [0, 0, 0], { dyn: true });
  const hh = hand(0.13, 0.016, MAT.black), mh = hand(0.2, 0.011, MAT.black), sh = hand(0.21, 0.004, MAT.red);
  w.add(G.plane(), { ...MAT.glass, alpha: 0.08 }, [cx, cy - 0.62, cz + 0.085], [0, 0, 0], [0.42, 0.62, 1], {});
  const pend = { m: m4.identity() };
  w.cyl(MAT.brass, [0, -0.23, 0], 0.004, 0.46, [0, 0, 0], { parent: pend });
  w.add(w.unit.cyl, MAT.brassClean, [0, -0.46, 0.0], [Math.PI / 2, 0, 0], [0.07, 0.015, 0.07], { parent: pend });
  w.onUpdate((st) => {
    const now = new Date(); const s = now.getSeconds() + now.getMilliseconds() / 1000, m = now.getMinutes() + s / 60, h = (now.getHours() % 12) + m / 60;
    const set = (it, a, len) => { it.model = M([cx + Math.sin(a) * len / 2, cy + 0.12 + Math.cos(a) * len / 2, cz + 0.12], [0, 0, -a], it.s3); };
    set(hh, h / 12 * TAU, 0.13); set(mh, m / 60 * TAU, 0.2); set(sh, Math.floor(s) / 60 * TAU, 0.21);
    pend.m = M([cx, cy - 0.24, cz + 0.05], [0, 0, Math.sin(st.real * Math.PI) * 0.16 * st.motion]);
  });
  // cartaz das leis do movimento
  w.bbox(MAT.woodDark, [-5.75, 3.15, -7.92], [1.32, 1.72, 0.05], 0.01);
  w.sign(assets.posterTex, [-5.75, 3.15, -7.885], [0, 0, 0], [1.2, 1.6], { rough: 0.85 });
  // barômetro de latão
  w.bbox(MAT.wood, [9.75, 3.2, -7.93], [0.24, 1.1, 0.05], 0.01);
  w.cyl(MAT.glass, [9.75, 3.15, -7.88], 0.012, 0.8);
  w.cyl({ color: [0.5, 0.5, 0.52], metal: 1, rough: 0.15 }, [9.75, 2.95, -7.88], 0.006, 0.42);
  w.lathe(MAT.brass, [[0.1, 0], [0.1, 0.02], [0.001, 0.02]], [9.75, 3.55, -7.9], [Math.PI / 2, 0, 0], 1, {}, 32);
  // vitrine de frascos (à esquerda da janela)
  const vx = -10.9, vz = -7.55;
  w.bbox(MAT.woodDark, [vx, 0.45, vz], [1.6, 0.9, 0.6], 0.02);
  w.bbox(MAT.woodDark, [vx, 2.6, vz], [1.64, 0.1, 0.62], 0.02);
  for (const sx of [-0.78, 0.78]) w.box(MAT.woodDark, [vx + sx, 1.72, vz], [0.06, 1.7, 0.56]);
  w.box(MAT.woodDark, [vx, 1.72, vz - 0.26], [1.5, 1.7, 0.04]);
  for (const sy of [1.3, 1.85]) w.box(MAT.wood, [vx, sy, vz], [1.5, 0.03, 0.5]);
  const cols = [[0.55, 0.25, 0.05], [0.10, 0.35, 0.12], [0.45, 0.06, 0.05], [0.12, 0.2, 0.42], [0.6, 0.5, 0.2]];
  let ci = 0;
  for (const sy of [0.91, 1.32, 1.87]) for (let i = 0; i < 5; i++) { const hgt = 0.18 + ((i * 7 + sy * 10) % 3) * 0.06; bottle(w, vx - 0.6 + i * 0.3, sy, vz + 0.02, hgt, 0.045 + (i % 2) * 0.015, cols[ci++ % 5], 0.3 + (i % 3) * 0.25); }
  w.add(G.plane(), { ...MAT.glass, alpha: 0.07 }, [vx, 1.72, vz + 0.3], [0, 0, 0], [1.5, 1.68, 1], {});
  w.box(MAT.brass, [vx, 1.72, vz + 0.31], [0.02, 1.66, 0.02]);
  w.occluder([vx - 0.82, 0, -8], [vx + 0.82, 2.7, vz + 0.31]);
  // bancada de demonstração
  w.bbox(MAT.wood, [0, 0.925, -4.6], [6.2, 0.06, 1.32], 0.012);
  for (const sx of [-2.45, 2.45]) {
    w.bbox(MAT.woodDark, [sx, 0.45, -4.6], [1.15, 0.9, 1.18], 0.015);
    for (const dy of [0.2, 0.45, 0.7]) { w.bbox(MAT.wood, [sx, dy, -4.0], [1.0, 0.2, 0.03], 0.008); w.cyl(MAT.brass, [sx, dy, -3.975], 0.018, 0.02, [Math.PI / 2, 0, 0]); }
  }
  w.bbox(MAT.woodDark, [0, 0.52, -4.15], [3.8, 0.74, 0.05], 0.01);
  for (const px of [-1.25, 0, 1.25]) w.bbox(MAT.wood, [px, 0.52, -4.12], [1.05, 0.5, 0.02], 0.01);
  w.occluder([-3.1, 0, -5.27], [3.1, 0.96, -3.95]);
  w.shadow(0, 0, -4.6, 3.4, 0.95, 0.55);
  const top = 0.955;
  microscope(w, -2.75, top, -4.75);
  book(w, -1.95, top, -4.55, [0.3, 0.06, 0.22], 0.15); book(w, -1.93, top + 0.06, -4.56, [0.27, 0.05, 0.2], -0.1, MAT.leatherGreen); book(w, -1.96, top + 0.11, -4.55, [0.25, 0.045, 0.18], 0.3);
  w.shadow(-1.95, top, -4.55, 0.22, 0.17, 0.5);
  // livro aberto
  w.bbox(MAT.leather, [-0.95, top + 0.012, -4.5], [0.5, 0.02, 0.34], 0.006, [0, 0.12, 0]);
  w.add(G.bevelBox(0.23, 0.03, 0.31, 0.01), { pat: 9, color: [1, 1, 1], rough: 0.8, tex: assets.pagesTex }, [-0.95, top + 0.03, -4.5], [0, 0.12, 0], 1, { dyn: true });
  w.shadow(-0.95, top, -4.5, 0.3, 0.2, 0.45, 0.12);
  // tinteiro e pena
  w.lathe({ ...MAT.glass, alpha: 0.3, color: [0.1, 0.12, 0.2] }, [[0.001, 0], [0.04, 0], [0.042, 0.05], [0.02, 0.06], [0.02, 0.07]], [-0.35, top, -4.75], [0, 0, 0], 1, {}, 16);
  w.add(G.tube([[-0.35, top + 0.05, -4.75], [-0.3, top + 0.2, -4.72], [-0.24, top + 0.3, -4.7]], 0.004, 5), MAT.ivory);
  // bússola e lupa
  w.lathe(MAT.brass, [[0.001, 0], [0.06, 0], [0.06, 0.025], [0.001, 0.025]], [0.25, top, -4.45], [0, 0, 0], 1, {}, 24);
  w.add(G.torus(0.05, 0.008, { seg: 24, sides: 6 }), MAT.brass, [0.65, top + 0.008, -4.6], [0, 0, 0], 1);
  w.cyl(MAT.woodRed, [0.79, top + 0.01, -4.68], 0.012, 0.13, [0, -0.5, Math.PI / 2]);
  leyden(w, 1.45, top, -4.8);
  const globeIt = globe(w, 2.75, top, -4.7, assets.globeTex);
  // papéis soltos
  w.sign(assets.paperTex, [0.15, top + 0.002, -4.25], [-Math.PI / 2, 0, 0.2], [0.21, 0.29], { rough: 0.9 });
  // pendentes sobre a bancada
  pendant(w, -1.7, 4.35, -4.4, 7, 7, 7.5);
  pendant(w, 1.7, 4.35, -4.4, 7, 7, 7.5);
  // tapete
  w.add(w.unit.box, { ...MAT.rug, extra: [5.0 / 3.4, 0, 0, 0] }, [0, 0.008, -1.7], [0, 0, 0], [5.0, 0.016, 3.4]);
  // telescópio de latão no tripé, perto da janela da direita
  const tx = 7.9, tz = -5.6;
  for (const a of [0, 2.1, 4.2]) w.add(G.tube([[tx, 1.15, tz], [tx + Math.cos(a) * 0.45, 0.0, tz + Math.sin(a) * 0.45]], 0.018, 6), MAT.wood);
  w.cyl(MAT.brass, [tx, 1.18, tz], 0.04, 0.08);
  w.add(w.unit.cyl, MAT.brassClean, [tx + 0.08, 1.42, tz - 0.25], [-0.75, 0.35, 0], [0.055, 1.25, 0.055]);
  w.add(w.unit.cyl, MAT.brass, [tx - 0.13, 1.03, tz + 0.27], [-0.75, 0.35, 0], [0.065, 0.12, 0.065]);
  w.shadow(tx, 0, tz, 0.5, 0.5, 0.35);
  // poeira suspensa em toda a ala A
  w.part(0, 2600, { a: [14, 3.5, 0.5], p: [27, 3.5, 8.5, 0], color: [1, 0.9, 0.7], zone: 'A0' });
  return { board, spots, globe: globeIt };
}

/* estante de livros encostada numa parede voltada para +z */
export function bookcase(w, x, z, width, height, floorY = 0, shelves = 5, seed = 1) {
  const d = 0.46, cz = z + d / 2;
  w.bbox(MAT.woodDark, [x - width / 2 + 0.04, floorY + height / 2, cz], [0.08, height, d], 0.01);
  w.bbox(MAT.woodDark, [x + width / 2 - 0.04, floorY + height / 2, cz], [0.08, height, d], 0.01);
  w.box(MAT.woodDark, [x, floorY + height / 2, z + 0.02], [width, height, 0.04]);
  w.bbox(MAT.woodDark, [x, floorY + height + 0.06, cz + 0.02], [width + 0.12, 0.12, d + 0.06], 0.02);
  w.bbox(MAT.woodDark, [x, floorY + 0.07, cz], [width, 0.14, d], 0.01);
  const rowH = (height - 0.2) / shelves;
  for (let i = 0; i < shelves; i++) {
    const y0 = floorY + 0.14 + i * rowH;
    w.box(MAT.woodDark, [x, y0 + 0.015, cz], [width - 0.12, 0.03, d - 0.02]);
    w.box({ ...MAT.books, extra: [rowH * 0.86, seed * 13 + i * 7, 0, 0] }, [x, y0 + 0.03 + rowH * 0.43, cz - 0.02], [width - 0.16, rowH * 0.86, d - 0.14]);
  }
  w.occluder([x - width / 2, floorY, z], [x + width / 2, floorY + height + 0.12, z + d + 0.03]);
}

/* esfera armilar de latão */
export function armillary(w, x, y, z, r = 0.55) {
  const g = { m: m4.identity() };
  w.lathe(MAT.woodDark, [[0.0, 0], [0.36, 0], [0.36, 0.06], [0.2, 0.1], [0.08, 0.5], [0.12, 0.9], [0.0, 0.92]], [x, y, z]);
  for (const [rot, rr] of [[[0, 0, 0], r], [[Math.PI / 2, 0, 0], r], [[0, 0, 0.41], r * 0.97], [[Math.PI / 2, 0.8, 0], r * 0.94], [[Math.PI / 2, -0.8, 0], r * 0.94]]) {
    w.add(G.torus(rr, 0.012, { plane: 'xy', seg: 56, sides: 6 }), MAT.brass, [0, 0, 0], rot, 1, { parent: g });
  }
  w.add(G.torus(r * 1.02, 0.02, { plane: 'xz', seg: 56, sides: 6 }), MAT.brassClean, [0, 0, 0], [0.41, 0, 0], 1, { parent: g });
  w.add(w.unit.sphere, MAT.brassClean, [0, 0, 0], [0, 0, 0], 0.09, { parent: g });
  w.cyl(MAT.brass, [x, y + 0.92 + r, z], 0.01, r * 2.3, [0, 0, 0.41]);
  w.shadow(x, y, z, 0.45, 0.45, 0.45);
  w.onUpdate((st) => { g.m = M([x, y + 0.92 + r, z], [0, st.time * 0.12, 0]); });
  return g;
}

/* ============================ A1 · salão das letras ============================ */
export function buildA1(w, assets) {
  w.at('A1');
  bookcase(w, 13.15, -7.98, 3.7, 5.2, 0, 6, 2);
  bookcase(w, 19.85, -7.98, 3.7, 5.2, 0, 6, 5);
  // escada de biblioteca encostada
  for (const sx of [-0.25, 0.25]) w.add(G.tube([[12.0 + sx, 0, -6.6], [12.0 + sx, 4.6, -7.42]], 0.025, 6), MAT.wood);
  for (let i = 1; i < 11; i++) { const t = i / 11; w.cyl(MAT.wood, [12.0, 4.6 * t, -6.6 - 0.82 * t], 0.018, 0.5, [0, 0, Math.PI / 2]); }
  armillary(w, 21.2, 0, 2.6);
  // pedestal de mármore com uma garrafa de Leyden e placas
  w.bbox(MAT.marble, [11.8, 0.55, 2.4], [0.6, 1.1, 0.6], 0.02);
  w.bbox(MAT.marble, [11.8, 1.13, 2.4], [0.72, 0.06, 0.72], 0.02);
  w.lathe(MAT.bronze, [[0.0, 0], [0.16, 0], [0.16, 0.03], [0.07, 0.06], [0.05, 0.4], [0.1, 0.44], [0.0, 0.46]], [11.8, 1.16, 2.4]);
  w.ball(MAT.brassClean, [11.8, 1.68, 2.4], 0.07);
  w.shadow(11.8, 0, 2.4, 0.5, 0.5, 0.5);
  // tapete longo
  w.add(w.unit.box, { ...MAT.rug, color: [0.08, 0.12, 0.1], color2: [0.25, 0.06, 0.04], extra: [9 / 4, 0, 0, 0] }, [16.5, 0.008, 0.4], [0, 0, 0], [9, 0.016, 4]);
  // luzes: dois focos do teto sobre as letras e o lustre
  const spot = (x, k) => { const d = [0, -0.62, -0.78]; const l = Math.hypot(...d); return w.light([x, 6.4, 1.6], 13, warm(k), { spot: d.map((v) => v / l), cos: 0.55, prio: 3 }); };
  spot(14.2, 30); spot(18.8, 30);
  // luz de destaque frontal (atrás da câmera): o bronze das letras brilha de frente em vez de ficar em contraluz
  const kd = [0, -0.2, -0.98], kl = Math.hypot(...kd);
  w.light([16.5, 4.1, 5.6], 15, warm(17), { spot: kd.map((v) => v / kl), cos: 0.74, prio: 6 });
  for (const x of [14.2, 18.8]) { w.lathe(MAT.brass, [[0.12, 0], [0.13, 0.02], [0.08, 0.22], [0.0, 0.24]], [x, 6.42, 1.6], [0.9, 0, 0]); w.cyl(MAT.iron, [x, 6.75, 1.6], 0.01, 0.5); }
  pendant(w, 16.5, 4.9, 3.2, 7, 6, 7);
  // letras de bronze: duas linhas em telas estreitas
  const portrait = innerWidth / innerHeight < 0.9;
  const lines = portrait ? ['DIÁRIO', 'DOS BNs'] : ['DIÁRIO DOS BNs'];
  const set = new LetterSet(assets.glyphs, { lines, cap: portrait ? 0.66 : 0.66, depth: 0.2, origin: [16.5, portrait ? 3.05 : 2.42, -3.0], floorY: 0, walls: [{ n: [0, 0, 1], d: -7.4 }], shatter: 0.45, seed: 11 });
  w.addLetters(set, assets.glyphTex, { color: [0.66, 0.45, 0.22], patina: [0.20, 0.36, 0.29], raw: [0.95, 0.74, 0.46], metal: 0.86, rough: 0.34, patAmt: 0.4 }, 'A1');
  return { letters: set };
}

/* botão giratório de baquelite com saia de latão (eixo voltado para +z) */
function knob(w, pos, r = 0.045, parent) {
  const g = { m: M(pos) };
  w.add(G.roundCyl(r, 0.035, 0.01, 24), MAT.black, [0, 0, 0], [Math.PI / 2, 0, 0], 1, { parent: g });
  w.add(G.roundCyl(r * 1.25, 0.008, 0.003, 24), MAT.brass, [0, 0, -0.002], [Math.PI / 2, 0, 0], 1, { parent: g });
  w.box(MAT.ivory, [0, r * 0.6, 0.037], [0.006, r * 0.7, 0.004], [0, 0, 0], { parent: g });
  return g;
}

/* ============================ A2 · bancada das telas ============================ */
export function buildA2(w, assets, params) {
  w.at('A2');
  const top = 0.955, bz = -6.65;
  // bancada longa
  w.bbox(MAT.wood, [30.2, 0.925, bz], [12.2, 0.06, 1.42], 0.012);
  for (const sx of [24.85, 35.55]) w.bbox(MAT.woodDark, [sx, 0.45, bz], [1.2, 0.9, 1.3], 0.015);
  w.bbox(MAT.woodDark, [30.2, 0.5, bz + 0.6], [9.5, 0.7, 0.05], 0.01);
  for (let x = 26.4; x <= 34.1; x += 1.55) w.bbox(MAT.wood, [x, 0.5, bz + 0.63], [1.3, 0.5, 0.02], 0.01);
  w.occluder([24.1, 0, bz - 0.72], [36.3, 0.96, bz + 0.72]);
  w.shadow(30.2, 0, bz, 6.4, 0.95, 0.5);

  // ---- monitor do lançamento oblíquo ----
  const cx = 27.45, cyB = top, cz = -6.78;
  w.bbox(MAT.woodRed, [cx, cyB + 0.53, cz], [1.34, 1.06, 0.86], 0.03);
  w.bbox(MAT.black, [cx, cyB + 0.62, cz + 0.43], [1.22, 0.9, 0.02], 0.01);
  for (const [dx, dy, sw, sh] of [[0, 0.36, 1.03, 0.03], [0, -0.36, 1.03, 0.03], [-0.515, 0, 0.03, 0.75], [0.515, 0, 0.03, 0.75]]) w.bbox(MAT.brass, [cx + dx, cyB + 0.67 + dy, cz + 0.445], [sw, sh, 0.02], 0.006);
  assets.launch = new (assets.LaunchSim)();
  assets.launchTex = w.texture(assets.launch.draw(0, params), { mips: false });
  const crt = w.addScreen({ mesh: G.bulge(0.98, 0.69, 0.03, 20), mode: 0, tex: assets.launchTex, local: M([cx, cyB + 0.67, cz + 0.435]), tint: [1, 1, 1], i: 1.25, p: [0.025, 300, 0.05, 0] });
  // cantos da tela (sup. esq., sup. dir., inf. dir., inf. esq.) para a versão nítida sobreposta em HTML
  const qz = cz + 0.435 + 0.028;
  assets.crtQuad = [[cx - 0.475, cyB + 0.67 + 0.335, qz], [cx + 0.475, cyB + 0.67 + 0.335, qz], [cx + 0.475, cyB + 0.67 - 0.335, qz], [cx - 0.475, cyB + 0.67 - 0.335, qz]];
  assets.crtCenter = [cx, cyB + 0.67, qz];
  const kA = knob(w, [cx - 0.3, cyB + 0.24, cz + 0.45]), kS = knob(w, [cx + 0.02, cyB + 0.24, cz + 0.45]);
  w.sign(assets.plaques.launch, [cx, cyB + 0.24 - 0.0, cz + 0.442], [0, 0, 0], [0.001, 0.001]);
  w.sign(assets.plaques.angle, [cx - 0.3, cyB + 0.13, cz + 0.445], [0, 0, 0], [0.22, 0.055]);
  w.sign(assets.plaques.speed, [cx + 0.02, cyB + 0.13, cz + 0.445], [0, 0, 0], [0.22, 0.055]);
  const btn = { m: M([cx + 0.36, cyB + 0.24, cz + 0.45]) };
  w.add(G.roundCyl(0.05, 0.02, 0.006, 20), MAT.brass, [0, 0, 0], [Math.PI / 2, 0, 0], 1, { parent: btn });
  const btnCap = w.add(G.roundCyl(0.036, 0.03, 0.012, 20), { color: [0.5, 0.04, 0.03], rough: 0.3, emit: [0.25, 0.01, 0.0] }, [0, 0, 0.012], [Math.PI / 2, 0, 0], 1, { parent: btn });
  w.sign(assets.plaques.launchBtn, [cx + 0.36, cyB + 0.13, cz + 0.445], [0, 0, 0], [0.18, 0.05]);
  const pilot = w.ball({ color: [0.3, 1, 0.4], emit: [0.4, 2.2, 0.6] }, [cx + 0.55, cyB + 1.0, cz + 0.44], 0.014, { dyn: true });
  w.halo([cx + 0.55, cyB + 1.0, cz + 0.45], 0.06, [0.4, 1, 0.5], 0.8);
  const crtLight = w.light([cx, cyB + 0.7, cz + 0.9], 4, [0.55, 0.62, 0.58], { flicker: 0.01 });
  // ---- painel Nixie da comunidade ----
  // válvulas maiores diante de um fundo preto (contraste e nada de outros objetos atrás dos números),
  // título no alto do próprio painel e nomes em placas escuras com letras claras, logo abaixo de cada grupo
  const nx = 31.35, ny = top, nz = -6.7;
  w.bbox(MAT.woodRed, [nx, ny + 0.24, nz], [3.3, 0.48, 0.7], 0.025);
  w.bbox(MAT.black, [nx, ny + 0.25, nz + 0.352], [3.14, 0.36, 0.01], 0.006);
  w.bbox(MAT.brass, [nx, ny + 0.49, nz], [3.34, 0.025, 0.74], 0.008);
  w.bbox(MAT.woodRed, [nx, ny + 0.86, nz - 0.27], [3.34, 0.76, 0.06], 0.015);
  w.box({ color: [0.012, 0.01, 0.009], rough: 0.9 }, [nx, ny + 0.81, nz - 0.236], [3.2, 0.6, 0.004]);
  w.bbox(MAT.brass, [nx, ny + 1.245, nz - 0.27], [3.38, 0.025, 0.09], 0.006);
  w.sign(assets.plaques.community, [nx, ny + 1.08, nz - 0.232], [0, 0, 0], [1.9, 0.22]);
  const groups = [['students', -1.1], ['teachers', 0], ['schools', 1.1]];
  const tubes = [];
  const tubeProfile = [[0.0, 0], [0.084, 0], [0.084, 0.3], [0.064, 0.34], [0.024, 0.358], [0.0, 0.36]];
  groups.forEach(([key, gx], gi) => {
    for (let k = 0; k < 5; k++) {
      const x = nx + gx + (k - 2) * 0.186, y = ny + 0.505;
      w.cyl(MAT.black, [x, y + 0.02, nz], 0.082, 0.04);
      w.lathe({ ...MAT.glass, alpha: 0.06, color: [1.0, 0.8, 0.55], emit: [0.05, 0.02, 0.005] }, tubeProfile, [x, y + 0.03, nz], [0, 0, 0], 1, {}, 20);
      const sc = w.addScreen({ mesh: w.unit.plane, mode: 1, tex: assets.nixieTex, local: M([x, y + 0.2, nz + 0.005], [0, 0, 0], [0.15, 0.228, 1]), p: [10, 1, 0.07, 0], blend: 'add', i: 1.25 });
      const halo = w.halo([x, y + 0.2, nz + 0.02], 0.19, [1.0, 0.45, 0.12], 0);
      tubes.push({ sc, key, k, gi, halo });
    }
    w.sign(assets.plaques[key], [nx + gx, ny + 0.25, nz + 0.36], [0, 0, 0], [0.86, 0.2]);
    const l = w.light([nx + gx, ny + 0.72, nz + 0.28], 3.2, [1.0, 0.4, 0.1], { flicker: 0.03 });
    tubes.push({ light: l, gi });
  });
  const status = w.ball({ color: [0.8, 0.5, 0.1], emit: [1.4, 0.8, 0.1] }, [nx + 1.56, ny + 0.4, nz + 0.36], 0.016, { dyn: true });
  w.halo([nx + 1.56, ny + 0.4, nz + 0.37], 0.06, [1, 0.6, 0.2], 0.7);
  // ---- osciloscópio ----
  const ox = 34.45;
  w.bbox(MAT.iron, [ox, top + 0.3, -6.85], [0.62, 0.6, 0.6], 0.02);
  assets.scope = new (assets.Scope)(); assets.scopeTex = w.texture(assets.scope.draw(0), { mips: false });
  w.addScreen({ mesh: G.bulge(0.36, 0.36, 0.03, 12), mode: 0, tex: assets.scopeTex, local: M([ox - 0.05, top + 0.36, -6.54]), tint: [0.4, 1.0, 0.55], i: 1.2, p: [0.06, 120, 0, 0] });
  for (let i = 0; i < 3; i++) knob(w, [ox + 0.2, top + 0.48 - i * 0.12, -6.54], 0.022);
  // ---- máquina de Wimshurst ----
  const wx = 35.55, wz = -6.75;
  w.bbox(MAT.woodRed, [wx, top + 0.03, wz], [0.7, 0.06, 0.45], 0.01);
  for (const sz of [-0.12, 0.12]) w.add(G.tube([[wx - 0.25, top + 0.06, wz + sz], [wx - 0.25, top + 0.5, wz + sz]], 0.02, 8), MAT.glass);
  const discs = [];
  for (const dz of [-0.03, 0.03]) { const d = { m: m4.identity() }; w.add(G.lathe([[0.0, -0.004], [0.27, -0.004], [0.27, 0.004], [0.0, 0.004]], 40), { color: [0.06, 0.04, 0.03], rough: 0.2 }, [0, 0, 0], [Math.PI / 2, 0, 0], 1, { parent: d }); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; w.box(MAT.brassClean, [Math.cos(a) * 0.22, Math.sin(a) * 0.22, dz > 0 ? 0.006 : -0.006], [0.05, 0.016, 0.002], [0, 0, a], { parent: d }); } discs.push(d); }
  w.cyl(MAT.brass, [wx - 0.25, top + 0.32, wz], 0.012, 0.16, [Math.PI / 2, 0, 0]);
  for (const sx of [-0.12, 0.12]) { w.add(G.tube([[wx + sx, top + 0.06, wz + 0.16], [wx + sx, top + 0.62, wz + 0.16], [wx + sx * 0.3, top + 0.7, wz + 0.16]], 0.008, 6), MAT.brass); w.ball(MAT.brassClean, [wx + sx * 0.3, top + 0.7, wz + 0.16], 0.022); }
  for (const sx of [-0.22, 0.22]) leyden(w, wx + sx, top + 0.06, wz - 0.12);
  const spark = w.part(3, 220, { a: [wx - 0.036 + 0.02, top + 0.7, wz + 0.16], b: [wx + 0.036 - 0.02, top + 0.7, wz + 0.16], p: [0.6, 1.4, 0.55, 0], color: [0.75, 0.85, 1.0], scalable: false });
  const sparkLight = w.light([wx, top + 0.72, wz + 0.2], 2.5, [0.6, 0.75, 1.0]);
  w.shadow(wx, top, wz, 0.4, 0.3, 0.45);
  // ---- luminárias de mesa e pendentes ----
  for (const lx of [25.1, 29.35]) {
    w.lathe(MAT.brass, [[0.0, 0], [0.08, 0], [0.08, 0.02], [0.02, 0.04], [0.015, 0.36], [0.0, 0.37]], [lx, top, -6.95]);
    w.add(G.lathe([[0.17, 0.0], [0.16, 0.06], [0.11, 0.09], [0.0, 0.1]], 24), { ...MAT.glassGreen, alpha: 0.55, emit: [0.02, 0.07, 0.03] }, [lx, top + 0.36, -6.88], [0, 0, 0], [1, 1, 0.55]);
    const l = w.light([lx, top + 0.3, -6.8], 3.6, warm(4.5));
    w.halo([lx, top + 0.33, -6.8], 0.12, [1, 0.75, 0.45], 0.8, { light: l });
    w.shadow(lx, top, -6.95, 0.12, 0.12, 0.5);
  }
  pendant(w, 27.2, 4.5, -5.6, 7, 6, 7); pendant(w, 31.7, 4.5, -5.6, 7, 6, 7);
  w.part(0, 1500, { a: [31, 3.5, 0.5], p: [9.5, 3.5, 8.5, 0], color: [1, 0.9, 0.7] });

  // ---- interação: botões giratórios, botão de lançar e tela ----
  const kc = (g) => () => [g.m[12], g.m[13], g.m[14]];
  w.pick('knob-angle', { center: kc(kA), radius: 0.07, label: 'Ângulo de lançamento (arraste)', alwaysLabel: true, drag: (dx, dy) => { params.angle = Math.round(Math.max(10, Math.min(80, params.angle + (dx - dy) * 0.25))); params.launchT0 = params.now; params.onChange?.(); } });
  w.pick('knob-speed', { center: kc(kS), radius: 0.07, label: 'Velocidade inicial (arraste)', alwaysLabel: true, drag: (dx, dy) => { params.speed = Math.round(Math.max(6, Math.min(20, params.speed + (dx - dy) * 0.06)) * 2) / 2; params.launchT0 = params.now; params.onChange?.(); } });
  let press = -10;
  w.pick('launch-btn', { center: kc(btn), radius: 0.07, label: 'Lançar de novo', alwaysLabel: true, click: () => { params.launchT0 = params.now; press = params.now; } });
  w.pick('crt', { center: [cx, cyB + 0.67, cz + 0.45], radius: 0.4, label: 'Monitor: lançamento oblíquo', click: () => { params.launchT0 = params.now; press = params.now; } });
  let counting = { start: -1, shown: null }, lastDraw = -1;
  w.pick('nixie', { center: [nx, ny + 0.6, nz], radius: 1.4, label: 'Totais reais da comunidade (clique para recontar)', click: () => { counting.start = params.now; } });
  const val = { students: 0, teachers: 0, schools: 0 };

  w.onUpdate((st) => {
    params.now = st.time;
    const visible = st.vis?.has('A2');
    kA.m = M([cx - 0.3, cyB + 0.24, cz + 0.45], [0, 0, -(params.angle - 45) / 35 * 2.2]);
    kS.m = M([cx + 0.02, cyB + 0.24, cz + 0.45], [0, 0, -(params.speed - 13) / 7 * 2.2]);
    const pr = Math.max(0, 1 - (st.time - press) / 0.25);
    btn.m = M([cx + 0.36, cyB + 0.24, cz + 0.45 - pr * 0.012]);
    btnCap.mat.emit = [0.25 + pr * 1.5, 0.01 + pr * 0.15, 0];
    if (visible && st.time - lastDraw > 1 / 30) {
      lastDraw = st.time;
      if (!assets.crtCovered) G.refreshTexture(w.gl, assets.launchTex, assets.launch.draw(st.time, params));
      G.refreshTexture(w.gl, assets.scopeTex, assets.scope.draw(st.time));
    }
    crt.i = 1.3 + Math.sin(st.time * 60) * 0.02;
    // contagem dos totais
    const D = st.data;
    const atPanel = st.ch === 2 && (st.u?.[2] ?? 1) >= 0.56;
    if (D.countsState === 'ready' && counting.start < 0 && atPanel && visible) counting.start = st.time;
    else if (counting.start >= 0 && !atPanel && st.time - counting.start > 2) counting.start = -1; // fora do painel: conta de novo na próxima visita
    for (const t of tubes) {
      if (t.light) { t.light.k = D.countsState === 'ready' ? 1 : D.countsState === 'loading' ? 0.4 : 0.05; continue; }
      let digit = 10, bright = 1;
      if (D.countsState === 'ready') {
        const k = counting.start < 0 ? 0 : Math.min(1, (st.time - counting.start) / 1.8);
        const e = 1 - Math.pow(1 - k, 3);
        const v = Math.round(D.counts[t.key] * e);
        const s = String(Math.min(99999, v)).padStart(5, ' ');
        const ch = s[t.k];
        digit = ch === ' ' ? 10 : Number(ch);
      } else if (D.countsState === 'loading') { digit = Math.floor(st.time * 9 + t.k * 3 + t.gi) % 10; bright = 0.25; }
      else { digit = 10; bright = 0; }
      // válvula apagada: catodos quase invisíveis (sem os "8" sobrepostos atrás do número)
      t.sc.p = [digit, bright * (st.flicker ? 0.96 + Math.random() * 0.04 : 1), digit < 10 ? 0.14 : 0.06, 0];
      t.halo.i = digit < 10 ? bright * 0.45 : 0;
    }
    status.mat.emit = D.countsState === 'ready' ? [0.2, 1.6, 0.4] : D.countsState === 'loading' ? [1.4, 0.8, 0.1] : [1.6, 0.1, 0.05];
    // Wimshurst: discos girando e faíscas
    const sp = st.motion > 0 ? st.time * 2.2 : 0;
    discs[0].m = M([wx - 0.25, top + 0.32, wz - 0.03], [0, Math.PI / 2, 0]).map((v, i) => v) && M([wx - 0.25, top + 0.32, wz - 0.03], [0, 0, sp]);
    discs[1].m = M([wx - 0.25, top + 0.32, wz + 0.03], [0, 0, -sp]);
    const sparkOn = !st.calm && st.motion > 0 && (Math.sin(st.time * 1.7) > 0.55);
    spark.amt = sparkOn ? 1 : 0; sparkLight.k = sparkOn ? 0.6 + Math.random() * 0.8 : 0;
    spark.p = [0.6, 1.4, 0.55, Math.floor(st.time * 3)];
  });
  return { crt, tubes };
}

/* lustre de latão com lâmpadas */
function chandelier(w, x, y, z, ceil, k = 5) {
  w.cyl(MAT.iron, [x, (ceil + y + 0.4) / 2, z], 0.012, ceil - y - 0.4);
  w.add(G.torus(0.7, 0.025, { plane: 'xz', seg: 48, sides: 8 }), MAT.brass, [x, y, z]);
  w.add(G.torus(0.35, 0.02, { plane: 'xz', seg: 32, sides: 6 }), MAT.brass, [x, y + 0.25, z]);
  w.lathe(MAT.brass, [[0.0, -0.3], [0.08, -0.25], [0.05, 0.0], [0.09, 0.3], [0.03, 0.45], [0.0, 0.5]], [x, y, z]);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, px = x + Math.cos(a) * 0.7, pz = z + Math.sin(a) * 0.7;
    w.cyl(MAT.ivory, [px, y + 0.08, pz], 0.022, 0.14);
    w.ball(MAT.bulb, [px, y + 0.2, pz], 0.03);
    w.halo([px, y + 0.21, pz], 0.22, [1.0, 0.7, 0.38], 0.7);
  }
  return w.light([x, y + 0.1, z], 19, warm(k), { flicker: 0.02, prio: 7 });
}

/* ============================ AU · auditório e AO VIVO ============================ */
export function buildAU(w, assets) {
  w.at('AU');
  const X0 = 18.5, X1 = 41.5, ZF = -8.3, ZB = -48, TOP = 12.5, STAGE = -4.2;
  const wood = MAT.wood, dark = MAT.woodDark;
  // patamar de entrada, degraus e palco
  w.box(MAT.floor, [30, -0.05 - 2.2, (ZF - 11.5) / 2], [X1 - X0, 4.5, 11.5 + ZF]);
  w.box(MAT.floor, [30, -0.05, -9.9], [X1 - X0, 0.1, 3.2]);
  for (let i = 0; i < 11; i++) {
    const zf = -11.5 - i * 2.0, yt = -0.38 * (i + 1);
    w.box({ ...MAT.floor, extra: [0.16, 2.0, 0, 0] }, [30, (yt - 4.6) / 2, zf - 1.0], [X1 - X0, yt + 4.6, 2.0]);
    w.box(MAT.woodDark, [30, yt - 0.19, zf - 0.01], [X1 - X0, 0.38, 0.04]);
    if (i < 10) {
      for (const [bx0, bx1] of [[19.4, 28.7], [31.3, 40.6]]) {
        const cxB = (bx0 + bx1) / 2, len = bx1 - bx0, bzc = zf - 1.15;
        w.box(MAT.velvet, [cxB, yt + 0.44, bzc], [len, 0.1, 0.5]);
        w.bbox(wood, [cxB, yt + 0.37, bzc], [len, 0.05, 0.52], 0.01);
        w.bbox(wood, [cxB, yt + 0.78, bzc + 0.3], [len, 0.55, 0.06], 0.012, [-0.12, 0, 0]);
        for (let lx = bx0 + 0.3; lx < bx1; lx += 3.0) w.box(dark, [lx, yt + 0.2, bzc], [0.06, 0.4, 0.45]);
      }
    }
  }
  w.box(MAT.floor, [30, STAGE - 0.05, (ZB - 33.5) / 2], [X1 - X0, 0.1, 33.5 + ZB]);
  w.box({ ...MAT.floor, extra: [0.14, 1.6, 0, 0] }, [30, -3.9, -44.3], [20, 0.6, 6.6]);
  w.bbox(MAT.brass, [30, -3.62, -41.0], [20, 0.04, 0.06], 0.01);
  w.box(MAT.velvet, [30, -3.92, -40.99], [20, 0.56, 0.04]);
  // paredes, teto e treliças
  w.box(MAT.wall, [X0 - 0.15, (TOP + STAGE) / 2, (ZF + ZB) / 2], [0.3, TOP - STAGE, ZF - ZB]);
  wallWithHolesZ(w, MAT.wall, { x: X1 + 0.15, z0: ZB, z1: ZF, y0: STAGE, y1: TOP, holes: [[-40.5, STAGE, -36.5, -0.6]] });
  w.box(MAT.wall, [30, (TOP + STAGE) / 2, ZB - 0.15], [X1 - X0 + 0.6, TOP - STAGE, 0.3]);
  w.box(MAT.wall, [30, 9.5, ZF - 0.15], [X1 - X0, 6.0, 0.3]);
  w.box(MAT.ceiling, [30, TOP + 0.05, (ZF + ZB) / 2], [X1 - X0, 0.1, ZF - ZB]);
  for (let z = -11; z > ZB; z -= 4) { w.box(dark, [30, TOP - 0.35, z], [X1 - X0, 0.5, 0.35]); w.add(G.tube([[X0, TOP - 2.2, z], [30, TOP - 0.6, z], [X1, TOP - 2.2, z]], 0.12, 6), dark); }
  for (let z = -12; z > ZB + 2; z -= 6) for (const sx of [X0 + 0.25, X1 - 0.25]) {
    w.bbox(dark, [sx, (TOP + STAGE) / 2, z], [0.5, TOP - STAGE, 0.6], 0.03);
    const by = 2.4 - (Math.max(0, Math.min(1, (-11.5 - z) / 22))) * 4.2 + 1.4;
    w.cyl(MAT.brass, [sx + (sx < 30 ? 0.3 : -0.3), by, z], 0.05, 0.25);
    const l = w.light([sx + (sx < 30 ? 0.45 : -0.45), by + 0.2, z], 6.5, warm(4.5), { flicker: 0.05 });
    w.halo([sx + (sx < 30 ? 0.42 : -0.42), by + 0.2, z], 0.25, [1, 0.62, 0.3], 0.8, { light: l });
  }
  // guarda-corpo de latão no patamar
  for (const [a, b] of [[X0 + 0.4, 28.7], [31.3, X1 - 0.4]]) {
    w.add(G.tube([[a, 1.0, -11.35], [b, 1.0, -11.35]], 0.03, 8), MAT.brass);
    for (let x = a; x <= b + 0.01; x += (b - a) / 6) w.cyl(MAT.brass, [x, 0.5, -11.35], 0.018, 1.0);
  }
  // tela gigante: moldura de madeira, friso de latão, rebites
  const sx = 30, sy = 2.0, sz = ZB + 0.2, SW = 14, SH = 7.875;
  w.bbox(dark, [sx, sy, sz - 0.1], [SW + 1.3, SH + 1.3, 0.28], 0.05);
  w.bbox(MAT.wood, [sx, sy + SH / 2 + 0.55, sz + 0.02], [SW + 1.6, 0.3, 0.36], 0.04);
  w.bbox(MAT.wood, [sx, sy - SH / 2 - 0.55, sz + 0.02], [SW + 1.5, 0.22, 0.32], 0.04);
  for (const [dx, dy, ww, hh] of [[0, SH / 2 + 0.12, SW + 0.36, 0.12], [0, -SH / 2 - 0.12, SW + 0.36, 0.12], [-SW / 2 - 0.12, 0, 0.12, SH + 0.36], [SW / 2 + 0.12, 0, 0.12, SH + 0.36]]) w.bbox(MAT.brass, [sx + dx, sy + dy, sz + 0.06], [ww, hh, 0.06], 0.02);
  for (let i = 0; i <= 28; i++) for (const yy of [SH / 2 + 0.12, -SH / 2 - 0.12]) w.ball(MAT.brassClean, [sx - SW / 2 + i * SW / 28, sy + yy, sz + 0.1], 0.025);
  for (const [dx, dy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) w.add(G.torus(0.22, 0.04, { plane: 'xy', seg: 24, sides: 6 }), MAT.brassClean, [sx + dx * (SW / 2 + 0.12), sy + dy * (SH / 2 + 0.12), sz + 0.1]);
  const liveC = document.createElement('canvas'); liveC.width = 1600; liveC.height = 900;
  const regions = assets.drawLive(liveC, null);
  const liveTex = w.texture(liveC, { mips: true });
  const screen = w.addScreen({ mesh: w.unit.plane, mode: 2, tex: liveTex, local: M([sx, sy, sz + 0.07], [0, 0, 0], [SW, SH, 1]), tint: [1, 0.97, 0.9], i: 1.15 });
  w.light([sx, sy, sz + 4], 16, [0.55, 0.48, 0.4], { prio: 2 });
  // lâmpada vermelha de "no ar"
  const lampP = [sx + SW / 2 - 0.4, sy + SH / 2 + 0.95, sz + 0.25];
  w.cyl(MAT.brass, [lampP[0], lampP[1] - 0.12, lampP[2] - 0.12], 0.12, 0.08, [Math.PI / 2, 0, 0]);
  const lamp = w.add(G.lathe([[0.0, 0], [0.13, 0], [0.13, 0.08], [0.1, 0.17], [0.0, 0.21]], 24), { color: [0.5, 0.04, 0.03], rough: 0.15, emit: [0.4, 0.02, 0] }, lampP, [Math.PI / 2, 0, 0], 1, { dyn: true });
  const lampLight = w.light([lampP[0], lampP[1], lampP[2] + 0.4], 6, [1, 0.1, 0.04]);
  const lampHalo = w.halo([lampP[0], lampP[1], lampP[2] + 0.2], 0.6, [1, 0.15, 0.05], 0.5);
  // tribuna com microfone antigo
  w.bbox(MAT.woodRed, [36.2, -3.6 + 0.6, -43.6], [0.9, 1.2, 0.6], 0.03, [0, -0.3, 0]);
  w.bbox(MAT.wood, [36.2, -3.6 + 1.22, -43.55], [1.0, 0.06, 0.7], 0.02, [0.25, -0.3, 0]);
  w.add(G.tube([[36.0, -2.3, -43.3], [36.0, -1.95, -43.2], [35.9, -1.8, -43.05]], 0.01, 6), MAT.brass);
  w.lathe(MAT.brassClean, [[0.0, -0.06], [0.045, -0.04], [0.05, 0.02], [0.035, 0.06], [0.0, 0.07]], [35.9, -1.76, -43.02]);
  // luzes de palco, projetor e lustres
  for (let x = 21; x <= 39; x += 1.5) { w.ball(MAT.bulb, [x, -3.55, -41.05], 0.03); w.halo([x, -3.52, -41.05], 0.16, [1, 0.68, 0.35], 0.6); }
  w.light([25, -3.2, -40.6], 7, warm(3), { spot: [0.0, 0.55, -0.83], cos: 0.3 });
  w.light([35, -3.2, -40.6], 7, warm(3), { spot: [0.0, 0.55, -0.83], cos: 0.3 });
  const stageSpots = [-1, 1].map((sd) => { const d = [-sd * 0.25, -0.35, -0.9]; const l = Math.hypot(...d); return w.light([sx + sd * 6, 10.5, -36], 22, warm(26), { spot: d.map((v) => v / l), cos: 0.82, prio: 1 }); });
  chandelier(w, 24.5, 8.6, -22, TOP, 85); chandelier(w, 35.5, 8.6, -22, TOP, 85);
  w.light([30, 10.5, -14], 22, warm(60), { prio: 8 }); w.light([30, 10.5, -30], 22, warm(60), { prio: 8 });
  // cabine de projeção sobre a entrada e o feixe de luz
  w.bbox(dark, [30, 7.0, -8.7], [3.2, 1.6, 0.8], 0.03);
  w.cyl(MAT.brassClean, [30, 7.0, -9.15], 0.16, 0.25, [Math.PI / 2, 0, 0]);
  w.halo([30, 7.0, -9.3], 0.5, [1, 0.92, 0.75], 1.2);
  w.part(9, 2600, { a: [30, 7.0, -9.3], b: [30, 2.0, -47.6], p: [7.5, 1, 1, 0], color: [1.0, 0.92, 0.75], amt: 0.35 });
  // letras douradas "AO VIVO" sobre a tela
  const set = new LetterSet(assets.glyphs, { lines: ['AO VIVO'], cap: 1.05, depth: 0.26, origin: [sx, sy + SH / 2 + 1.55, ZB + 0.5], floorY: -3.6, walls: [{ n: [0, 0, 1], d: ZB + 0.25 }], shatter: 0.5, seed: 29 });
  w.addLetters(set, assets.glyphTex, { color: [0.95, 0.7, 0.32], patina: [0.82, 0.78, 0.7], raw: [0.92, 0.9, 0.84], metal: 1, rough: 0.22, patAmt: 0.12 }, 'AU');
  // atualização: estado da transmissão, lâmpada e vídeo sobreposto
  let liveKey = '', lastMin = -1;
  w.onUpdate((st) => {
    const L = st.data.live; const on = Boolean(L?.enabled);
    const key = L ? `${on}|${L.title}|${L.description}` : 'none';
    const min = new Date().getMinutes();
    if (key !== liveKey || min !== lastMin) { liveKey = key; lastMin = min; assets.drawLive(liveC, L); G.refreshTexture(w.gl, liveTex, liveC, true); }
    const pulse = on ? 0.55 + 0.45 * Math.abs(Math.sin(st.real * 2.2)) : 0.08;
    lamp.mat.emit = [3.5 * pulse, 0.25 * pulse, 0.05 * pulse]; lampLight.k = pulse; lampHalo.i = pulse * 1.2;
    screen.i = 1.1 + (st.flicker ? Math.sin(st.time * 47) * 0.015 : 0);
  });
  const toWorld = (u, v) => [sx - SW / 2 + u * SW, sy + SH / 2 - v * SH, sz + 0.08];
  w.pick('live-button', { center: toWorld((regions.button[0] + regions.button[2]) / 2, (regions.button[1] + regions.button[3]) / 2), radius: 1.1, label: 'Entrar no ao vivo', alwaysLabel: true, click: () => { location.assign(assets.links.live); } });
  return {
    letters: set, screen,
    overlay(cam, place) {
      const el = assets.liveFrame; if (!el) return;
      const L = assets.liveState?.();
      if (!L?.enabled || el.hidden) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; return; }
      const [u0, v0, u1, v1] = regions.player;
      place(el, [toWorld(u0, v0), toWorld(u1, v0), toWorld(u1, v1), toWorld(u0, v1)].map((p) => [p[0], p[1], p[2] + 0.01]));
    }
  };
}

/* parede perpendicular a x (normal ±x) com aberturas [z0, y0, z1, y1] */
export function wallWithHolesZ(w, mat, { x, z0, z1, y0, y1, thick = 0.3, holes = [] }) {
  const hs = holes.slice().sort((a, b) => a[0] - b[0]);
  let z = z0;
  for (const [hz0, hy0, hz1, hy1] of hs) {
    if (hz0 > z) w.box(mat, [x, (y0 + y1) / 2, (z + hz0) / 2], [thick, y1 - y0, hz0 - z]);
    if (hy0 > y0) w.box(mat, [x, (y0 + hy0) / 2, (hz0 + hz1) / 2], [thick, hy0 - y0, hz1 - hz0]);
    if (hy1 < y1) w.box(mat, [x, (hy1 + y1) / 2, (hz0 + hz1) / 2], [thick, y1 - hy1, hz1 - hz0]);
    z = hz1;
  }
  if (z < z1) w.box(mat, [x, (y0 + y1) / 2, (z + z1) / 2], [thick, y1 - y0, z1 - z]);
}
