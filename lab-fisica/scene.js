/* Diário dos BNs — Laboratório 3D de Física: a sala.
   Um salão acadêmico claro, com janelas no fundo e quatro áreas de experimentação lado a lado:
   Mecânica, Óptica, Eletricidade e magnetismo, Ondas e termodinâmica. Cada área tem uma bancada,
   um quadro de giz com o assunto, instrumentos animados e as estações (pedestais) dos laboratórios
   virtuais correspondentes. Reaproveita o motor, os materiais e vários instrumentos do laboratório
   antigo (lab-antigo/). Piso em y = -4.2 e parede das janelas em z = -52, como na ala B. */
import * as G from '../lab-antigo/geometry.js';
import { MAT, M, TAU, clamp } from '../lab-antigo/world.js';
import { m4, v3 } from '../cosmos/engine.js';
import { wallWithHoles, archWindow, pendant, SUN_DIR } from '../lab-antigo/scene-a.js';
import { bunsen, circuit, galvanometer, coilMagnet, beaker } from '../lab-antigo/scene-b.js';
import * as T from '../lab-antigo/textures.js';

export const FY = -4.2, CEIL = 2.8, ZB = -52, ZF = -30, X0 = 0, X1 = 34;
export const TOP = FY + 0.95;            // tampo das bancadas
export const BENCH_Z = -49.3, ST_Z = -45.4; // bancadas junto à parede; estações no corredor, à frente delas
export const WINDOWS = [[11.2, -2.6, 12.8, 2.0], [18.2, -2.6, 19.8, 2.0], [25.7, -2.6, 27.3, 2.0]]; // a parede da entrada (x 0–4) leva a placa do laboratório

/* áreas do laboratório (a planta do mapa usa os mesmos limites) */
export const AREAS = [
  { id: 'mec', name: 'Mecânica', x0: 4, x1: 12, cx: 8 },
  { id: 'opt', name: 'Óptica', x0: 12, x1: 19, cx: 15.5 },
  { id: 'em', name: 'Eletricidade e magnetismo', x0: 19, x1: 26.5, cx: 22.75 },
  { id: 'ond', name: 'Ondas e termodinâmica', x0: 26.5, x1: 34, cx: 30.25, note: 'Máquina de ondas, diapasões e máquina térmica' }
];
const AREA_OF = { mru: 'mec', muv: 'mec', projectile: 'mec', 'lab-vectors': 'mec', 'optics-mirrors': 'opt', 'lens-diverging': 'opt', 'optica-visao': 'opt', 'lab-magnetic-field': 'em' };
/* área de cada laboratório virtual: pelo id e, para laboratórios novos, pela área do catálogo */
export function areaOf(lab) {
  if (AREA_OF[lab.id]) return AREA_OF[lab.id];
  const c = `${lab.category || ''} ${lab.title || ''}`;
  if (/óptic|optic|lente|espelh/i.test(c)) return 'opt';
  if (/eletr|magn|circuit/i.test(c)) return 'em';
  if (/onda|som|termo|calor|temperatura/i.test(c)) return 'ond';
  return 'mec';
}
/* posições das estações: em fila no corredor, à frente da bancada da área (2 m entre elas) */
export function placeStations(labs) {
  const groups = new Map(AREAS.map((a) => [a.id, []]));
  labs.forEach((l) => groups.get(areaOf(l)).push(l));
  const pos = new Map();
  for (const a of AREAS) {
    const list = groups.get(a.id), n = list.length, gap = n > 3 ? 1.85 : 2.05;
    list.forEach((l, i) => pos.set(l.id, { x: a.cx + (i - (n - 1) / 2) * gap, z: ST_Z, area: a.id }));
  }
  return { pos, groups };
}

const warm = (k) => [1.0, 0.74, 0.46].map((c) => c * k);
const PLASTER = { pat: 5, color: [0.6, 0.55, 0.46], rough: 0.95 };
const CEILING = { pat: 5, color: [0.5, 0.47, 0.41], rough: 0.95 };
const WAINSCOT = { pat: 4, color: [0.27, 0.175, 0.095], color2: [0.075, 0.095, 0.08], rough: 0.5, extra: [FY, 0, 0, 0] }; // almofadas de madeira até 1,1 m
const FLOOR = { ...MAT.floor, color: [0.25, 0.155, 0.085], color2: [0.105, 0.06, 0.032] };
const SLATE = { pat: 9, color: [1, 1, 1], rough: 0.85 };
const STEEL = { color: [0.62, 0.63, 0.66], metal: 1, rough: 0.25 };
const ALU = { color: [0.82, 0.83, 0.85], metal: 1, rough: 0.16 };

/* modelo de um cilindro unitário esticado de a até b (para fios e hastes que se movem) */
function alongY(a, b, r) {
  const d = v3.sub(b, a), L = v3.len(d) || 1e-4, dir = v3.scale(d, 1 / L);
  let p = v3.cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]); p = v3.norm(p);
  const q = v3.cross(dir, p), c = v3.scale(v3.add(a, b), 0.5);
  return new Float32Array([p[0] * r, p[1] * r, p[2] * r, 0, d[0], d[1], d[2], 0, q[0] * r, q[1] * r, q[2] * r, 0, c[0], c[1], c[2], 1]);
}

/* ---------------- quadros de giz com o assunto de cada área (desenhados em canvas) ---------------- */
function chalkBoard(kind) {
  const W = 2048, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#1d2b24'); gr.addColorStop(1, '#16221c');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(230,236,228,${r() * 0.035})`; g.fillRect(r() * W, r() * H, 2 + r() * 70, 2 + r() * 5); } // apagador
  const ink = 'rgba(242,240,230,0.92)', soft = 'rgba(242,240,230,0.3)';
  g.lineCap = 'round'; g.lineJoin = 'round';
  const stroke = (fn, w = 5, col = ink) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); fn(); g.stroke(); g.strokeStyle = soft; g.lineWidth = w * 0.6; g.save(); g.translate(1.5, 1); g.beginPath(); fn(); g.stroke(); g.restore(); };
  const text = (t, x, y, px = 64, style = 'italic 600', col = ink) => { g.font = `${style} ${px}px ${T.SERIF}`; g.fillStyle = col; g.fillText(t, x, y); };
  const arrow = (x1, y1, x2, y2, col = ink, w = 5) => { stroke(() => { g.moveTo(x1, y1); g.lineTo(x2, y2); }, w, col); const a = Math.atan2(y2 - y1, x2 - x1); stroke(() => { g.moveTo(x2, y2); g.lineTo(x2 - 26 * Math.cos(a - 0.4), y2 - 26 * Math.sin(a - 0.4)); g.moveTo(x2, y2); g.lineTo(x2 - 26 * Math.cos(a + 0.4), y2 - 26 * Math.sin(a + 0.4)); }, w, col); };
  const yellow = 'rgba(255,226,140,0.95)', blue = 'rgba(160,214,255,0.95)', pink = 'rgba(255,170,160,0.95)';
  g.textBaseline = 'alphabetic';
  if (kind === 'mec') {
    // plano inclinado com bloco e forças
    stroke(() => { g.moveTo(90, 560); g.lineTo(610, 560); g.lineTo(610, 270); g.closePath(); });
    g.save(); g.translate(400, 420); g.rotate(-Math.atan2(290, 520)); stroke(() => g.rect(-60, -92, 120, 92)); g.restore();
    arrow(390, 380, 390, 560, yellow); text('P', 404, 540, 56, 'italic 700', yellow);
    arrow(380, 360, 300, 215, blue); text('N', 268, 210, 56, 'italic 700', blue);
    arrow(420, 360, 540, 300, pink); text('F', 552, 300, 56, 'italic 700', pink);
    text('F = m · a', 720, 170, 92); text('v = v₀ + a·t', 720, 300, 70); text('s = s₀ + v₀t + ½at²', 720, 410, 70);
    // pêndulo
    stroke(() => { g.moveTo(1560, 80); g.lineTo(1840, 80); });
    stroke(() => { g.moveTo(1700, 80); g.lineTo(1790, 380); }); stroke(() => { g.arc(1797, 404, 26, 0, TAU); });
    stroke(() => { g.setLineDash([14, 14]); g.moveTo(1700, 80); g.lineTo(1700, 420); }, 4, soft); g.setLineDash([]);
    text('θ', 1712, 210, 54); text('T = 2π √(L / g)', 1450, 540, 72);
  } else if (kind === 'opt') {
    // lente convergente: objeto, raios e imagem
    stroke(() => { g.moveTo(60, 330); g.lineTo(1100, 330); }, 3, soft);
    stroke(() => { g.ellipse(560, 330, 26, 200, 0, 0, TAU); });
    arrow(240, 330, 240, 190, yellow); arrow(880, 330, 880, 450, yellow);
    stroke(() => { g.moveTo(240, 190); g.lineTo(560, 190); g.lineTo(880, 450); }, 4, blue);
    stroke(() => { g.moveTo(240, 190); g.lineTo(880, 450); }, 4, pink);
    for (const fx of [400, 720]) stroke(() => { g.arc(fx, 330, 8, 0, TAU); }, 6);
    text('F', 388, 380, 50); text('F′', 708, 300, 50);
    text('1/f = 1/p + 1/p′', 1180, 170, 76); text('n₁ sen θ₁ = n₂ sen θ₂', 1180, 300, 66);
    // prisma com espectro
    stroke(() => { g.moveTo(1380, 560); g.lineTo(1540, 380); g.lineTo(1700, 560); g.closePath(); });
    stroke(() => { g.moveTo(1190, 470); g.lineTo(1470, 470); }, 6);
    ['#ff6b5a', '#ffb347', '#ffe46b', '#7fe38d', '#69b7ff', '#b38bff'].forEach((col, i) => stroke(() => { g.moveTo(1610, 480); g.lineTo(1980, 420 + i * 30); }, 6, col));
  } else if (kind === 'em') {
    // circuito: pilha, resistor e lâmpada
    stroke(() => { g.rect(90, 120, 560, 380); });
    g.fillStyle = '#1b2922'; g.fillRect(250, 100, 120, 40); stroke(() => { g.moveTo(270, 80); g.lineTo(270, 160); g.moveTo(330, 100); g.lineTo(330, 140); }, 6);
    g.fillRect(480, 480, 140, 40); stroke(() => { let x = 480; g.moveTo(x, 500); for (let i = 0; i < 6; i++) { x += 12; g.lineTo(x, i % 2 ? 470 : 530); x += 12; } g.lineTo(620, 500); });
    g.fillRect(60, 250, 60, 120); stroke(() => { g.arc(90, 310, 40, 0, TAU); g.moveTo(62, 282); g.lineTo(118, 338); g.moveTo(118, 282); g.lineTo(62, 338); });
    text('U = R · i', 720, 190, 84); text('P = U · i', 720, 310, 70); text('F = q · v · B', 720, 420, 70);
    // linhas de campo de um ímã
    g.fillStyle = 'rgba(255,120,110,0.9)'; g.fillRect(1460, 300, 120, 60); g.fillStyle = 'rgba(130,180,255,0.9)'; g.fillRect(1580, 300, 120, 60);
    text('N', 1495, 345, 46, '700', '#1b2922'); text('S', 1620, 345, 46, '700', '#1b2922');
    for (const k of [70, 130, 200]) { stroke(() => { g.ellipse(1580, 330 - k * 0.5, 200 + k, k * 0.9, 0, Math.PI, TAU); }, 3, blue); stroke(() => { g.ellipse(1580, 330 + k * 0.5, 200 + k, k * 0.9, 0, 0, Math.PI); }, 3, blue); }
  } else {
    // onda com comprimento de onda e amplitude
    stroke(() => { for (let x = 60; x <= 1000; x += 6) { const y = 300 - Math.sin((x - 60) / 940 * TAU * 2) * 120; x === 60 ? g.moveTo(x, y) : g.lineTo(x, y); } });
    stroke(() => { g.moveTo(60, 300); g.lineTo(1010, 300); }, 3, soft);
    arrow(178, 140, 650, 140, yellow); arrow(650, 140, 178, 140, yellow); text('λ', 395, 120, 64, 'italic 700', yellow);
    text('v = λ · f', 120, 540, 84); text('f = 1 / T', 560, 540, 70);
    // diagrama pV de um ciclo e calor
    stroke(() => { g.moveTo(1200, 80); g.lineTo(1200, 520); g.lineTo(1760, 520); });
    text('p', 1160, 110, 54); text('V', 1740, 570, 54);
    stroke(() => { g.moveTo(1300, 180); g.bezierCurveTo(1420, 220, 1520, 300, 1650, 330); g.lineTo(1650, 450); g.bezierCurveTo(1520, 430, 1420, 380, 1300, 300); g.closePath(); }, 5, pink);
    text('ΔU = Q − W', 1180, 640 - 40, 64); text('Q = m·c·ΔT', 1800, 200, 58);
  }
  return c;
}

/* ---------------- peças da sala ---------------- */
function shell(w) {
  const cx = (X0 + X1) / 2, cz = (ZB + ZF) / 2, L = X1 - X0, D = ZF - ZB, H = CEIL - FY;
  w.box(FLOOR, [cx, FY - 0.05, cz], [L, 0.1, D]);
  w.box(CEILING, [cx, CEIL + 0.05, cz], [L, 0.1, D]);
  for (let x = X0 + 1.2; x < X1; x += 2.4) w.box(MAT.woodDark, [x, CEIL - 0.18, cz], [0.24, 0.36, D]);
  wallWithHoles(w, PLASTER, { z: ZB - 0.15, x0: X0, x1: X1, y0: FY, y1: CEIL, holes: WINDOWS });
  WINDOWS.forEach((q) => archWindow(w, q, ZB, FY));
  w.box(PLASTER, [cx, FY + H / 2, ZF + 0.15], [L, H, 0.3]);
  for (const x of [X0 - 0.15, X1 + 0.15]) w.box(PLASTER, [x, FY + H / 2, cz], [0.3, H, D]);
  // lambri baixo, rodapé e friso em todas as paredes
  w.box(WAINSCOT, [cx, FY + 0.55, ZB + 0.03], [L, 1.1, 0.06]); w.box(MAT.woodDark, [cx, FY + 1.12, ZB + 0.07], [L, 0.06, 0.12]);
  w.box(WAINSCOT, [cx, FY + 0.55, ZF - 0.03], [L, 1.1, 0.06]); w.box(MAT.woodDark, [cx, FY + 1.12, ZF - 0.07], [L, 0.06, 0.12]);
  for (const [x, s] of [[X0 + 0.03, 1], [X1 - 0.03, -1]]) { w.box(WAINSCOT, [x, FY + 0.55, cz], [0.06, 1.1, D]); w.box(MAT.woodDark, [x + s * 0.04, FY + 1.12, cz], [0.12, 0.06, D]); }
  w.box(MAT.woodDark, [cx, CEIL - 0.1, ZB + 0.06], [L, 0.2, 0.12]);
  // luminárias pendentes sobre as áreas e no corredor
  for (const a of AREAS) for (const dx of [-2.2, 2.2]) pendant(w, a.cx + dx, 0.5, -47.6, CEIL, 9, 9);
  for (const x of [5, 13.5, 21.5, 29.5]) pendant(w, x, 1.0, -37.5, CEIL, 7, 9);
  pendant(w, 2.4, 0.8, -42.0, CEIL, 7, 8); // entrada
  // poeira visível nos feixes de sol
  w.part(0, 1600, { a: [cx, (FY + CEIL) / 2, cz], p: [L / 2, H / 2, D / 2, 0], color: [1, 0.9, 0.75] });
}

/* bancada de laboratório: tampo de madeira, gabinete com gavetas e friso de latão */
function bench(w, cx, len = 5.2, z = BENCH_Z, d = 1.1) {
  w.bbox(MAT.wood, [cx, TOP - 0.03, z], [len, 0.06, d], 0.012);
  w.bbox(MAT.woodDark, [cx, FY + 0.45, z - 0.04], [len - 0.12, 0.84, d - 0.16], 0.02);
  const n = Math.round(len / 1.3);
  for (let i = 0; i < n; i++) {
    const x = cx - len / 2 + (i + 0.5) * (len / n);
    w.bbox(MAT.wood, [x, FY + 0.62, z + d / 2 - 0.07], [len / n - 0.12, 0.3, 0.03], 0.01);
    w.ball(MAT.brassClean, [x, FY + 0.62, z + d / 2 - 0.045], 0.018);
    w.bbox(MAT.wood, [x, FY + 0.24, z + d / 2 - 0.07], [len / n - 0.12, 0.36, 0.03], 0.01);
  }
  w.box(MAT.brass, [cx, TOP - 0.065, z + d / 2 + 0.005], [len, 0.012, 0.012]);
  w.shadow(cx, FY, z, len / 2 + 0.2, d / 2 + 0.25, 0.5);
  w.occluder([cx - len / 2, FY, z - d / 2], [cx + len / 2, TOP, z + d / 2]); // a bancada faz sombra no sol das janelas
}
/* quadro de giz com moldura, atrás da bancada, e placa da área presa na parede logo acima */
function areaBoard(w, a, tex, sign) {
  const y = FY + 1.95;
  w.sign(tex, [a.cx, y, ZB + 0.05], [0, 0, 0], [4.8, 1.5], { ...SLATE });
  w.bbox(MAT.woodDark, [a.cx, y + 0.8, ZB + 0.07], [5.0, 0.1, 0.1], 0.01); w.bbox(MAT.woodDark, [a.cx, y - 0.8, ZB + 0.09], [5.0, 0.1, 0.16], 0.01);
  for (const sx of [-2.45, 2.45]) w.bbox(MAT.woodDark, [a.cx + sx, y, ZB + 0.07], [0.1, 1.7, 0.1], 0.01);
  for (let i = 0; i < 3; i++) w.box(MAT.chalk, [a.cx - 1.6 + i * 0.12, y - 0.73, ZB + 0.12], [0.08, 0.016, 0.016]);
  const sy = FY + 3.08;
  w.bbox(MAT.woodDark, [a.cx, sy, ZB + 0.05], [3.1, 0.56, 0.05], 0.01);
  w.sign(sign, [a.cx, sy, ZB + 0.085], [0, 0, 0], [2.96, 0.46], { rough: 0.5 });
}
/* placa com o nome do laboratório na parede do fundo da entrada, atrás do pêndulo de Foucault */
function titlePlaque(w) {
  const tex = w.texture(T.plaque('LABORATÓRIO DE FÍSICA', { w: 2048, h: 420, size: 150, sub: 'Diário dos BNs', subSize: 70, dark: true }), { mips: true });
  const x = 2.0, y = FY + 2.5, z = ZB + 0.04;
  w.bbox(MAT.woodDark, [x, y, z], [3.7, 0.78, 0.06], 0.012);
  w.sign(tex, [x, y, z + 0.035], [0, 0, 0], [3.55, 0.7], { rough: 0.5 });
  for (const dx of [-1.9, 1.9]) w.cyl(MAT.brass, [x + dx, y, z + 0.05], 0.03, 0.05, [Math.PI / 2, 0, 0]);
  // luminária de quadro (barra de latão) iluminando a placa
  const ly = y + 0.62;
  w.cyl(MAT.brass, [x, ly, z + 0.2], 0.035, 1.7, [0, 0, Math.PI / 2]);
  for (const dx of [-0.6, 0.6]) w.add(G.tube([[x + dx, ly - 0.12, z + 0.02], [x + dx, ly - 0.1, z + 0.12], [x + dx, ly - 0.03, z + 0.2]], 0.008, 6), MAT.brass);
  const l = w.light([x, ly - 0.15, z + 0.5], 3.4, warm(6));
  w.halo([x, ly - 0.04, z + 0.22], 0.22, [1, 0.8, 0.55], 0.6, { light: l });
}

/* ======================= entrada: pêndulo de Foucault ======================= */
function foucault(w) {
  const x = 2.0, z = -47.2, pivot = [x, CEIL - 0.05, z], L = CEIL - 0.05 - (FY + 0.62); // diante da placa do laboratório
  w.lathe(MAT.marble, [[0, 0], [1.35, 0], [1.35, 0.06], [1.28, 0.1], [0, 0.1]], [x, FY, z], [0, 0, 0], 1, {}, 48);
  w.torus(MAT.brass, [x, FY + 0.12, z], 1.16, 0.03, [0, 0, 0], {}, { seg: 64, sides: 8 });
  for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; w.cyl(i % 9 === 0 ? MAT.brassClean : MAT.brass, [x + Math.cos(a) * 1.05, FY + 0.17, z + Math.sin(a) * 1.05], 0.012, i % 9 === 0 ? 0.12 : 0.08); }
  w.lathe(MAT.brass, [[0, 0], [0.3, 0], [0.3, 0.04], [0.06, 0.12], [0, 0.12]], [x, CEIL - 0.12, z], [Math.PI, 0, 0]);
  w.shadow(x, FY, z, 1.45, 1.45, 0.5);
  const g = { m: m4.identity() };
  w.add(w.unit.cyl, { color: [0.75, 0.72, 0.66], metal: 0.8, rough: 0.3 }, [0, -L / 2, 0], [0, 0, 0], [0.004, L, 0.004], { parent: g });
  w.ball(MAT.brassClean, [0, -L, 0], 0.17, { parent: g });
  w.lathe(MAT.brass, [[0, 0], [0.04, 0.05], [0.0, 0.12]], [0, -L - 0.12, 0], [0, 0, 0], 1, { parent: g });
  w.pick('foucault', { center: () => [g.m[12] + g.m[4] * -L, g.m[13] + g.m[5] * -L, g.m[14] + g.m[6] * -L], radius: 0.35, label: 'Pêndulo de Foucault: o plano de oscilação gira com a rotação da Terra', alwaysLabel: true });
  const w0 = Math.sqrt(9.8 / L);
  return (st) => { const th = 0.1 * Math.cos(st.time * w0) * (st.motion > 0 ? 1 : 0.2), ph = 0.35 + st.time * 0.012; g.m = M(pivot, [0, -ph, th]); };
}

/* ======================= mecânica ======================= */
function mechanics(w, a, picks) {
  const z = BENCH_Z, anim = [];
  bench(w, a.cx);
  // 1. pêndulo de Newton
  {
    const x = a.cx - 2.0, base = TOP;
    w.bbox(MAT.woodDark, [x, base + 0.02, z], [0.62, 0.04, 0.34], 0.008);
    for (const sz of [-0.12, 0.12]) { w.box(MAT.brass, [x, base + 0.6, z + sz], [0.56, 0.014, 0.014]); for (const sx of [-0.27, 0.27]) w.cyl(MAT.brass, [x + sx, base + 0.31, z + sz], 0.008, 0.58); }
    const balls = [];
    for (let i = 0; i < 5; i++) { const gg = { m: m4.identity(), x: x + (i - 2) * 0.081 }; w.ball(MAT.brassClean, [0, -0.4, 0], 0.04, { parent: gg }); w.add(G.tube([[0, 0, -0.12], [0, -0.37, 0], [0, 0, 0.12]], 0.0015, 3), { color: [0.82, 0.8, 0.76] }, [0, 0, 0], [0, 0, 0], 1, { parent: gg }); balls.push(gg); }
    let t0 = 0;
    w.pick('cradle', { center: [x, base + 0.3, z], radius: 0.4, label: 'Pêndulo de Newton (clique para soltar)', alwaysLabel: true, click: () => { t0 = w.time; } });
    anim.push((st) => { const t = st.time - t0, amp = 0.55 * Math.max(0.25, Math.exp(-t * 0.03)) * (st.motion > 0 ? 1 : 0), ph = Math.sin(t * 3.4); balls.forEach((gg, i) => { let ang = 0; if (i === 0 && ph < 0) ang = ph * amp; if (i === 4 && ph > 0) ang = ph * amp; gg.m = M([gg.x, base + 0.6, z], [0, 0, ang]); }); });
  }
  // 2. plano inclinado com polia e massa suspensa
  {
    const x0 = a.cx - 1.0, th = 0.36, Lr = 1.05, base = TOP;
    const xa = x0 - Lr / 2 * Math.cos(th), ya = base + 0.04, xb = x0 + Lr / 2 * Math.cos(th), yb = base + 0.04 + Lr * Math.sin(th);
    w.box(MAT.wood, [x0, (ya + yb) / 2, z], [Lr, 0.025, 0.2], [0, 0, th]);
    w.box(MAT.woodDark, [xb - 0.02, (base + yb) / 2, z], [0.05, yb - base, 0.18]);
    w.bbox(MAT.woodDark, [x0, base + 0.015, z], [Lr * Math.cos(th) + 0.1, 0.03, 0.26], 0.006);
    const pul = [xb + 0.05, yb + 0.07, z];
    w.torus(MAT.brass, pul, 0.05, 0.01, [Math.PI / 2, 0, 0], {}, { seg: 20, sides: 6 }); w.cyl(MAT.brass, [pul[0], pul[1], z], 0.012, 0.05, [Math.PI / 2, 0, 0]);
    w.cyl(MAT.iron, [pul[0] - 0.02, (yb + pul[1]) / 2, z - 0.04], 0.006, 0.12);
    const cart = { m: m4.identity() };
    w.bbox({ color: [0.55, 0.08, 0.05], rough: 0.4 }, [0, 0.03, 0], [0.14, 0.05, 0.1], 0.008, undefined, { parent: cart });
    for (const sx of [-0.045, 0.045]) for (const sz of [-0.055, 0.055]) w.cyl(MAT.black, [sx, 0.008, sz], 0.016, 0.012, [Math.PI / 2, 0, 0], { parent: cart });
    const str1 = w.add(w.unit.cyl, { color: [0.9, 0.88, 0.8] }, [0, 0, 0], [0, 0, 0], [0.002, 1, 0.002], { dyn: true });
    const str2 = w.add(w.unit.cyl, { color: [0.9, 0.88, 0.8] }, [0, 0, 0], [0, 0, 0], [0.002, 1, 0.002], { dyn: true });
    const mass = w.cyl(MAT.brassClean, [0, 0, 0], 0.035, 0.08, [0, 0, 0], { dyn: true });
    let t0 = -10;
    w.pick('ramp', { center: [x0 + 0.15, base + 0.25, z], radius: 0.45, label: 'Plano inclinado com polia: a massa suspensa puxa o carrinho (clique para soltar)', alwaysLabel: true, click: () => { t0 = w.time; } });
    anim.push((st) => {
      const t = st.time - t0, cyc = 3.2;
      const k = st.motion > 0 ? (t < cyc ? (t / cyc) ** 2 : t < cyc + 1.2 ? 1 : Math.max(0, 1 - (t - cyc - 1.2) / 1.6)) : 0.35;
      const s = 0.12 + k * 0.3; // posição do carrinho ao longo da rampa (sobe 0,3 m)
      const cxp = xa + Math.cos(th) * s, cyp = ya + Math.sin(th) * s + 0.012;
      cart.m = M([cxp, cyp, z], [0, 0, th]);
      const top = [cxp + Math.cos(th) * 0.07, cyp + Math.sin(th) * 0.07 + 0.03, z];
      const tan = [pul[0] - 0.035, pul[1] + 0.03, z];
      str1.model = alongY(top, tan, 0.002);
      const drop = 0.08 + (s - 0.12), hang = [pul[0] + 0.05, pul[1] - drop, z]; // a massa desce o mesmo que o carrinho sobe
      str2.model = alongY([pul[0] + 0.05, pul[1], z], hang, 0.002);
      mass.model = M([hang[0], hang[1] - 0.04, z], [0, 0, 0], [0.035, 0.08, 0.035]);
    });
  }
  // 3. dinamômetro: mola com massa oscilando
  {
    const x = a.cx + 0.55, base = TOP;
    w.bbox(MAT.woodDark, [x, base + 0.015, z], [0.3, 0.03, 0.24], 0.006);
    w.cyl(MAT.brass, [x - 0.1, base + 0.45, z], 0.01, 0.9); w.box(MAT.brass, [x, base + 0.89, z], [0.24, 0.016, 0.03]);
    const spring = w.add(G.tube(G.helix(0.028, 14, 1, 12), 0.003, 5), STEEL, [0, 0, 0], [0, 0, 0], 1, { dyn: true });
    const mass = w.cyl(MAT.brassClean, [0, 0, 0], 0.04, 0.07, [0, 0, 0], { dyn: true });
    anim.push((st) => { const ext = 0.38 + 0.07 * Math.cos(st.time * 4.1) * (st.motion > 0 ? 1 : 0); spring.model = M([x + 0.02, base + 0.88 - ext, z], [0, 0, 0], [1, ext, 1]); mass.model = M([x + 0.02, base + 0.88 - ext - 0.04, z], [0, 0, 0], [0.04, 0.07, 0.04]); });
  }
  // 4. giroscópio
  {
    const x = a.cx + 1.6, base = TOP, c = [x, base + 0.34, z];
    w.lathe(MAT.brass, [[0, 0], [0.12, 0], [0.12, 0.02], [0.02, 0.05], [0.015, 0.2], [0, 0.2]], [x, base, z]);
    w.torus(MAT.brass, c, 0.16, 0.008, [Math.PI / 2, 0, 0], {}, { seg: 36, sides: 6 });
    const rot = { m: m4.identity() };
    w.add(G.lathe([[0, -0.02], [0.13, -0.02], [0.13, 0.02], [0, 0.02]], 32), MAT.brassClean, [0, 0, 0], [Math.PI / 2, 0, 0], 1, { parent: rot });
    for (let i = 0; i < 6; i++) w.box(MAT.bronze, [0, 0, 0], [0.24, 0.012, 0.045], [0, 0, i / 6 * Math.PI], { parent: rot });
    w.cyl(STEEL, [0, 0, 0], 0.008, 0.34, [Math.PI / 2, 0, 0], { parent: rot });
    w.pick('gyro', { center: c, radius: 0.25, label: 'Giroscópio: o disco girando resiste a mudar de direção', alwaysLabel: true });
    let ang = 0;
    anim.push((st) => { ang += st.dt * (st.motion > 0 ? 14 : 0); rot.m = M(c, [0, 0, ang]); });
  }
  // máquina de Atwood (de pé, ao lado da bancada)
  {
    const x = a.x0 + 0.95, zz = -47.9, top = FY + 2.55;
    w.lathe(MAT.iron, [[0, 0], [0.32, 0], [0.32, 0.04], [0.06, 0.08], [0, 0.08]], [x, FY, zz], [0, 0, 0], 1, {}, 24);
    w.cyl(MAT.brass, [x, (FY + top) / 2, zz], 0.022, top - FY);
    w.box(MAT.brass, [x, top, zz + 0.06], [0.04, 0.04, 0.14]);
    const pul = [x, top, zz + 0.14];
    w.torus(MAT.brassClean, pul, 0.12, 0.014, [0, 0, 0], {}, { plane: 'xy', seg: 32, sides: 6 });
    const wheel = { m: m4.identity() };
    for (let i = 0; i < 4; i++) w.box(MAT.brass, [0, 0, 0], [0.008, 0.22, 0.01], [0, 0, i / 4 * Math.PI], { parent: wheel });
    const s1 = w.add(w.unit.cyl, { color: [0.9, 0.88, 0.8] }, [0, 0, 0], [0, 0, 0], [0.002, 1, 0.002], { dyn: true });
    const s2 = w.add(w.unit.cyl, { color: [0.9, 0.88, 0.8] }, [0, 0, 0], [0, 0, 0], [0.002, 1, 0.002], { dyn: true });
    const m1 = w.cyl(MAT.brassClean, [0, 0, 0], 0.05, 0.12, [0, 0, 0], { dyn: true }), m2 = w.cyl({ ...MAT.brassClean, color: [0.7, 0.45, 0.2] }, [0, 0, 0], 0.05, 0.16, [0, 0, 0], { dyn: true });
    w.shadow(x, FY, zz, 0.4, 0.4, 0.5);
    let t0 = 0;
    w.pick('atwood', { center: [x, top - 0.8, zz + 0.14], radius: 0.45, label: 'Máquina de Atwood: massas diferentes, aceleração constante (clique para recomeçar)', alwaysLabel: true, click: () => { t0 = w.time; } });
    anim.push((st) => {
      const t = ((st.time - t0) % 5.5 + 5.5) % 5.5, acc = 0.11, d = st.motion > 0 ? Math.min(1.1, 0.5 * acc * Math.min(t, 4.5) ** 2) : 0.4;
      const y1 = top - 0.6 - d, y2 = top - 1.7 + d;
      s1.model = alongY([x - 0.12, top, zz + 0.14], [x - 0.12, y1 + 0.06, zz + 0.14], 0.002); s2.model = alongY([x + 0.12, top, zz + 0.14], [x + 0.12, y2 + 0.08, zz + 0.14], 0.002);
      m1.model = M([x - 0.12, y1, zz + 0.14], [0, 0, 0], [0.05, 0.12, 0.05]); m2.model = M([x + 0.12, y2, zz + 0.14], [0, 0, 0], [0.05, 0.16, 0.05]);
      wheel.m = M(pul, [0, 0, d * 8.3]);
    });
  }
  return (st) => anim.forEach((f) => f(st));
}

/* ======================= óptica ======================= */
function optics(w, a) {
  const z = BENCH_Z, anim = [], base = TOP;
  bench(w, a.cx);
  const beam = (pts, col, r = 0.005, k = 2.6) => w.add(G.tube(pts, r, 6), { color: col, emit: col.map((v) => v * k) });
  // 1. banco óptico: fonte de luz, lente convergente e anteparo
  {
    const x0 = a.cx - 2.2, x1 = a.cx - 0.2, y = base + 0.22;
    w.box(MAT.iron, [(x0 + x1) / 2, base + 0.04, z], [x1 - x0 + 0.1, 0.03, 0.08]);
    for (const sx of [x0, x1]) w.bbox(MAT.woodDark, [sx, base + 0.015, z], [0.12, 0.03, 0.3], 0.006);
    // fonte
    w.bbox(MAT.iron, [x0 + 0.08, y, z], [0.16, 0.2, 0.16], 0.01); w.cyl(MAT.iron, [x0 + 0.08, base + 0.11, z], 0.015, 0.1);
    w.add(w.unit.plane, { color: [1, 0.95, 0.8], emit: [5, 4.6, 3.6] }, [x0 + 0.165, y, z], [0, Math.PI / 2, 0], [0.1, 0.1, 1], { twoSided: true });
    const lsrc = w.light([x0 + 0.3, y, z + 0.1], 2.4, [1, 0.92, 0.75]);
    w.halo([x0 + 0.18, y, z], 0.16, [1, 0.9, 0.7], 1.0, { light: lsrc });
    // lente
    const lx = x0 + 0.95;
    w.cyl(MAT.brass, [lx, base + 0.075, z], 0.01, 0.07); w.torus(MAT.brass, [lx, y, z], 0.115, 0.011, [0, 0, Math.PI / 2], {}, { seg: 32, sides: 8 });
    w.add(G.lathe([[0, -0.02], [0.11, -0.003], [0.11, 0.003], [0, 0.02]], 32), { ...MAT.glass, alpha: 0.32, color: [0.8, 0.92, 1.0] }, [lx, y, z], [0, 0, Math.PI / 2]);
    // anteparo com a imagem
    const sx = x1 - 0.05;
    w.bbox({ color: [0.86, 0.84, 0.78], rough: 0.8 }, [sx, y + 0.02, z], [0.012, 0.3, 0.3], 0.004); w.cyl(MAT.brass, [sx, base + 0.09, z], 0.01, 0.12);
    w.add(w.unit.plane, { color: [1, 0.9, 0.7], emit: [3.2, 2.8, 2.0] }, [sx - 0.008, y, z], [0, -Math.PI / 2, 0], [0.035, 0.035, 1], { twoSided: true });
    for (const dy of [-0.075, 0, 0.075]) { beam([[x0 + 0.17, y + dy, z], [lx, y + dy, z]], [1, 0.9, 0.66], 0.003, 1.2); beam([[lx, y + dy, z], [sx - 0.01, y - dy * 0.05, z]], [1, 0.9, 0.66], 0.003, 1.2); }
    w.pick('optbench', { center: [lx, y, z], radius: 0.4, label: 'Banco óptico: a lente convergente junta os raios e forma a imagem no anteparo', alwaysLabel: true });
  }
  // 2. prisma decompondo a luz branca
  {
    const x = a.cx + 0.75, y = base + 0.18;
    w.add(G.lathe([[0, 0], [0.12, 0], [0.12, 0.01], [0, 0.01]], 3), { ...MAT.glass, alpha: 0.3 }, [x, y - 0.08, z], [0, Math.PI / 6, 0], [1, 16, 1]);
    w.bbox(MAT.woodDark, [x, base + 0.05, z], [0.3, 0.1, 0.3], 0.008);
    w.bbox(MAT.iron, [x - 0.6, y, z], [0.14, 0.14, 0.14], 0.01);
    beam([[x - 0.53, y, z], [x - 0.07, y, z]], [1, 1, 1], 0.006, 3);
    const cols = [[1, 0.18, 0.12], [1, 0.52, 0.12], [1, 0.9, 0.18], [0.22, 1, 0.32], [0.22, 0.52, 1], [0.55, 0.22, 1]];
    cols.forEach((c, i) => beam([[x + 0.05, y, z], [x + 0.55, y + 0.12 - i * 0.045, z + (i - 2.5) * 0.015]], c, 0.005, 2.4));
    w.bbox({ color: [0.86, 0.84, 0.78], rough: 0.8 }, [x + 0.57, y, z], [0.012, 0.36, 0.28], 0.004);
    w.light([x + 0.3, y + 0.1, z + 0.25], 1.8, [0.9, 0.9, 1.0]);
    w.pick('prism', { center: [x, y, z], radius: 0.3, label: 'Prisma: cada cor da luz branca se desvia de um jeito', alwaysLabel: true });
  }
  // 3. espelho côncavo com raios até o foco
  {
    const x = a.cx + 1.75, y = base + 0.3, zc = z, f = 0.3;
    w.lathe(MAT.brass, [[0, 0], [0.1, 0], [0.1, 0.02], [0.015, 0.04], [0.012, 0.1], [0, 0.1]], [x - 0.03, base, zc]);
    w.add(G.tube([[x - 0.03, base + 0.1, zc], [x - 0.03, y - 0.2, zc], [x + 0.01, y - 0.205, zc]], 0.01, 6), MAT.brass);
    const prof = []; for (let i = 0; i <= 10; i++) { const r = i / 10 * 0.2; prof.push([r, (r * r) / (4 * f)]); }
    w.add(G.lathe(prof, 32), { color: [0.86, 0.88, 0.92], metal: 1, rough: 0.05 }, [x, y, zc], [0, 0, -Math.PI / 2], 1, { twoSided: true });
    w.torus(MAT.brass, [x + 0.2 * 0.2 / (4 * f), y, zc], 0.2, 0.01, [0, 0, Math.PI / 2], {}, { seg: 36, sides: 6 });
    const F = [x + f, y, zc];
    for (const dy of [-0.15, -0.075, 0.075, 0.15]) { const hit = [x + (dy * dy) / (4 * f), y + dy, zc]; beam([[x + 0.6, y + dy, zc], hit], [1, 0.85, 0.4], 0.003, 1.6); beam([hit, F], [1, 0.85, 0.4], 0.003, 1.6); }
    w.halo(F, 0.08, [1, 0.85, 0.5], 0.9);
    w.ball({ color: [1, 0.9, 0.6], emit: [2.2, 1.8, 0.9] }, F, 0.008);
    w.pick('mirror', { center: [x + 0.15, y, zc], radius: 0.3, label: 'Espelho côncavo: os raios paralelos se encontram no foco', alwaysLabel: true });
  }
  // luneta no tripé, apontada para a janela
  {
    const x = a.x1 - 0.85, zz = -47.6, head = [x, FY + 1.35, zz];
    for (let i = 0; i < 3; i++) { const ang = i / 3 * TAU + 0.3; w.add(G.tube([head, [x + Math.cos(ang) * 0.45, FY, zz + Math.sin(ang) * 0.45]], 0.016, 6), MAT.woodDark); }
    w.ball(MAT.brass, head, 0.04);
    const dir = v3.norm([0.25, 0.55, -1]), p0 = v3.add(head, v3.scale(dir, -0.45)), p1 = v3.add(head, v3.scale(dir, 0.75));
    w.add(G.tube([p0, p1], 0.07, 16), MAT.brass); w.add(G.tube([v3.add(p1, v3.scale(dir, -0.02)), v3.add(p1, v3.scale(dir, 0.08))], 0.085, 16), MAT.brassClean);
    w.add(G.tube([v3.add(p0, v3.scale(dir, -0.12)), p0], 0.03, 10), MAT.black);
    w.shadow(x, FY, zz, 0.5, 0.5, 0.45);
    w.pick('telescope', { center: head, radius: 0.5, label: 'Luneta: lentes que aproximam o céu', alwaysLabel: true });
  }
  return (st) => anim.forEach((f) => f(st));
}

/* ======================= eletricidade e magnetismo ======================= */
function electromagnetism(w, a) {
  const z = BENCH_Z, base = TOP, anim = [];
  bench(w, a.cx);
  // 1. circuito com chave, pilha e lâmpada (liga e desliga com um clique)
  const cx1 = a.cx - 2.0, circ = circuit(w, cx1, base, z);
  let on = true;
  w.pick('circuit', { center: [cx1, base + 0.1, z], radius: 0.35, label: 'Circuito elétrico (clique para ligar e desligar a lâmpada)', alwaysLabel: true, click: () => { on = !on; } });
  // 2. galvanômetro: o ponteiro acompanha a corrente do circuito
  const galv = galvanometer(w, a.cx - 1.25, base, z);
  // 3. voltímetro de mostrador
  {
    const x = a.cx - 0.45;
    w.bbox(MAT.woodRed, [x, base + 0.13, z], [0.34, 0.26, 0.16], 0.012);
    w.add(w.unit.plane, { color: [0.9, 0.86, 0.75] }, [x, base + 0.15, z + 0.082], [0, 0, 0], [0.26, 0.17, 1]);
    for (const sx of [-0.1, 0.1]) w.cyl(sx < 0 ? MAT.red : MAT.black, [x + sx, base + 0.3, z], 0.018, 0.04);
    const needle = w.box(MAT.black, [0, 0, 0], [0.004, 0.13, 0.002], [0, 0, 0], { dyn: true });
    anim.push((st) => { const v = on ? 0.35 + Math.sin(st.time * 0.7) * 0.05 : -0.55; needle.model = M([x + Math.sin(v) * 0.06, base + 0.09 + Math.cos(v) * 0.06, z + 0.086], [0, 0, -v], [0.004, 0.13, 0.002]); });
  }
  // 4. ímã em barra de pé, num disco de papel com limalha de ferro desenhando as linhas de campo, e bússolas em volta
  {
    const x = a.cx + 0.85, y = base + 0.06;
    w.lathe(MAT.woodRed, [[0, 0], [0.27, 0], [0.27, 0.05], [0, 0.05]], [x, base, z], [0, 0, 0], 1, {}, 36);
    w.lathe({ color: [0.86, 0.82, 0.7], rough: 0.85 }, [[0, 0], [0.245, 0], [0.245, 0.003], [0, 0.003]], [x, base + 0.05, z], [0, 0, 0], 1, {}, 36);
    w.box({ color: [0.7, 0.07, 0.05], rough: 0.35, metal: 0.2 }, [x, y + 0.27, z], [0.07, 0.18, 0.07]);
    w.box({ color: [0.1, 0.2, 0.62], rough: 0.35, metal: 0.2 }, [x, y + 0.09, z], [0.07, 0.18, 0.07]);
    w.part(7, 700, { a: [x, y + 0.18, z], p: [0.22, 0, 1, 0], color: [0.75, 0.75, 0.78], scalable: false });
    // bússolas: perto do polo sul (embaixo), a ponta vermelha aponta para o ímã
    const needles = [];
    for (let i = 0; i < 6; i++) {
      const ang = i / 6 * TAU + 0.26, px = x + Math.cos(ang) * 0.185, pz = z + Math.sin(ang) * 0.185, yy = base + 0.054;
      w.lathe(MAT.brass, [[0, 0], [0.042, 0], [0.042, 0.024], [0.036, 0.024], [0.036, 0.008], [0, 0.008]], [px, yy, pz], [0, 0, 0], 1, {}, 20);
      w.lathe({ color: [0.92, 0.89, 0.8], rough: 0.6 }, [[0, 0.008], [0.036, 0.008], [0, 0.0085]], [px, yy, pz], [0, 0, 0], 1, {}, 20);
      const g = { m: m4.identity() };
      w.box({ color: [0.78, 0.08, 0.05], metal: 0.3, rough: 0.4 }, [-0.014, 0, 0], [0.028, 0.004, 0.008], [0, 0, 0], { parent: g });
      w.box({ color: [0.82, 0.83, 0.86], metal: 0.6, rough: 0.3 }, [0.014, 0, 0], [0.028, 0.004, 0.008], [0, 0, 0], { parent: g });
      needles.push({ g, px, py: yy + 0.014, pz, ang });
    }
    w.pick('magnet', { center: [x, y + 0.18, z], radius: 0.35, label: 'Ímã e limalha de ferro: a limalha desenha as linhas do campo magnético', alwaysLabel: true });
    anim.push((st) => needles.forEach((n, i) => { n.g.m = M([n.px, n.py, n.pz], [0, -n.ang + Math.sin(st.time * 1.3 + i) * 0.05 * (st.motion > 0 ? 1 : 0), 0]); }));
  }
  // 5. bobina e ímã em ferradura
  coilMagnet(w, a.cx + 1.95, base, z);
  // gerador de Van de Graaff (de pé, perto da janela)
  {
    const x = a.x0 + 0.95, zz = -47.6, h = 1.45, top = [x, FY + h + 0.32, zz];
    w.lathe(MAT.woodDark, [[0, 0], [0.34, 0], [0.34, 0.12], [0.28, 0.16], [0, 0.16]], [x, FY, zz], [0, 0, 0], 1, {}, 28);
    w.add(G.lathe([[0.08, 0], [0.08, h]], 20), { ...MAT.glass, alpha: 0.22, color: [0.85, 0.9, 0.95] }, [x, FY + 0.16, zz], [0, 0, 0], 1, { twoSided: true });
    w.add(w.unit.box, { color: [0.85, 0.3, 0.1], rough: 0.5 }, [x, FY + 0.16 + h / 2, zz], [0, 0, 0], [0.05, h, 0.006]);
    w.ball(ALU, top, 0.32);
    const arm = [x + 0.72, FY + 1.15, zz];
    w.lathe(MAT.woodDark, [[0, 0], [0.14, 0], [0.14, 0.04], [0, 0.04]], [arm[0], FY, zz], [0, 0, 0], 1, {}, 20);
    w.cyl({ ...MAT.glass, alpha: 0.4 }, [arm[0], (FY + arm[1]) / 2, zz], 0.02, arm[1] - FY);
    const ball2 = [arm[0] - 0.12, arm[1] + 0.12, zz];
    w.add(G.tube([[arm[0], arm[1], zz], ball2], 0.012, 6), MAT.brass); w.ball(ALU, ball2, 0.08);
    const spark = w.part(3, 260, { a: v3.add(top, [0.26, -0.18, 0]), b: v3.add(ball2, [-0.06, 0.03, 0]), p: [0.7, 1.4, 0.55, 0], color: [0.75, 0.85, 1.0], scalable: false });
    const sl = w.light([x + 0.4, FY + 1.6, zz + 0.2], 2.6, [0.6, 0.75, 1.0]);
    w.shadow(x, FY, zz, 0.45, 0.45, 0.5);
    let burst = -10;
    w.pick('vdg', { center: top, radius: 0.42, label: 'Gerador de Van de Graaff: cargas acumuladas saltam em faíscas (clique)', alwaysLabel: true, click: () => { burst = w.time; } });
    anim.push((st) => {
      const hot = st.hover === 'vdg' || st.time - burst < 0.6;
      const onS = !st.calm && st.motion > 0 && (hot || Math.sin(st.time * 1.3) > 0.7);
      spark.amt = onS ? 1 : 0; spark.p = [0.7, hot ? 2 : 1.4, hot ? 0.3 : 0.55, Math.floor(st.time * 4)]; sl.k = onS ? 0.5 + Math.random() * 0.9 : 0;
    });
  }
  anim.push((st) => {
    circ.fil.mat.emit = on ? [6, 3.6, 1.6] : [0, 0, 0]; circ.l.k = on ? 1 : 0;
    galv(st.motion > 0 && on ? st.time : 0, 1.3);
  });
  return (st) => anim.forEach((f) => f(st));
}

/* ======================= ondas e termodinâmica ======================= */
function wavesHeat(w, a) {
  const z = BENCH_Z, base = TOP, anim = [];
  bench(w, a.cx);
  // 1. máquina de ondas (hastes presas a um fio de torção)
  {
    const x0 = a.cx - 2.35, x1 = a.cx - 0.55, y = base + 0.42, n = 25;
    for (const sx of [x0 - 0.05, x1 + 0.05]) { w.bbox(MAT.woodDark, [sx, base + 0.015, z], [0.16, 0.03, 0.3], 0.006); w.cyl(MAT.brass, [sx, base + 0.22, z], 0.012, 0.42); }
    w.cyl(STEEL, [(x0 + x1) / 2, y, z], 0.004, x1 - x0 + 0.1, [0, 0, Math.PI / 2]);
    const rods = [];
    for (let i = 0; i < n; i++) {
      const x = x0 + (i / (n - 1)) * (x1 - x0), g = { m: m4.identity() };
      w.cyl(MAT.brassClean, [0, 0, 0], 0.005, 0.34, [Math.PI / 2, 0, 0], { parent: g });
      for (const s of [-1, 1]) w.ball(MAT.brassClean, [0, 0, s * 0.17], 0.016, { parent: g });
      rods.push({ g, x, i });
    }
    w.pick('wave', { center: [(x0 + x1) / 2, y, z], radius: 0.55, label: 'Máquina de ondas: cada haste repete o movimento da vizinha, com atraso', alwaysLabel: true });
    anim.push((st) => { const t = st.motion > 0 ? st.time : 0; rods.forEach((r) => { r.g.m = M([r.x, y, z], [Math.sin(t * 2.6 - r.i * 0.42) * 0.75, 0, 0]); }); });
  }
  // 2. diapasões sobre caixas de ressonância
  {
    for (const [dx, k] of [[0.15, 1], [0.62, 1.4]]) {
      const x = a.cx + dx;
      w.bbox(MAT.wood, [x, base + 0.06, z], [0.36, 0.12, 0.16], 0.01);
      w.add(w.unit.plane, MAT.black, [x + 0.181, base + 0.06, z], [0, Math.PI / 2, 0], [0.06, 0.06, 1]);
      w.cyl(STEEL, [x, base + 0.16, z], 0.008, 0.08);
      const g = { m: m4.identity() };
      w.add(G.torus(0.03 * k, 0.006, { plane: 'xy', seg: 16, sides: 6, a0: Math.PI, a1: TAU }), STEEL, [0, 0, 0], [0, 0, 0], 1, { parent: g });
      for (const s of [-1, 1]) w.cyl(STEEL, [s * 0.03 * k, 0.11, 0], 0.006, 0.22, [0, 0, 0], { parent: g });
      anim.push((st) => { g.m = M([x, base + 0.23, z], [0, 0, 0], [1 + (st.motion > 0 ? Math.sin(st.time * 40 * k) * 0.02 : 0), 1, 1]); });
    }
    w.pick('forks', { center: [a.cx + 0.4, base + 0.25, z], radius: 0.35, label: 'Diapasões: cada um vibra numa frequência e soa uma nota', alwaysLabel: true });
  }
  // 3. máquina térmica: caldeira aquecida, pistão e volante
  {
    const x = a.cx + 1.75, y = base + 0.36;
    w.bbox(MAT.iron, [x, base + 0.015, z], [0.9, 0.03, 0.42], 0.006);
    for (const sx of [-0.25, 0.1]) w.box(MAT.iron, [x + sx, base + 0.12, z], [0.03, 0.2, 0.26]);
    w.add(G.tube([[x - 0.33, y, z], [x + 0.16, y, z]], 0.12, 20), MAT.copper);
    for (const sx of [-0.33, 0.16]) w.cyl(MAT.brass, [x + sx, y, z], 0.125, 0.02, [0, 0, Math.PI / 2]);
    w.cyl(MAT.brass, [x - 0.2, y + 0.2, z], 0.02, 0.16); w.part(4, 60, { a: [x - 0.2, y + 0.3, z], p: [1, 0.5, 0.6, 0], scalable: false });
    bunsen(w, x - 0.08, base, z + 0.0);
    // cilindro, biela e volante
    w.cyl(MAT.brass, [x + 0.3, y, z], 0.05, 0.16, [0, 0, Math.PI / 2]);
    const fly = { m: m4.identity() }, fc = [x + 0.48, y, z + 0.08];
    w.torus(MAT.iron, [0, 0, 0], 0.15, 0.018, [Math.PI / 2, 0, 0], { parent: fly }, { seg: 32, sides: 6 });
    for (let i = 0; i < 4; i++) w.box(MAT.iron, [0, 0, 0], [0.3, 0.012, 0.012], [0, 0, i / 4 * Math.PI], { parent: fly });
    w.cyl(MAT.brass, [x + 0.48, y - 0.18, z + 0.08], 0.012, 0.36);
    const rod = w.add(w.unit.cyl, MAT.brassClean, [0, 0, 0], [0, 0, 0], [0.008, 1, 0.008], { dyn: true });
    let ang = 0;
    w.pick('engine', { center: [x + 0.1, y, z], radius: 0.45, label: 'Máquina térmica: o calor da chama vira movimento do volante', alwaysLabel: true });
    anim.push((st) => {
      ang += st.dt * (st.motion > 0 ? 3.2 : 0); fly.m = M(fc, [0, 0, ang]);
      const crank = [fc[0] + Math.cos(ang) * 0.1, fc[1] + Math.sin(ang) * 0.1, z + 0.06];
      rod.model = alongY([x + 0.38, y, z + 0.06], crank, 0.008);
    });
  }
  // termômetro grande de pé
  {
    const x = a.x1 - 0.8, zz = -47.8, y0 = FY + 0.3, h = 1.7;
    w.lathe(MAT.woodDark, [[0, 0], [0.26, 0], [0.26, 0.06], [0.06, 0.12], [0, 0.12]], [x, FY, zz], [0, 0, 0], 1, {}, 24);
    w.bbox(MAT.wood, [x, y0 + h / 2, zz - 0.04], [0.24, h + 0.2, 0.04], 0.01);
    for (let i = 0; i <= 10; i++) w.box(MAT.black, [x - 0.06, y0 + 0.15 + i * (h - 0.25) / 10, zz - 0.016], [i % 5 ? 0.04 : 0.07, 0.006, 0.004]);
    w.add(G.lathe([[0.022, 0], [0.022, h]], 16), { ...MAT.glass, alpha: 0.25 }, [x + 0.04, y0, zz], [0, 0, 0], 1, { twoSided: true });
    w.ball({ color: [0.75, 0.05, 0.04], emit: [0.2, 0, 0] }, [x + 0.04, y0 + 0.02, zz], 0.04);
    const col = w.cyl({ color: [0.8, 0.06, 0.04], emit: [0.35, 0.02, 0.01] }, [0, 0, 0], 0.012, 1, [0, 0, 0], { dyn: true });
    w.shadow(x, FY, zz, 0.35, 0.35, 0.5);
    w.pick('thermo', { center: [x, y0 + h / 2, zz], radius: 0.45, label: 'Termômetro: o líquido se dilata quando a temperatura sobe', alwaysLabel: true });
    anim.push((st) => { const hh = (0.55 + 0.22 * Math.sin(st.time * 0.25)) * h; col.model = M([x + 0.04, y0 + hh / 2, zz], [0, 0, 0], [0.012, hh, 0.012]); });
  }
  return (st) => anim.forEach((f) => f(st));
}

/* ---------------- montagem ---------------- */
export function buildPhysicsLab(w, assets) {
  shell(w);
  const kinds = { mec: mechanics, opt: optics, em: electromagnetism, ond: wavesHeat };
  titlePlaque(w);
  const updaters = [foucault(w)];
  for (const a of AREAS) {
    areaBoard(w, a, w.texture(chalkBoard(a.id), { mips: true }), w.texture(T.plaque(a.name.toUpperCase(), { w: 1536, h: 240, size: 104, dark: true })));
    updaters.push(kinds[a.id](w, a));
  }
  w.onUpdate((st) => updaters.forEach((f) => f(st)));
}

/* sol entrando pelas janelas do fundo (mesmo modelo da ala B do laboratório antigo) */
export function setLabSun(U) {
  U.uSunDir = SUN_DIR; U.uSunCol = [1.0, 0.8, 0.56].map((c) => c * 2.4);
  U.uWinA.fill(0); U.uNWA = 0;
  U.uWinB.fill(0); WINDOWS.forEach((q, i) => U.uWinB.set(q, i * 4)); U.uNWB = WINDOWS.length;
  U.uWall = [1e5, ZB, X0 - 1, 0];
}
