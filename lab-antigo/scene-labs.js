/* Diário dos BNs — Laboratório Antigo: central dos laboratórios virtuais (ala B, sala B1).
   Uma estação por laboratório da lista única (laboratorio-lista.js): pedestal, modelo 3D leve e
   reconhecível, placa com o nome. Clicar (ou tocar) no objeto abre direto a página do laboratório.
   As posições saem de stationLayout(), a mesma função usada pelo mapa dos laboratórios. */
import * as G from './geometry.js';
import { MAT, M, TAU } from './world.js';
import { m4 } from '../cosmos/engine.js';
import { FY } from './scene-b.js';

export const LAB_ROOM = { x0: 62, x1: 78, z0: -52, z1: -36 };
const TOP = FY + 0.945; // tampo de latão dos pedestais

/* posições das estações no mundo (x, z): fileira centrada na sala, à frente das vitrines históricas */
export function stationLayout(n) {
  const span = Math.min(13.4, Math.max(0, (n - 1) * 2.7)), x0 = 70.1 - span / 2;
  return Array.from({ length: n }, (_, i) => ({ x: n > 1 ? x0 + (i * span) / (n - 1) : 70.1, z: -44.6 }));
}

const tri = (u) => 1 - Math.abs((((u % 2) + 2) % 2) - 1);
export const MODEL_SCALE = 1.5;
/* Os modelos foram desenhados em tamanho de bancada; este construtor os amplia por k em volta do centro
   do tampo, para que fiquem reconhecíveis de longe. Peças estáticas continuam no lote da sala (leve);
   peças presas a um "pai" animado usam coordenadas locais (também ampliadas) e o pai usa w.M(). */
function scaled(w, o, k) {
  const P = (p) => [o[0] + (p[0] - o[0]) * k, o[1] + (p[1] - o[1]) * k, o[2] + (p[2] - o[2]) * k];
  const S = (s) => (Array.isArray(s) ? s.map((v) => v * k) : s * k);
  const at = (p, opt) => (opt && opt.parent ? p.map((v) => v * k) : P(p));
  const sw = {
    k, P,
    M: (p, r, s = 1) => M(P(p), r, s),
    add: (mesh, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1, opt = {}) => w.add(mesh, mat, at(p, opt), r || [0, 0, 0], S(s), opt),
    box: (mat, p, size, r, opt) => sw.add(w.unit.box, mat, p, r, size, opt),
    bbox: (mat, p, size, b = 0.02, r, opt) => sw.add(G.bevelBox(size[0], size[1], size[2], b), mat, p, r, 1, opt),
    cyl: (mat, p, rr, h, r, opt) => sw.add(w.unit.cyl, mat, p, r, [rr, h, rr], opt),
    ball: (mat, p, rr, opt) => sw.add(w.unit.sphere, mat, p, [0, 0, 0], rr, opt),
    halo: (p, size, c, i, opt) => w.halo(P(p), size * k, c, i, opt),
    sign: (tex, p, r, size, mat, opt) => w.sign(tex, P(p), r, size.map((v) => v * k), mat, opt)
  };
  return sw;
}
const emitMat = (c, k) => ({ color: c, emit: c.map((v) => v * k) });
/* seta (haste + ponta) de "from" na direção "dir" */
function arrow(w, mat, from, dir, len, r, o = {}) {
  const l = Math.hypot(...dir), d = dir.map((v) => v / l);
  const rz = Math.acos(Math.max(-1, Math.min(1, d[1]))), ry = Math.atan2(d[2], -d[0]);
  const hl = Math.min(len * 0.32, r * 6), sl = len - hl;
  w.cyl(mat, from.map((v, i) => v + (d[i] * sl) / 2), r, sl, [0, ry, rz], o);
  w.add(G.lathe([[0, 0], [r * 2.6, 0], [0, hl]], 14), mat, from.map((v, i) => v + d[i] * sl), [0, ry, rz], 1, o);
}
const line = (w, mat, a, b, r = 0.004) => w.add(G.tube([a, b], r, 5), mat);
function baseBoard(w, x, z, d = 0.22) { w.bbox(MAT.woodDark, [x, TOP + 0.02, z], [0.62, 0.04, d], 0.01); }

/* ---------- modelos ---------- */
const MODELS = {
  // MRU: carrinho em velocidade constante sobre trilho, entre duas fotocélulas
  mru(w, x, z, anim) {
    baseBoard(w, x, z);
    for (const dz of [-0.045, 0.045]) w.box(MAT.brassClean, [x, TOP + 0.048, z + dz], [0.58, 0.01, 0.01]);
    for (let k = 0; k <= 10; k++) w.box(MAT.brass, [x - 0.25 + k * 0.05, TOP + 0.042, z + 0.095], [0.004, 0.003, k % 5 ? 0.014 : 0.026]);
    for (const gx of [-0.13, 0.13]) {
      for (const dz of [-0.08, 0.08]) w.box(MAT.black, [x + gx, TOP + 0.11, z + dz], [0.014, 0.13, 0.014]);
      w.box(MAT.black, [x + gx, TOP + 0.18, z], [0.014, 0.014, 0.174]);
      w.ball(emitMat([1, 0.25, 0.1], 2.4), [x + gx, TOP + 0.196, z + 0.08], 0.009);
    }
    const cart = { m: m4.identity() };
    w.bbox({ color: [0.62, 0.14, 0.08], rough: 0.4 }, [0, 0.038, 0], [0.11, 0.045, 0.085], 0.008, undefined, { parent: cart });
    for (const sx of [-0.035, 0.035]) for (const sz of [-0.045, 0.045]) w.cyl(MAT.black, [sx, 0.012, sz], 0.013, 0.012, [Math.PI / 2, 0, 0], { parent: cart });
    anim.push((st, t) => { cart.m = w.M([x - 0.22 + tri(t * 0.3) * 0.44, TOP + 0.05, z]); });
  },
  // MRUV: carrinho que desce a rampa cada vez mais rápido; a seta verde mostra a velocidade crescendo
  muv(w, x, z, anim) {
    baseBoard(w, x, z);
    const ang = 0.26, L = 0.58, c = Math.cos(ang), s = Math.sin(ang);
    const hi = [x - 0.27, TOP + 0.05 + L * s], mid = [x, TOP + 0.05 + (L * s) / 2];
    const nrm = [s, c]; // normal do plano inclinado (desce para a direita)
    w.box(MAT.wood, [mid[0], mid[1], z], [L, 0.014, 0.13], [0, 0, -ang]);
    w.box(MAT.wood, [x - 0.27, TOP + 0.04 + (L * s) / 2, z], [0.03, L * s, 0.1]);
    w.box(MAT.brass, [x + 0.28, TOP + 0.07, z], [0.02, 0.05, 0.11]);
    const cart = { m: m4.identity() }, vel = { m: m4.identity() };
    w.bbox({ color: [0.62, 0.14, 0.08], rough: 0.4 }, [0, 0.034, 0], [0.1, 0.04, 0.08], 0.008, undefined, { parent: cart });
    for (const sx of [-0.032, 0.032]) for (const sz of [-0.042, 0.042]) w.cyl(MAT.black, [sx, 0.011, sz], 0.012, 0.012, [Math.PI / 2, 0, 0], { parent: cart });
    w.box(emitMat([0.45, 1, 0.5], 1.8), [0.5, 0, 0], [1, 0.012, 0.012], [0, 0, 0], { parent: vel });
    const a = 0.42, travel = 0.44, T = Math.sqrt((2 * travel) / a);
    anim.push((st, t) => {
      const tc = t % (T + 1.0), tt = Math.min(tc, T), d = 0.5 * a * tt * tt, v = a * tt;
      const px = hi[0] + 0.05 * c + d * c, py = hi[1] - 0.05 * s - d * s + 0.008;
      cart.m = w.M([px, py, z], [0, 0, -ang]);
      vel.m = w.M([px + nrm[0] * 0.075, py + nrm[1] * 0.075, z], [0, 0, -ang], [Math.max(0.002, v * 0.2), 1, 1]);
    });
  },
  // lançamento oblíquo: canhão a 45°, trajetória marcada e projétil que se repete
  projectile(w, x, z, anim) {
    baseBoard(w, x, z);
    const x0 = x - 0.22, y0 = TOP + 0.1, x1 = x + 0.25, y1 = TOP + 0.05, H = 0.2;
    w.box(MAT.brass, [x0 - 0.01, TOP + 0.06, z], [0.08, 0.04, 0.08]);
    w.cyl(MAT.iron, [x0 + 0.012, y0 - 0.012, z], 0.02, 0.12, [0, Math.PI, Math.PI / 4]);
    const P = (u) => [x0 + 0.04 + (x1 - x0 - 0.04) * u, y0 + (y1 - y0) * u + 4 * H * u * (1 - u)];
    for (let k = 1; k < 12; k++) { const [px, py] = P(k / 12); w.ball(emitMat([1, 0.7, 0.25], 1.4), [px, py, z], 0.006); }
    const ball = { m: m4.identity() };
    w.ball({ color: [0.25, 0.25, 0.27], metal: 1, rough: 0.35 }, [0, 0, 0], 0.022, { parent: ball });
    anim.push((st, t) => { const u = Math.min(1, (t % 2.4) / 1.7); const [px, py] = P(u); ball.m = w.M([px, py, z]); });
  },
  // espelhos: espelho côncavo; três raios paralelos refletem e se encontram no foco
  'optics-mirrors'(w, x, z) {
    baseBoard(w, x, z);
    const mx = x + 0.2, my = TOP + 0.21, R = 0.34, a = 0.13;
    const prof = []; for (let k = 0; k <= 8; k++) { const r = (a * k) / 8; prof.push([r, R - Math.sqrt(R * R - r * r)]); }
    w.add(G.lathe(prof, 30), { color: [0.86, 0.87, 0.84], metal: 1, rough: 0.06 }, [mx, my, z], [0, 0, Math.PI / 2], 1, { twoSided: true });
    w.add(G.torus(a, 0.008, { plane: 'xy', seg: 30, sides: 6 }), MAT.brass, [mx - (R - Math.sqrt(R * R - a * a)), my, z], [0, Math.PI / 2, 0]);
    w.cyl(MAT.brass, [mx, TOP + 0.08, z], 0.008, 0.12);
    const beam = emitMat([1, 0.82, 0.38], 2.4), fx = mx - R / 2;
    for (const dy of [-0.085, 0, 0.085]) {
      const sx = mx - (R - Math.sqrt(R * R - dy * dy));
      line(w, beam, [x - 0.27, my + dy, z], [sx, my + dy, z]);
      if (dy) line(w, beam, [sx, my + dy, z], [fx - 0.06, my - dy * 0.55, z]);
    }
    w.ball(emitMat([1, 0.9, 0.55], 3), [fx, my, z], 0.012);
    w.halo([fx, my, z], 0.12, [1, 0.8, 0.45], 0.7);
  },
  // lente divergente: raios paralelos se abrem depois da lente (prolongamentos tracejados até o foco virtual)
  'lens-diverging'(w, x, z) {
    baseBoard(w, x, z);
    const lx = x + 0.03, ly = TOP + 0.21, f = 0.13;
    const prof = [[0, -0.005], [0.04, -0.008], [0.08, -0.018], [0.11, -0.03], [0.112, 0], [0.11, 0.03], [0.08, 0.018], [0.04, 0.008], [0, 0.005]];
    w.add(G.lathe(prof, 30), { ...MAT.glass, alpha: 0.32, color: [0.75, 0.9, 0.95] }, [lx, ly, z], [0, 0, Math.PI / 2]);
    w.add(G.torus(0.113, 0.007, { plane: 'xy', seg: 30, sides: 6 }), MAT.brass, [lx, ly, z], [0, Math.PI / 2, 0]);
    w.cyl(MAT.brass, [lx, TOP + 0.08, z], 0.008, 0.12);
    const beam = emitMat([0.55, 0.85, 1], 2.4), ghost = emitMat([0.55, 0.85, 1], 0.5);
    for (const dy of [-0.07, 0, 0.07]) {
      line(w, beam, [x - 0.27, ly + dy, z], [lx, ly + dy, z]);
      const dx = 0.2, k = dy / f; line(w, beam, [lx, ly + dy, z], [lx + dx, ly + dy + k * dx, z]);
      if (dy) line(w, ghost, [lx, ly + dy, z], [lx - f, ly, z], 0.0022);
    }
  },
  // ímãs e eletroímãs: ímã em barra com linhas de campo e uma bússola que acompanha o campo
  'lab-magnetic-field'(w, x, z, anim) {
    baseBoard(w, x, z, 0.3);
    const my = TOP + 0.075;
    w.bbox({ color: [0.72, 0.1, 0.07], rough: 0.45 }, [x - 0.07, my, z], [0.14, 0.05, 0.05], 0.006);
    w.bbox({ color: [0.12, 0.26, 0.66], rough: 0.45 }, [x + 0.07, my, z], [0.14, 0.05, 0.05], 0.006);
    const fieldM = emitMat([0.45, 0.75, 1], 1.2);
    for (const Lk of [0.13, 0.19, 0.27]) {
      const th0 = Math.asin(Math.sqrt(0.075 / Lk));
      for (const ph of [0, 0.95, -0.95]) {
        const pts = [];
        for (let i = 0; i <= 18; i++) { const th = th0 + ((Math.PI - 2 * th0) * i) / 18, r = Lk * Math.sin(th) ** 2; pts.push([x - r * Math.cos(th), my + r * Math.sin(th) * Math.cos(ph), z + r * Math.sin(th) * Math.sin(ph)]); }
        if (pts.every((p) => p[1] > TOP + 0.045)) w.add(G.tube(pts, 0.0025, 4), fieldM);
      }
    }
    const cx = x, cz = z + 0.2;
    w.cyl(MAT.brass, [cx, TOP + 0.05, cz], 0.045, 0.012);
    w.cyl({ color: [0.92, 0.9, 0.84] }, [cx, TOP + 0.057, cz], 0.04, 0.004);
    const needle = { m: m4.identity() };
    w.box({ color: [0.75, 0.08, 0.06], rough: 0.4 }, [-0.016, 0, 0], [0.032, 0.006, 0.008], [0, 0, 0], { parent: needle });
    w.box({ color: [0.85, 0.85, 0.85], rough: 0.4 }, [0.016, 0, 0], [0.032, 0.006, 0.008], [0, 0, 0], { parent: needle });
    anim.push((st, t) => { needle.m = w.M([cx, TOP + 0.063, cz], [0, Math.PI + Math.sin(t * 1.3) * 0.12, 0]); });
  },
  // vetores: eixos x, y, z e um vetor resultante que gira, com sua projeção no plano
  'lab-vectors'(w, x, z, anim) {
    baseBoard(w, x, z, 0.3);
    const o = [x - 0.09, TOP + 0.045, z - 0.03];
    arrow(w, emitMat([0.9, 0.22, 0.16], 0.4), o, [1, 0, 0], 0.27, 0.007);
    arrow(w, emitMat([0.25, 0.8, 0.35], 0.4), o, [0, 1, 0], 0.27, 0.007);
    arrow(w, emitMat([0.25, 0.45, 0.95], 0.4), o, [0, 0, 1], 0.2, 0.007);
    const g = { m: m4.identity() }, tip = [0.17, 0.2, 0.0];
    arrow(w, { ...MAT.brassClean, emit: [0.35, 0.25, 0.08] }, [0, 0, 0], tip, Math.hypot(...tip), 0.009, { parent: g });
    const ghost = emitMat([0.95, 0.85, 0.6], 0.6);
    w.add(G.tube([[tip[0], tip[1], 0], [tip[0], 0, 0]], 0.0018, 4), ghost, [0, 0, 0], [0, 0, 0], 1, { parent: g });
    w.add(G.tube([[0, 0, 0], [tip[0], 0, 0]], 0.0018, 4), ghost, [0, 0, 0], [0, 0, 0], 1, { parent: g });
    anim.push((st, t) => { g.m = w.M(o, [0, -0.2 - (t * 0.45) % TAU, 0]); });
  }
};

/* laboratório sem modelo próprio: disco de latão com o símbolo do catálogo */
function generic(w, x, z, lab, assets) {
  baseBoard(w, x, z);
  w.cyl(MAT.brass, [x, TOP + 0.12, z - 0.02], 0.008, 0.16);
  if (assets.labSymbol) w.sign(assets.labSymbol(lab.symbol || '?'), [x, TOP + 0.26, z], [0, 0, 0], [0.22, 0.22]);
}

/* ---------- estações ---------- */
export function buildLabStations(w, assets, labs) {
  w.at('B1');
  const pos = stationLayout(labs.length), anim = [], rings = [], K = MODEL_SCALE;
  // coluna torneada que se abre num tampo largo (o modelo ampliado cabe nele)
  const pedestal = [[0, 0], [0.36, 0], [0.36, 0.06], [0.29, 0.1], [0.24, 0.14], [0.2, 0.74], [0.26, 0.8], [0.42, 0.86], [0.5, 0.89], [0.5, 0.92], [0, 0.92]];
  labs.forEach((lab, i) => {
    const { x, z } = pos[i];
    w.lathe(MAT.woodDark, pedestal, [x, FY, z], [0, 0, 0], 1, {}, 28);
    w.cyl(MAT.brass, [x, FY + 0.932, z], 0.5, 0.026);
    rings.push(w.add(G.torus(0.495, 0.014, { seg: 48, sides: 6 }), { ...MAT.brassClean }, [x, FY + 0.946, z], [0, 0, 0], 1, { dyn: true }));
    // placa com o nome (legível de longe: letras grandes, fundo escuro)
    w.bbox(MAT.wood, [x, FY + 0.6, z + 0.235], [0.58, 0.18, 0.03], 0.008);
    if (assets.labPlaque) w.sign(assets.labPlaque(lab.short), [x, FY + 0.6, z + 0.252], [0, 0, 0], [0.54, 0.155]);
    w.shadow(x, FY, z, 0.5, 0.5, 0.5);
    const sw = scaled(w, [x, TOP, z], K);
    (MODELS[lab.id] || ((ww, xx, zz) => generic(ww, xx, zz, lab, assets)))(sw, x, z, anim);
    w.pick('lab-' + lab.id, { center: [x, TOP + 0.24, z], radius: 0.62, label: `${lab.short}: abrir o laboratório`, alwaysLabel: true, click: () => assets.go(lab.url, 'lab-' + lab.id, lab.title) });
  });
  // luz quente sobre a fileira (poucas luzes: a cena escolhe as mais próximas)
  for (const lx of [66.2, 74]) w.light([lx, FY + 3.1, -43.8], 6.5, [1.0, 0.78, 0.52].map((c) => c * 7), { prio: 3 });
  let t = 0, tagHover = null;
  w.onUpdate((st) => {
    t += st.dt * (st.motion > 0 ? Math.max(0.3, st.motion) : 0);
    anim.forEach((f) => f(st, t));
    // anel do tampo: brilho leve sempre (é clicável) e forte quando o cursor está no objeto ou no rótulo
    labs.forEach((lab, i) => {
      const pid = 'lab-' + lab.id, on = st.hover === pid || st.focusLab === pid || tagHover === lab.id;
      rings[i].mat.emit = on ? [1.7, 1.1, 0.42] : [0.16, 0.1, 0.035];
    });
  });
  return {
    stations: labs.map((lab, i) => ({ id: lab.id, x: pos[i].x, z: pos[i].z, anchor: [pos[i].x, TOP + 0.66, pos[i].z] })),
    setTagHover: (id) => { tagHover = id; }
  };
}
