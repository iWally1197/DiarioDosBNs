/* Diário dos BNs — Laboratório de Modelos Atômicos: física de cada modelo (sem DOM, testada em fisica.test.mjs).
   Funções hidrogenoides e harmônicos reais vêm do módulo da Tabela Periódica (reaproveitados, sem alteração). */
import { radial, ORBITALS, laguerre } from '../laboratorio-quimica-tabela-periodica/orbitais.js?v=tabela-20261202-2';

/* ---------------- Bohr: hidrogênio ---------------- */
export const RYDBERG_EV = 13.598;   // hc·R_H para o hidrogênio (com massa reduzida), em eV
export const HC_EV_NM = 1239.842;   // h·c em eV·nm
export const A0_PM = 52.92;         // raio de Bohr em picômetros
export const energyH = (n) => (n === Infinity ? 0 : -RYDBERG_EV / (n * n));
export const radiusH = (n) => n * n; // em raios de Bohr (a₀)
export const SERIES = { 1: 'Lyman', 2: 'Balmer', 3: 'Paschen', 4: 'Brackett', 5: 'Pfund', 6: 'Humphreys' };

export function regionOf(lambda) {
  if (lambda < 380) return 'ultravioleta';
  if (lambda <= 750) return 'visível';
  return 'infravermelho';
}
export function colorName(lambda) {
  if (lambda < 380) return 'ultravioleta (invisível)';
  if (lambda < 450) return 'violeta';
  if (lambda < 485) return 'azul';
  if (lambda < 500) return 'azul-esverdeado';
  if (lambda < 565) return 'verde';
  if (lambda < 590) return 'amarelo';
  if (lambda < 625) return 'laranja';
  if (lambda <= 750) return 'vermelho';
  return 'infravermelho (invisível)';
}
/* cor aproximada de uma luz monocromática (sRGB 0–1); fora do visível, um tom neutro de aviso */
export function wavelengthToRGB(l) {
  if (l < 380) return [0.62, 0.52, 0.95];
  if (l > 750) return [0.72, 0.36, 0.32];
  let r = 0, g = 0, b = 0;
  if (l < 440) { r = -(l - 440) / 60; b = 1; }
  else if (l < 490) { g = (l - 440) / 50; b = 1; }
  else if (l < 510) { g = 1; b = -(l - 510) / 20; }
  else if (l < 580) { r = (l - 510) / 70; g = 1; }
  else if (l < 645) { r = 1; g = -(l - 645) / 65; }
  else r = 1;
  const f = l < 420 ? 0.3 + 0.7 * (l - 380) / 40 : l > 700 ? 0.3 + 0.7 * (750 - l) / 50 : 1;
  return [r, g, b].map((c) => Math.pow(c * f, 0.8));
}

/* transição do elétron do hidrogênio entre os níveis ni → nf */
export function transitionH(ni, nf) {
  const dE = energyH(nf) - energyH(ni); // > 0: absorve; < 0: emite
  const E = Math.abs(dE);
  const lambda = E > 0 ? HC_EV_NM / E : Infinity;
  const low = Math.min(ni, nf);
  return {
    from: ni, to: nf, kind: dE > 0 ? 'absorcao' : 'emissao', energy: E, lambda,
    series: nf === Infinity || ni === Infinity ? null : SERIES[low] || null,
    region: regionOf(lambda), colorName: colorName(lambda), rgb: wavelengthToRGB(lambda)
  };
}

/* camadas de Bohr–Bury (2, 8, 8, 2) para os elementos até o cálcio — o “modelo de Bohr” dos livros */
export function bohrShells(z) {
  const caps = [2, 8, 8, 2];
  const out = [];
  let left = z;
  for (const c of caps) { if (left <= 0) break; out.push(Math.min(c, left)); left -= c; }
  return out;
}

/* ---------------- Sommerfeld: órbitas elípticas ---------------- */
/* para o nível n, k = 1…n; semieixo maior a = n² a₀ e semieixo menor b = a·k/n (k = n: circular) */
export function sommerfeldOrbit(n, k) {
  const a = n * n, b = a * k / n;
  const e = Math.sqrt(Math.max(0, 1 - (k / n) ** 2));
  return { n, k, a, b, e, c: a * e, l: k - 1, letter: 'spdf'[k - 1] };
}
/* posição no plano da órbita, com o núcleo num dos focos (2ª lei de Kepler pela equação de Kepler) */
export function keplerPosition(a, e, M) {
  let E = M;
  for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return [a * (Math.cos(E) - e), a * Math.sqrt(1 - e * e) * Math.sin(E)];
}

/* ---------------- Thomson: elétrons numa esfera de carga positiva uniforme ---------------- */
function mulberry(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/* força sobre cada elétron (unidades com k·e² = 1): repulsão entre elétrons + atração linear da esfera (carga +N) */
export function thomsonForces(pos, N, R, out = new Float64Array(N * 3)) {
  out.fill(0);
  const kR = N / (R * R * R);
  for (let i = 0; i < N; i++) {
    out[i * 3] -= kR * pos[i * 3]; out[i * 3 + 1] -= kR * pos[i * 3 + 1]; out[i * 3 + 2] -= kR * pos[i * 3 + 2];
    for (let j = i + 1; j < N; j++) {
      const dx = pos[i * 3] - pos[j * 3], dy = pos[i * 3 + 1] - pos[j * 3 + 1], dz = pos[i * 3 + 2] - pos[j * 3 + 2];
      const d2 = dx * dx + dy * dy + dz * dz + 1e-6, f = 1 / (d2 * Math.sqrt(d2));
      out[i * 3] += dx * f; out[i * 3 + 1] += dy * f; out[i * 3 + 2] += dz * f;
      out[j * 3] -= dx * f; out[j * 3 + 1] -= dy * f; out[j * 3 + 2] -= dz * f;
    }
  }
  return out;
}
/* posições de equilíbrio (mínimo de energia) para N elétrons */
export function thomsonEquilibrium(N, R = 1, seed = 7) {
  const r = mulberry(seed + N * 131);
  const pos = new Float64Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (r() - 0.5) * R; pos[i * 3 + 1] = (r() - 0.5) * R; pos[i * 3 + 2] = (r() - 0.5) * R; }
  if (N === 1) { pos.fill(0); return pos; }
  const F = new Float64Array(N * 3);
  let step = 0.02 * R ** 3;
  for (let it = 0; it < 3000; it++) {
    thomsonForces(pos, N, R, F);
    let fmax = 0;
    for (let i = 0; i < N * 3; i++) fmax = Math.max(fmax, Math.abs(F[i]));
    const s = Math.min(step, 0.02 * R / (fmax || 1));
    for (let i = 0; i < N * 3; i++) pos[i] += F[i] * s;
    if (fmax < 1e-7) break;
  }
  return pos;
}

/* ---------------- Rutherford: espalhamento de partículas alfa ---------------- */
/* d = distância de máxima aproximação num choque frontal; b = parâmetro de impacto */
export const deflectionRutherford = (b, d) => 2 * Math.atan(d / (2 * Math.max(b, 1e-12)));
/* esfera de Thomson de raio R com a mesma carga: desvio pequeno, no máximo d/(2R) */
export const deflectionThomson = (b, d, R) => (b >= R ? 0 : d * b * Math.sqrt(R * R - b * b) / (R ** 3));
/* proporção real: raio do átomo de ouro ≈ 144 pm, raio do núcleo ≈ 1,2 fm · A^(1/3) ≈ 7 fm */
export const GOLD = { atomPm: 144, nucleusFm: 1.2 * Math.cbrt(197) };
export const sizeRatio = (atomPm, A) => (atomPm * 1000) / (1.2 * Math.cbrt(A));

/* ---------------- modelo quântico: hidrogênio ---------------- */
/* nós radiais: zeros de R_nl (raízes do polinômio de Laguerre), em a₀ */
export function radialNodes(n, l) {
  const k = n - l - 1, roots = [];
  if (k <= 0) return roots;
  const f = (r) => laguerre(k, 2 * l + 1, 2 * r / n);
  let prev = f(1e-6), step = 0.01;
  for (let r = step; r < 4 * n * n + 20; r += step) {
    const v = f(r);
    if (Math.sign(v) !== Math.sign(prev)) {
      let lo = r - step, hi = r;
      for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (Math.sign(f(m)) === Math.sign(f(lo))) lo = m; else hi = m; }
      roots.push((lo + hi) / 2);
      if (roots.length === k) break;
    }
    prev = v;
  }
  return roots;
}
/* superfícies nodais angulares de cada orbital real (planos e cones) */
export const ANGULAR_NODES = {
  s: [], px: ['plano x = 0'], py: ['plano y = 0'], pz: ['plano z = 0 (plano xy)'],
  dxy: ['plano x = 0', 'plano y = 0'], dyz: ['plano y = 0', 'plano z = 0'], dxz: ['plano x = 0', 'plano z = 0'],
  dx2y2: ['plano x = y', 'plano x = −y'], dz2: ['dois cones com abertura de ≈ 54,7° em torno do eixo z'],
  fz3: ['plano z = 0', 'dois cones (≈ 39,2°)'], fxz2: ['plano x = 0', 'dois cones (≈ 63,4°)'], fyz2: ['plano y = 0', 'dois cones (≈ 63,4°)'],
  fxyz: ['plano x = 0', 'plano y = 0', 'plano z = 0'], fzx2y2: ['plano z = 0', 'planos x = ±y'],
  fx3: ['três planos verticais (x = 0 e y = ±x/√3)'], fy3: ['três planos verticais (y = 0 e y = ±√3·x)']
};
/* distribuição radial P(r) = r²R² (normalizada para o máximo = 1) e o raio mais provável */
export function radialDistribution(n, l, { samples = 400, rMax = null } = {}) {
  const R = rMax ?? (2.2 * n * n + 6 * n + 6);
  const pts = [];
  let max = 0, rPeak = 0;
  for (let i = 0; i <= samples; i++) {
    const r = i / samples * R;
    const v = r * r * radial(n, l, 1, r) ** 2;
    pts.push([r, v]);
    if (v > max) { max = v; rPeak = r; }
  }
  return { rMax: R, rPeak, points: pts.map(([r, v]) => [r, v / max]) };
}
/* fator de normalização relativo de cada harmônico real (para somar os orbitais de um subnível) */
export const Y_NORM = {
  s: 1, px: Math.sqrt(3), py: Math.sqrt(3), pz: Math.sqrt(3),
  dxy: Math.sqrt(15), dyz: Math.sqrt(15), dxz: Math.sqrt(15), dx2y2: Math.sqrt(15) / 2, dz2: Math.sqrt(5) / 2,
  fz3: Math.sqrt(7) / 2, fxz2: Math.sqrt(42) / 4, fyz2: Math.sqrt(42) / 4, fxyz: Math.sqrt(105), fzx2y2: Math.sqrt(105) / 2, fx3: Math.sqrt(70) / 4, fy3: Math.sqrt(70) / 4
};
/* |ψ|² sem normalização global (mesma fórmula usada no sombreador do volume) */
export function psi(n, l, key, x, y, z) {
  const r = Math.hypot(x, y, z) || 1e-9;
  const o = ORBITALS[l].find((q) => q.key === key) || ORBITALS[l][0];
  return radial(n, l, 1, r) * Y_NORM[o.key] * o.f(x / r, y / r, z / r);
}
/* limiar de |ψ|² que envolve uma fração “frac” da probabilidade (superfície de contorno), por amostragem em grade */
export function contourThreshold(n, l, key, { frac = 0.9, bound = null, N = 40, sum = false } = {}) {
  const B = bound ?? (2.2 * n * n + 6 * n + 6);
  const keys = sum ? ORBITALS[l].map((o) => o.key) : [key];
  const vals = [];
  let total = 0, max = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
    const x = ((i + 0.5) / N * 2 - 1) * B, y = ((j + 0.5) / N * 2 - 1) * B, z = ((k + 0.5) / N * 2 - 1) * B;
    let d = 0;
    for (const q of keys) d += psi(n, l, q, x, y, z) ** 2;
    vals.push(d); total += d; if (d > max) max = d;
  }
  vals.sort((a, b) => b - a);
  let acc = 0, thr = 0;
  for (const v of vals) { acc += v; if (acc >= frac * total) { thr = v; break; } }
  return { threshold: thr, max, bound: B };
}
