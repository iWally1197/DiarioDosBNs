/* Diário dos BNs — campo gravitacional de vários corpos (campo fraco) e grandezas para a malha do espaço-tempo.

   - Potencial Φ e campo g = −∇Φ newtonianos. Dentro de um corpo de raio R, modelo de esfera de densidade uniforme
     (Φ = −GM(3R² − r²)/(2R³)): nada de "amaciamento" arbitrário perto do centro.
   - Φ/c² é a parte temporal da métrica em campo fraco: g_tt ≈ −(1 + 2Φ/c²). É o que governa órbitas lentas.
   - Tensor de maré T_ij = −∂_i∂_jΦ: em campo fraco, é a componente R^i_0j0 do tensor de Riemann (vezes −c²);
     é a "curvatura calculada" que o construtor pode mostrar com vários corpos (aproximação, avisada).
   - Profundidade da superfície embutida: exata (Flamm) para um corpo; para vários, soma dos perfis individuais
     — uma ANALOGIA VISUAL, não uma solução das equações de Einstein (campo `exata` = false). */

import { K } from './constantes.js';
import { alturaFlamm, raioSchwarzschild } from './schwarzschild.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Raio usado para o interior: o raio físico, nunca menor que o horizonte. */
const raioEfetivo = (B) => Math.max(B.R ?? 0, raioSchwarzschild(B.m));

export function potencial(corpos, p, { G = K.G } = {}) {
  let Phi = 0;
  for (const B of corpos) {
    const r = Math.hypot(...sub(p, B.x)), R = raioEfetivo(B);
    Phi += r >= R ? -G * B.m / r : -G * B.m * (3 * R * R - r * r) / (2 * R ** 3);
  }
  return Phi;
}

export function campo(corpos, p, { G = K.G } = {}) {
  const g = [0, 0, 0];
  for (const B of corpos) {
    const d = sub(p, B.x), r = Math.hypot(...d), R = raioEfetivo(B);
    const k = r >= R ? -G * B.m / r ** 3 : -G * B.m / R ** 3;
    for (let i = 0; i < 3; i++) g[i] += k * d[i];
  }
  return g;
}

/** Tensor de maré T_ij = −∂_i∂_jΦ (s⁻²): aceleração relativa = T · separação. */
export function tensorMare(corpos, p, { G = K.G } = {}) {
  const T = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const B of corpos) {
    const d = sub(p, B.x), r = Math.hypot(...d), R = raioEfetivo(B);
    if (r >= R) {
      const k = G * B.m / r ** 3;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) T[i][j] += k * (3 * d[i] * d[j] / (r * r) - (i === j ? 1 : 0));
    } else {
      for (let i = 0; i < 3; i++) T[i][i] -= G * B.m / R ** 3;
    }
  }
  return T;
}

/** Autovalores de uma matriz simétrica 3×3 (Jacobi), em ordem decrescente. */
export function autovaloresSimetrica(A) {
  const a = A.map((l) => l.slice());
  for (let it = 0; it < 50; it++) {
    let p = 0, q = 1;
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) if (Math.abs(a[i][j]) > Math.abs(a[p][q])) { p = i; q = j; }
    if (Math.abs(a[p][q]) < 1e-300 + 1e-15 * (Math.abs(a[p][p]) + Math.abs(a[q][q]))) break;
    const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]), c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
  }
  return [a[0][0], a[1][1], a[2][2]].sort((x, y) => y - x);
}

/**
 * Profundidade da superfície embutida no ponto p (m), medida a partir da borda da malha (rBorda, m):
 * soma de [z(rBorda) − z(r)] de cada corpo, com z de Flamm. exata = true só quando há um único corpo.
 * Dentro do horizonte de um buraco negro a superfície não existe: devolve a profundidade no horizonte.
 */
export function profundidadeEmbutida(corpos, p, rBorda) {
  let prof = 0;
  for (const B of corpos) {
    const rs = raioSchwarzschild(B.m), R = B.R ?? 0;
    const r = Math.max(Math.hypot(...sub(p, B.x)), R <= rs ? rs : 0);
    prof += alturaFlamm(B.m, R, Math.max(rBorda, r)) - alturaFlamm(B.m, R, r);
  }
  return { profundidade: prof, exata: corpos.length === 1 };
}

/**
 * Limite de Roche (m): abaixo dessa distância as marés de um corpo de massa M despedaçam um satélite de massa m e
 * raio Rsat que se mantém unido só pela própria gravidade. d = k·Rsat·(M/m)^{1/3}, com k ≈ 2,44 para um satélite
 * fluido (Roche, 1849) e k ≈ 1,26 para um satélite rígido. Estimativa de ordem de grandeza: ignora rotação,
 * resistência do material e forma do satélite.
 */
export function limiteRoche(M, m, Rsat, tipo = 'fluido') {
  for (const [v, n] of [[M, 'massa do corpo central'], [m, 'massa do satélite'], [Rsat, 'raio do satélite']]) {
    if (!(Number.isFinite(v) && v > 0)) throw new RangeError(`A ${n} precisa ser um número positivo.`);
  }
  const k = { fluido: 2.44, rigido: 1.26 }[tipo];
  if (!k) throw new RangeError('O satélite é "fluido" ou "rigido".');
  return k * Rsat * Math.cbrt(M / m);
}
