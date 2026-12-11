/* Diário dos BNs — instrumento "desvio da luz": mede o desvio em geodésicas nulas calculadas e compara com a
   quadratura exata de Schwarzschild, com o campo fraco de Einstein (4GM/(c²b)) e com a conta "newtoniana" de uma
   partícula que viaja à velocidade da luz (2GM/(c²b), Soldner 1801). Unidades geométricas: b em GM/c².
   A medida usa fótons vindos de muito longe (r = 10⁴ M) e soma o giro da direção ao longo do caminho. */

import { kerrSchild } from '../fisica/metricas.js';
import { estadoInicialEstatico, integrarGeodesica, constantes } from '../fisica/geodesicas.js';
import { desvioAcumulado, desvioLuzExatoGeom } from '../fisica/orbitas.js';

export const B_CRITICO = 3 * Math.sqrt(3);

/** Desvio medido (rad) de um fóton com parâmetro de impacto b (em M). lado = +1 passa por cima, −1 por baixo. */
export function medirDesvio(b, { chi = 0, r0 = 1e4, lado = 1 } = {}) {
  if (!(b > 0 && b < r0)) throw new RangeError('O parâmetro de impacto precisa ser positivo e menor que a distância inicial.');
  const m = kerrSchild(chi), X = Math.sqrt(r0 * r0 - b * b);
  const est = estadoInicialEstatico(m, [0, -X, lado * b, 0], [1, 0, 0], 'nula');
  const c = constantes(m, est.x, est.u);
  const res = integrarGeodesica(m, est, { rMax: r0 * 1.0001, tol: 1e-11, maxPassos: 1e5, lambdaMax: 1e7 });
  return { b, bEfetivo: Math.abs(c.Lz / c.E), fim: res.fim, alfa: res.fim === 'escapou' ? desvioAcumulado(res.pontos.map((p) => [p.x[1], p.x[2]])) : null };
}

/** Curvas de referência α(b), com b espaçado em escala logarítmica entre bMin e bMax (M). */
export function curvasDesvio(bMin, bMax, n = 160) {
  const b = new Float64Array(n), exata = new Float64Array(n), fraco = new Float64Array(n), newton = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const v = bMin * (bMax / bMin) ** (i / (n - 1));
    b[i] = v; exata[i] = v > B_CRITICO * 1.0000001 ? desvioLuzExatoGeom(v) : NaN; fraco[i] = 4 / v; newton[i] = 2 / v;
  }
  return { b, exata, fraco, newton };
}
