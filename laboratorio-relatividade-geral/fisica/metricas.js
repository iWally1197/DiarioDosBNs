/* Diário dos BNs — métricas de Schwarzschild e Kerr, símbolos de Christoffel e curvatura.

   Unidades geométricas: G = c = 1 e M = 1 (comprimentos em GM/c²). Assinatura (−, +, +, +).
   - schwarzschildEsferica(M): coordenadas (t, r, θ, φ) de Schwarzschild — a forma dos livros.
   - kerrBL(a): Kerr em Boyer–Lindquist (t, r, θ, φ), a = J/(Mc) em unidades de M (|a| < 1).
   - kerrSchild(a): Kerr em coordenadas cartesianas de Kerr–Schild (t, x, y, z), g = η + f l⊗l, com
       f = 2r³/(r⁴ + a²z²),  l = (1, (rx + ay)/(r² + a²), (ry − ax)/(r² + a²), z/r),
       r dado por (x² + y²)/(r² + a²) + z²/r² = 1. Regular nos polos e no horizonte (tempo "entrante");
       com a = 0 é a métrica de Eddington–Finkelstein entrante em coordenadas cartesianas.
       Fonte: M. Visser, "The Kerr spacetime: a brief introduction" (arXiv:0706.0622), eq. da forma de Kerr–Schild.
   A rotação é no sentido de +φ (anti-horário visto de +z) para a > 0.

   As derivadas da métrica saem por diferenciação automática (dual.js); Christoffel segue a definição
   Γ^μ_αβ = ½ g^μν (∂_α g_νβ + ∂_β g_να − ∂_ν g_αβ). Riemann usa diferenças centrais de 4ª ordem de Γ. */

import * as D from './dual.js';

const zeros = () => [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];

function exigirSpin(a) {
  if (!(Number.isFinite(a) && Math.abs(a) < 1)) throw new RangeError(`O spin adimensional precisa ficar entre −1 e 1, sem chegar a ±1 (recebido: ${a}).`);
}

export function schwarzschildEsferica(M = 1) {
  return {
    nome: 'Schwarzschild', coordenadas: ['t', 'r', 'θ', 'φ'], dependeDe: [1, 2], M, a: 0,
    esferica: true, horizonte: 2 * M, regularNoHorizonte: false, raio: (x) => x[1],
    componentes([, r, th]) {
      const g = zeros(), f = D.sub(1, D.div(2 * M, r)), s = D.sin(th);
      g[0][0] = D.neg(f);
      g[1][1] = D.div(1, f);
      g[2][2] = D.mul(r, r);
      g[3][3] = D.mul(D.mul(r, r), D.mul(s, s));
      return g;
    }
  };
}

export function kerrBL(a) {
  exigirSpin(a);
  return {
    nome: 'Kerr (Boyer–Lindquist)', coordenadas: ['t', 'r', 'θ', 'φ'], dependeDe: [1, 2], a, M: 1,
    esferica: true, horizonte: 1 + Math.sqrt(1 - a * a), regularNoHorizonte: false, raio: (x) => x[1],
    componentes([, r, th]) {
      const g = zeros(), c = D.cos(th), s = D.sin(th), s2 = D.mul(s, s);
      const r2 = D.mul(r, r);
      const S = D.add(r2, D.mul(a * a, D.mul(c, c)));
      const Dl = D.add(D.sub(r2, D.mul(2, r)), a * a);
      g[0][0] = D.neg(D.sub(1, D.div(D.mul(2, r), S)));
      g[0][3] = g[3][0] = D.neg(D.div(D.mul(2 * a, D.mul(r, s2)), S));
      g[1][1] = D.div(S, Dl);
      g[2][2] = S;
      g[3][3] = D.mul(s2, D.add(D.add(r2, a * a), D.div(D.mul(2 * a * a, D.mul(r, s2)), S)));
      return g;
    }
  };
}

/** r de Kerr–Schild a partir de (x, y, z); aceita duais. */
export function raioKS(a, x, y, z) {
  const rho2 = D.add(D.add(D.mul(x, x), D.mul(y, y)), D.mul(z, z));
  const w = D.mul(0.5, D.sub(rho2, a * a));
  return D.sqrt(D.add(w, D.sqrt(D.add(D.mul(w, w), D.mul(a * a, D.mul(z, z))))));
}

/** ∇r em Kerr–Schild (derivando r⁴ − (ρ² − a²)r² − a²z² = 0). */
export function gradRaioKS(a, x, y, z) {
  const r = raioKS(a, x, y, z), rho2 = x * x + y * y + z * z;
  const den = 2 * r * r - rho2 + a * a;
  return { r, grad: [x * r / den, y * r / den, z * (r * r + a * a) / (r * den)] };
}

export function kerrSchild(a) {
  exigirSpin(a);
  return {
    nome: 'Kerr–Schild', coordenadas: ['t', 'x', 'y', 'z'], dependeDe: [1, 2, 3], a, M: 1,
    esferica: false, horizonte: 1 + Math.sqrt(1 - a * a), regularNoHorizonte: true, raio: (x) => raioKS(a, x[1], x[2], x[3]),
    componentes([, x, y, z]) {
      const r = raioKS(a, x, y, z), r2 = D.mul(r, r);
      const f = D.div(D.mul(2, D.mul(r2, r)), D.add(D.mul(r2, r2), D.mul(a * a, D.mul(z, z))));
      const ra = D.add(r2, a * a);
      const l = [1, D.div(D.add(D.mul(r, x), D.mul(a, y)), ra), D.div(D.sub(D.mul(r, y), D.mul(a, x)), ra), D.div(z, r)];
      const g = zeros();
      for (let m = 0; m < 4; m++) for (let n = m; n < 4; n++) {
        const v = D.mul(f, D.mul(l[m], l[n]));
        g[m][n] = g[n][m] = D.add(m === n ? (m === 0 ? -1 : 1) : 0, v);
      }
      return g;
    }
  };
}

/** Coordenadas cartesianas de Kerr–Schild a partir de (r, θ, φ) de Kerr–Schild (mesmos r e θ de Boyer–Lindquist). */
export function cartesianasKS(a, r, th, ph) {
  const s = Math.sin(th);
  return [(r * Math.cos(ph) - a * Math.sin(ph)) * s, (r * Math.sin(ph) + a * Math.cos(ph)) * s, r * Math.cos(th)];
}

/** g_μν e ∂_k g_μν (exatas) no ponto x. */
export function metricaEDerivadas(metrica, x) {
  const xs = x.map((v, i) => D.variavel(v, i, 4));
  const comp = metrica.componentes(xs);
  const g = zeros(), dg = [zeros(), zeros(), zeros(), zeros()];
  for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) {
    const c = comp[m][n];
    g[m][n] = D.valor(c);
    for (let k = 0; k < 4; k++) dg[k][m][n] = D.derivada(c, k);
  }
  return { g, dg };
}

export function metricaEm(metrica, x) {
  return metrica.componentes(x).map((linha) => linha.map(D.valor));
}

/** Inversa de matriz 4×4 por Gauss–Jordan com pivotamento parcial. */
export function inversa4(m) {
  const A = m.map((l, i) => [...l, ...[0, 1, 2, 3].map((j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < 4; c++) {
    let p = c;
    for (let i = c + 1; i < 4; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
    if (A[p][c] === 0) throw new RangeError('Métrica degenerada neste ponto.');
    [A[c], A[p]] = [A[p], A[c]];
    const d = A[c][c];
    for (let j = 0; j < 8; j++) A[c][j] /= d;
    for (let i = 0; i < 4; i++) if (i !== c) {
      const f = A[i][c];
      if (f) for (let j = 0; j < 8; j++) A[i][j] -= f * A[c][j];
    }
  }
  return A.map((l) => l.slice(4));
}

export function determinante4(m) {
  const A = m.map((l) => l.slice());
  let det = 1;
  for (let c = 0; c < 4; c++) {
    let p = c;
    for (let i = c + 1; i < 4; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
    if (A[p][c] === 0) return 0;
    if (p !== c) { [A[c], A[p]] = [A[p], A[c]]; det = -det; }
    det *= A[c][c];
    for (let i = c + 1; i < 4; i++) { const f = A[i][c] / A[c][c]; for (let j = c; j < 4; j++) A[i][j] -= f * A[c][j]; }
  }
  return det;
}

/** Γ[μ][α][β] no ponto x. */
export function christoffel(metrica, x) {
  const { g, dg } = metricaEDerivadas(metrica, x);
  const gi = inversa4(g);
  const G = [zeros(), zeros(), zeros(), zeros()];
  for (let m = 0; m < 4; m++) for (let a = 0; a < 4; a++) for (let b = a; b < 4; b++) {
    let s = 0;
    for (let n = 0; n < 4; n++) s += gi[m][n] * (dg[a][n][b] + dg[b][n][a] - dg[n][a][b]);
    G[m][a][b] = G[m][b][a] = 0.5 * s;
  }
  return G;
}

/** Aceleração da geodésica: d²x^μ/dλ² = −Γ^μ_αβ u^α u^β (sem montar Γ inteiro). */
export function aceleracaoGeodesica(metrica, x, u) {
  const { g, dg } = metricaEDerivadas(metrica, x);
  const gi = inversa4(g);
  const w = [0, 0, 0, 0];
  for (let n = 0; n < 4; n++) {
    let S = 0, T = 0;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const uu = u[a] * u[b];
      S += dg[a][n][b] * uu;
      T += dg[n][a][b] * uu;
    }
    w[n] = S - 0.5 * T;
  }
  return [0, 1, 2, 3].map((m) => -(gi[m][0] * w[0] + gi[m][1] * w[1] + gi[m][2] * w[2] + gi[m][3] * w[3]));
}

/** R^ρ_σμν (índices [ρ][σ][μ][ν]); ∂Γ por diferenças centrais de 4ª ordem nas coordenadas de que a métrica depende. */
export function riemann(metrica, x) {
  const G0 = christoffel(metrica, x);
  const dG = [null, null, null, null];
  for (let k = 0; k < 4; k++) {
    if (!metrica.dependeDe.includes(k)) { dG[k] = [zeros(), zeros(), zeros(), zeros()]; continue; }
    const h = 2e-4 * Math.max(1, Math.abs(x[k]));
    const em = (s) => { const y = x.slice(); y[k] += s * h; return christoffel(metrica, y); };
    const p1 = em(1), m1 = em(-1), p2 = em(2), m2 = em(-2);
    dG[k] = G0.map((A, i) => A.map((B, j) => B.map((_, l) => (8 * (p1[i][j][l] - m1[i][j][l]) - (p2[i][j][l] - m2[i][j][l])) / (12 * h))));
  }
  const R = [0, 1, 2, 3].map(() => [0, 1, 2, 3].map(() => zeros()));
  for (let r = 0; r < 4; r++) for (let s = 0; s < 4; s++) for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) {
    let v = dG[m][r][n][s] - dG[n][r][m][s];
    for (let l = 0; l < 4; l++) v += G0[r][m][l] * G0[l][n][s] - G0[r][n][l] * G0[l][m][s];
    R[r][s][m][n] = v;
  }
  return R;
}

export function ricci(metrica, x, R = riemann(metrica, x)) {
  const Ric = zeros();
  for (let s = 0; s < 4; s++) for (let n = 0; n < 4; n++) {
    let v = 0;
    for (let r = 0; r < 4; r++) v += R[r][s][r][n];
    Ric[s][n] = v;
  }
  return Ric;
}

export function escalarRicci(metrica, x, R = riemann(metrica, x)) {
  const gi = inversa4(metricaEm(metrica, x)), Ric = ricci(metrica, x, R);
  let v = 0;
  for (let s = 0; s < 4; s++) for (let n = 0; n < 4; n++) v += gi[s][n] * Ric[s][n];
  return v;
}

/** Escalar de Kretschmann R_ρσμν R^ρσμν. */
export function kretschmann(metrica, x, R = riemann(metrica, x)) {
  const g = metricaEm(metrica, x), gi = inversa4(g);
  const I = [0, 1, 2, 3];
  const baixo = I.map((r) => I.map((s) => I.map((m) => I.map((n) => I.reduce((v, l) => v + g[r][l] * R[l][s][m][n], 0)))));
  // eleva σ, μ, ν um de cada vez
  let A = R;
  A = I.map((r) => I.map((s) => I.map((m) => I.map((n) => I.reduce((v, l) => v + gi[s][l] * A[r][l][m][n], 0)))));
  A = I.map((r) => I.map((s) => I.map((m) => I.map((n) => I.reduce((v, l) => v + gi[m][l] * A[r][s][l][n], 0)))));
  A = I.map((r) => I.map((s) => I.map((m) => I.map((n) => I.reduce((v, l) => v + gi[n][l] * A[r][s][m][l], 0)))));
  let K = 0;
  for (const r of I) for (const s of I) for (const m of I) for (const n of I) K += baixo[r][s][m][n] * A[r][s][m][n];
  return K;
}
