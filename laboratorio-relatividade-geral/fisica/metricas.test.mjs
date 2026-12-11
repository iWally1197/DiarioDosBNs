import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  schwarzschildEsferica, kerrBL, kerrSchild, christoffel, ricci, escalarRicci, kretschmann, riemann,
  metricaEm, determinante4, cartesianasKS, gradRaioKS, raioKS, aceleracaoGeodesica
} from './metricas.js';

const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''}: ${a} ≠ ${b} (tol ${tol})`);
// Kretschmann de Kerr (forma fechada; ex.: Henry, ApJ 535, 350 (2000)), M = 1
const KKerr = (a, r, th) => {
  const x = a * a * Math.cos(th) ** 2;
  return 48 * (r ** 6 - 15 * r ** 4 * x + 15 * r * r * x * x - x ** 3) / (r * r + x) ** 6;
};

test('Christoffel de Schwarzschild = valores dos livros (Carroll, eq. 5.15)', () => {
  const M = 1, r = 7.3, th = 1.1;
  const G = christoffel(schwarzschildEsferica(M), [0, r, th, 0.4]);
  const esperado = {
    '0,0,1': M / (r * (r - 2 * M)),
    '1,0,0': M * (r - 2 * M) / r ** 3,
    '1,1,1': -M / (r * (r - 2 * M)),
    '1,2,2': -(r - 2 * M),
    '1,3,3': -(r - 2 * M) * Math.sin(th) ** 2,
    '2,1,2': 1 / r,
    '2,3,3': -Math.sin(th) * Math.cos(th),
    '3,1,3': 1 / r,
    '3,2,3': Math.cos(th) / Math.sin(th)
  };
  for (let m = 0; m < 4; m++) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
    const chave = [m, Math.min(a, b), Math.max(a, b)].join(',');
    perto(G[m][a][b], esperado[chave] ?? 0, 1e-13, `Γ^${m}_${a}${b}`);
  }
});

test('vácuo: Ricci nulo e Kretschmann = 48M²/r⁶ em Schwarzschild', () => {
  const m = schwarzschildEsferica(1), x = [0, 5.5, 0.8, 0.3];
  const R = riemann(m, x);
  const Ric = ricci(m, x, R);
  for (const l of Ric) for (const v of l) perto(v, 0, 1e-9, 'R_μν');
  perto(escalarRicci(m, x, R), 0, 1e-9, 'R');
  perto(kretschmann(m, x, R) / (48 / 5.5 ** 6), 1, 1e-8, 'K');
});

test('Kerr em Boyer–Lindquist: Ricci nulo e Kretschmann = forma fechada', () => {
  for (const [a, r, th] of [[0.6, 4.2, 0.7], [0.95, 3.1, 1.3], [0.3, 12, 0.2]]) {
    const m = kerrBL(a), x = [0, r, th, 1.0];
    const R = riemann(m, x);
    for (const l of ricci(m, x, R)) for (const v of l) perto(v, 0, 1e-8, `R_μν a=${a}`);
    perto(kretschmann(m, x, R) / KKerr(a, r, th), 1, 1e-7, `K a=${a}`);
  }
});

test('Kerr–Schild: det g = −1, Ricci nulo, Kretschmann e g_tt iguais aos de Boyer–Lindquist no mesmo ponto', () => {
  for (const [a, r, th, ph] of [[0, 6, 1.0, 0.5], [0.7, 4.5, 0.6, 2.0], [0.99, 2.5, 1.4, -1.0]]) {
    const ks = kerrSchild(a), [x, y, z] = cartesianasKS(a, r, th, ph), X = [0, x, y, z];
    perto(raioKS(a, x, y, z), r, 1e-12, 'r recuperado');
    const g = metricaEm(ks, X);
    perto(determinante4(g), -1, 1e-12, 'det g');
    const Sigma = r * r + a * a * Math.cos(th) ** 2;
    perto(g[0][0], -(1 - 2 * r / Sigma), 1e-12, 'g_tt (norma do vetor de Killing ∂t)');
    const R = riemann(ks, X);
    for (const l of ricci(ks, X, R)) for (const v of l) perto(v, 0, 1e-8, `Ricci KS a=${a}`);
    perto(kretschmann(ks, X, R) / KKerr(a, r, th), 1, 1e-7, `K KS a=${a}`);
  }
});

test('Kerr–Schild com a = 0 é Eddington–Finkelstein entrante; gradiente de r confere', () => {
  const g = metricaEm(kerrSchild(0), [0, 3, 4, 0]); // r = 5
  perto(g[0][0], -(1 - 2 / 5), 1e-15);
  perto(g[0][1], (2 / 5) * (3 / 5), 1e-15, 'g_tx = f·n_x');
  const a = 0.8, p = [1.2, -2.1, 0.9], h = 1e-6;
  const { grad } = gradRaioKS(a, ...p);
  for (let i = 0; i < 3; i++) {
    const q1 = p.slice(), q2 = p.slice(); q1[i] += h; q2[i] -= h;
    perto(grad[i], (raioKS(a, ...q1) - raioKS(a, ...q2)) / (2 * h), 1e-8, `∂r/∂x${i}`);
  }
});

test('aceleração geodésica = −Γ u u', () => {
  const m = kerrBL(0.5), x = [0, 6, 1.2, 0.4], u = [1.3, 0.2, 0.05, 0.08];
  const G = christoffel(m, x), acc = aceleracaoGeodesica(m, x, u);
  for (let k = 0; k < 4; k++) {
    let v = 0;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) v -= G[k][a][b] * u[a] * u[b];
    perto(acc[k], v, 1e-14);
  }
});

test('spin fora da faixa física é recusado', () => {
  assert.throws(() => kerrBL(1), RangeError);
  assert.throws(() => kerrSchild(-1.2), RangeError);
});
