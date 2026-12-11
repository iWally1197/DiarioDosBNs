/* Diário dos BNs — grandezas exatas da métrica de Kerr (buraco negro em rotação, sem carga).

   Unidades geométricas: M = 1, χ = a/M = cJ/(GM²) com |χ| < 1. Coordenadas de Boyer–Lindquist (r, θ).
   Referências: Bardeen, Press & Teukolsky, ApJ 178, 347 (1972) — órbitas de fótons e ISCO;
   Bardeen (1973), "Timelike and null geodesics in the Kerr metric" — silhueta da sombra;
   Visser (2007, arXiv:0706.0622) — horizontes, ergosfera e arrasto de referenciais.
   Superfícies são descritas pelo raio de Boyer–Lindquist; desenhá-las como esferas é uma convenção de desenho. */

import { comprimentoGeometrico } from './constantes.js';

export function exigirChi(chi) {
  if (!(Number.isFinite(chi) && Math.abs(chi) < 1)) throw new RangeError(`O spin adimensional χ precisa ficar entre −1 e 1, sem chegar a ±1 (recebido: ${chi}).`);
}
const sinal = (sentido) => {
  if (sentido === 'progrado') return 1;
  if (sentido === 'retrogrado') return -1;
  throw new RangeError('O sentido da órbita deve ser "progrado" ou "retrogrado".');
};

export function horizontes(chi) {
  exigirChi(chi);
  const d = Math.sqrt(1 - chi * chi);
  return { externo: 1 + d, interno: 1 - d };
}
/** Limite estático (borda externa da ergosfera): r = 1 + √(1 − χ²cos²θ). */
export function raioErgosfera(chi, theta) {
  exigirChi(chi);
  return 1 + Math.sqrt(1 - chi * chi * Math.cos(theta) ** 2);
}
/** Órbita circular de fótons no plano equatorial: r = 2{1 + cos[(2/3) arccos(∓|χ|)]}.
    "progrado" = no mesmo sentido da rotação do buraco negro. */
export function raioFotonEquatorial(chi, sentido = 'progrado') {
  exigirChi(chi);
  return 2 * (1 + Math.cos((2 / 3) * Math.acos(-sinal(sentido) * Math.abs(chi))));
}
/** Órbita circular estável mais interna (ISCO) no plano equatorial (Bardeen, Press & Teukolsky 1972, eq. 2.21). */
export function raioISCOKerr(chi, sentido = 'progrado') {
  exigirChi(chi);
  const s = sinal(sentido), x = Math.abs(chi);
  const Z1 = 1 + Math.cbrt(1 - x * x) * (Math.cbrt(1 + x) + Math.cbrt(1 - x));
  const Z2 = Math.sqrt(3 * x * x + Z1 * Z1);
  return 3 + Z2 - s * Math.sqrt((3 - Z1) * (3 + Z1 + 2 * Z2));
}
/** Velocidade angular de arrasto ω = −g_tφ/g_φφ (observador de momento angular nulo). */
export function omegaArrasto(chi, r, theta) {
  exigirChi(chi);
  const s2 = Math.sin(theta) ** 2, Dl = r * r - 2 * r + chi * chi;
  return 2 * chi * r / ((r * r + chi * chi) ** 2 - chi * chi * Dl * s2);
}
/** Kretschmann de Kerr em forma fechada. */
export function kretschmannKerr(chi, r, theta) {
  exigirChi(chi);
  const x = chi * chi * Math.cos(theta) ** 2;
  return 48 * (r ** 6 - 15 * r ** 4 * x + 15 * r * r * x * x - x ** 3) / (r * r + x) ** 6;
}

/** Constantes (ξ = L/E, η = Q/E²) das órbitas esféricas de fótons de raio r (Bardeen 1973). */
export function constantesOrbitaFotons(chi, r) {
  return {
    xi: (r * r * (3 - r) - chi * chi * (r + 1)) / (chi * (r - 1)),
    eta: r ** 3 * (4 * chi * chi - r * (r - 3) ** 2) / (chi * chi * (r - 1) ** 2)
  };
}

/**
 * Silhueta da sombra vista de muito longe, com inclinação `incl` (rad, entre o eixo de rotação e a linha de visada).
 * Devolve pontos { alfa, beta } no plano do céu, em unidades de M (α positivo do lado retrógrado).
 */
export function silhuetaSombra(chi, incl, n = 360) {
  exigirChi(chi);
  if (!(incl > 0 && incl < Math.PI)) throw new RangeError('A inclinação deve ficar entre 0 e π, sem os polos exatos.');
  if (Math.abs(chi) < 1e-6) { // Schwarzschild: círculo de raio 3√3
    const R = 3 * Math.sqrt(3);
    return Array.from({ length: n }, (_, i) => { const t = 2 * Math.PI * i / n; return { alfa: R * Math.cos(t), beta: R * Math.sin(t) }; });
  }
  const r1 = raioFotonEquatorial(Math.abs(chi), 'progrado'), r2 = raioFotonEquatorial(Math.abs(chi), 'retrogrado');
  const cimaPts = [], baixoPts = [], m = Math.ceil(n / 2), si = Math.sin(incl), ci = Math.cos(incl);
  for (let i = 0; i <= m; i++) {
    const r = r1 + (r2 - r1) * (0.5 - 0.5 * Math.cos(Math.PI * i / m)); // mais pontos nas pontas
    const { xi, eta } = constantesOrbitaFotons(chi, r);
    const b2 = eta + chi * chi * ci * ci - xi * xi * (ci / si) ** 2;
    if (b2 < 0) continue;
    const alfa = -xi / si, beta = Math.sqrt(b2);
    cimaPts.push({ alfa, beta }); baixoPts.push({ alfa, beta: -beta });
  }
  return [...cimaPts, ...baixoPts.reverse()];
}

/** Os raios característicos em metros para uma massa M (kg) e spin χ. */
export function raiosKerrSI(M, chi) {
  const L = comprimentoGeometrico(M), h = horizontes(chi);
  return {
    horizonteExterno: h.externo * L, horizonteInterno: h.interno * L,
    ergosferaEquador: raioErgosfera(chi, Math.PI / 2) * L,
    fotonProgrado: raioFotonEquatorial(chi, 'progrado') * L, fotonRetrogrado: raioFotonEquatorial(chi, 'retrogrado') * L,
    iscoProgrado: raioISCOKerr(chi, 'progrado') * L, iscoRetrogrado: raioISCOKerr(chi, 'retrogrado') * L
  };
}
