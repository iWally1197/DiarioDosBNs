/* Diário dos BNs — resultados exatos e de campo fraco para órbitas e luz em Schwarzschild.

   Servem de referência independente para o integrador de geodésicas e de números para o painel.
   Em unidades geométricas (u = M/r), a órbita obedece a (du/dφ)² = 2u³ − u² + (2/L²)u + (E² − 1)/L² (partículas)
   e (du/dφ)² = 2u³ − u² + 1/b² (fótons). Referências: Chandrasekhar, "The Mathematical Theory of Black Holes",
   §19–20; Weinberg, "Gravitation and Cosmology", §8.5–8.6; Darwin (1959) para a precessão exata. */

import { K, comprimentoGeometrico, exigirMassa, exigirPositivo } from './constantes.js';

/** Integral elíptica completa de 1ª espécie K(k), pela média aritmético-geométrica. */
export function elipticaK(k) {
  if (!(k >= 0 && k < 1)) throw new RangeError('O módulo k precisa ficar em [0, 1).');
  let a = 1, b = Math.sqrt(1 - k * k);
  for (let i = 0; i < 40 && Math.abs(a - b) > 1e-16 * a; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  return Math.PI / (2 * a);
}

/** Órbita ligada com periastro rp e apoastro ra (em M): constantes E e L e as raízes u1 ≤ u2 ≤ u3 da cúbica. */
export function orbitaLigada(rp, ra) {
  if (!(rp > 0 && ra >= rp)) throw new RangeError('É preciso 0 < periastro ≤ apoastro.');
  const u1 = 1 / ra, u2 = 1 / rp, u3 = 0.5 - u1 - u2;
  if (!(u3 > u2)) throw new RangeError('Não existe órbita ligada estável com esse periastro: a partícula cairia no buraco negro.');
  const L2 = 1 / (u1 * u2 + u1 * u3 + u2 * u3);
  return { E: Math.sqrt(1 - 2 * u1 * u2 * u3 * L2), L: Math.sqrt(L2), u1, u2, u3 };
}

/** Avanço do periastro por volta (rad), exato em Schwarzschild: 4K(k)/√(2(u3 − u1)) − 2π, k² = (u2 − u1)/(u3 − u1). */
export function precessaoExataGeom(rp, ra) {
  const { u1, u2, u3 } = orbitaLigada(rp, ra);
  return 4 * elipticaK(Math.sqrt((u2 - u1) / (u3 - u1))) / Math.sqrt(2 * (u3 - u1)) - 2 * Math.PI;
}
/** Mesma grandeza em SI: massa (kg), periastro e apoastro (m). */
export function precessaoExata(M, rp, ra) {
  const m = comprimentoGeometrico(M);
  return precessaoExataGeom(rp / m, ra / m);
}
/** Aproximação de campo fraco (Einstein 1915): Δφ = 6πGM/(c²a(1 − e²)) por volta. */
export function precessaoCampoFraco(M, a, e) {
  exigirMassa(M); exigirPositivo(a, 'O semieixo maior');
  if (!(e >= 0 && e < 1)) throw new RangeError('A excentricidade de uma órbita fechada fica em [0, 1).');
  return 6 * Math.PI * K.G * M / (K.c * K.c * a * (1 - e * e));
}

/* Simpson adaptativo. */
function simpson(f, a, b, tol) {
  const s = (a, b, fa, fm, fb) => (b - a) / 6 * (fa + 4 * fm + fb);
  const rec = (a, b, fa, fm, fb, todo, tol, prof) => {
    const m = (a + b) / 2, lm = (a + m) / 2, rm = (m + b) / 2, flm = f(lm), frm = f(rm);
    const esq = s(a, m, fa, flm, fm), dir = s(m, b, fm, frm, fb);
    if (prof > 50 || Math.abs(esq + dir - todo) <= 15 * tol) return esq + dir + (esq + dir - todo) / 15;
    return rec(a, m, fa, flm, fm, esq, tol / 2, prof + 1) + rec(m, b, fm, frm, fb, dir, tol / 2, prof + 1);
  };
  const fa = f(a), fb = f(b), fm = f((a + b) / 2);
  return rec(a, b, fa, fm, fb, s(a, b, fa, fm, fb), tol, 0);
}

/** Ponto de máxima aproximação de um fóton com parâmetro de impacto b (em M): u0 = M/r0, menor raiz de 2u³ − u² + 1/b². */
export function aproximacaoMaximaFoton(b) {
  if (!(b > 3 * Math.sqrt(3))) throw new RangeError('Com b ≤ 3√3 M o fóton é capturado: não há ponto de máxima aproximação.');
  let lo = 0, hi = 1 / 3;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (2 * m ** 3 - m * m + 1 / (b * b) > 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** Ângulo varrido por um fóton entre o ponto de máxima aproximação e o raio rFinal (M). */
export function anguloVarridoFoton(b, rFinal = Infinity) {
  const u0 = aproximacaoMaximaFoton(b), uf = rFinal === Infinity ? 0 : 1 / rFinal;
  if (!(uf < u0)) throw new RangeError('rFinal precisa ficar fora do ponto de máxima aproximação.');
  // u = u0 − s²; P(u) = (u0 − u)·Q(u), Q(u) = −(2u² + (2u0 − 1)u + 2u0² − u0): integrando suave em s
  const Q = (u) => -(2 * u * u + (2 * u0 - 1) * u + 2 * u0 * u0 - u0);
  return simpson((s) => 2 / Math.sqrt(Q(u0 - s * s)), 0, Math.sqrt(u0 - uf), 1e-14);
}
/** Desvio total da luz (rad), exato em Schwarzschild, para parâmetro de impacto b (M). */
export const desvioLuzExatoGeom = (b) => 2 * anguloVarridoFoton(b) - Math.PI;
export function desvioLuzExato(M, b) { return desvioLuzExatoGeom(b / comprimentoGeometrico(M)); }
/** Campo fraco (Einstein 1915): α = 4GM/(c²b). */
export function desvioLuzCampoFraco(M, b) {
  exigirMassa(M); exigirPositivo(b, 'O parâmetro de impacto');
  return 4 * K.G * M / (K.c * K.c * b);
}

/* ---------- medidas feitas sobre trajetórias calculadas (Etapa 3) ---------- */

/** Velocidade (fração de c) medida por um observador estático no periastro de uma órbita ligada de Schwarzschild
    (rp e ra em M): v = L·√(1 − 2/rp) / (rp·E). Com rp = ra é a velocidade local da órbita circular, 1/√(r − 2). */
export function velocidadeLocalPeriastro(rp, ra) {
  const { E, L } = orbitaLigada(rp, ra);
  return L * Math.sqrt(1 - 2 / rp) / (rp * E);
}

/** Elipse de Kepler (Newton) com periastro rp e apoastro ra, foco na origem e periastro no eixo +x.
    r(φ) = p/(1 + e·cos φ), com e = (ra − rp)/(ra + rp) e p = 2·rp·ra/(rp + ra). Devolve n pontos [x, y]. */
export function conicaNewtoniana(rp, ra, n = 256) {
  if (!(rp > 0 && ra >= rp)) throw new RangeError('É preciso 0 < periastro ≤ apoastro.');
  const e = (ra - rp) / (ra + rp), p = 2 * rp * ra / (rp + ra);
  return Array.from({ length: n }, (_, i) => {
    const fi = 2 * Math.PI * i / n, r = p / (1 + e * Math.cos(fi));
    return [r * Math.cos(fi), r * Math.sin(fi)];
  });
}

/** Azimute acumulado (rad) ao longo de pontos [x, y, …] no plano xy, sem os saltos de 2π de atan2.
    Pressupõe pontos próximos (menos de meia volta entre dois seguidos). */
export function azimuteAcumulado(pontos) {
  const fi = new Float64Array(pontos.length);
  let ant = 0;
  for (let i = 0; i < pontos.length; i++) {
    const a = Math.atan2(pontos[i][1], pontos[i][0]);
    if (i === 0) { fi[0] = a; ant = a; continue; }
    let d = a - ant;
    d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
    fi[i] = fi[i - 1] + d; ant = a;
  }
  return fi;
}

/** Leva um ângulo de atan2 (em (−π, π]) para a volta certa, usando um azimute acumulado próximo como guia. */
export const desenrolarAngulo = (fi, guia) => fi + 2 * Math.PI * Math.round((guia - fi) / (2 * Math.PI));

/** Avanço do periastro por volta (rad) a partir dos azimutes acumulados de periastros sucessivos:
    |φ_último − φ_primeiro|/(n − 1) − 2π. Vale para órbitas diretas e retrógradas. null com menos de dois periastros. */
export function precessaoPorVolta(fis) {
  if (!fis || fis.length < 2) return null;
  return Math.abs(fis[fis.length - 1] - fis[0]) / (fis.length - 1) - 2 * Math.PI;
}

/** Mudança total da direção do movimento (rad) ao longo de uma trajetória no plano xy: soma dos ângulos entre
    segmentos sucessivos (conta voltas inteiras, ao contrário do ângulo entre a direção inicial e a final). */
export function desvioAcumulado(pontos) {
  let total = 0, psiAnt = null;
  for (let i = 1; i < pontos.length; i++) {
    const dx = pontos[i][0] - pontos[i - 1][0], dy = pontos[i][1] - pontos[i - 1][1];
    if (dx === 0 && dy === 0) continue;
    const psi = Math.atan2(dy, dx);
    if (psiAnt !== null) { let d = psi - psiAnt; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); total += d; }
    psiAnt = psi;
  }
  return Math.abs(total);
}
