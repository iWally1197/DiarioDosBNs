/* Diário dos BNs — lente gravitacional por uma massa pontual (aproximação de lente delgada, campo fraco).

   Hipóteses: a luz passa longe da massa (desvio α = 4GM/(c²b) pequeno), todo o desvio acontece no plano da lente,
   distâncias em espaço plano (sem expansão do universo): D_LS = D_S − D_L.
   Equação da lente (ângulos no céu do observador): β = θ − θ_E²/θ, com o raio de Einstein
       θ_E = √( (4GM/c²) · D_LS / (D_L · D_S) ).
   Referências: Schneider, Ehlers & Falco, "Gravitational Lenses" (1992); Paczyński, ApJ 304, 1 (1986). */

import { K, exigirMassa } from './constantes.js';

export function raioEinstein(M, DL, DS) {
  exigirMassa(M);
  if (!(DL > 0 && DS > DL)) throw new RangeError('É preciso 0 < distância da lente < distância da fonte.');
  return Math.sqrt(4 * K.G * M / (K.c * K.c) * (DS - DL) / (DL * DS));
}

/** Posições das duas imagens (rad, ao longo da direção da fonte; a de sinal negativo fica do outro lado da lente). */
export function posicoesImagens(beta, thetaE) {
  const d = Math.sqrt(beta * beta + 4 * thetaE * thetaE);
  return { mais: (beta + d) / 2, menos: (beta - d) / 2 };
}

/** Ampliações das imagens (valor absoluto) para u = β/θ_E > 0 (Paczyński 1986). */
export function ampliacoes(u) {
  if (!(u > 0)) throw new RangeError('Com a fonte exatamente atrás da lente (u = 0) a imagem é um anel de Einstein e a ampliação de uma fonte pontual diverge.');
  const s = Math.sqrt(u * u + 4), base = (u * u + 2) / (2 * u * s);
  return { mais: base + 0.5, menos: base - 0.5, total: 2 * base };
}

/** Mapa da lente: direção observada θ (vetor 2D, rad) → direção verdadeira da fonte β. */
export function mapaLente(theta, thetaE) {
  const t2 = theta[0] * theta[0] + theta[1] * theta[1];
  if (t2 === 0) return [0, 0];
  const k = thetaE * thetaE / t2;
  return [theta[0] * (1 - k), theta[1] * (1 - k)];
}

/**
 * Geometria completa de uma lente pontual: { thetaE (rad), RE (m) = θ_E·D_L, u = β/θ_E, imagens (rad), ampliacoes }.
 * beta em rad (≥ 0). Com β = 0 a fonte pontual vira um anel: as ampliações não são finitas (ampliacoes = null).
 */
export function geometriaLente({ M, DL, DS, beta = 0 }) {
  const thetaE = raioEinstein(M, DL, DS);
  if (!(Number.isFinite(beta) && beta >= 0)) throw new RangeError('O ângulo da fonte β precisa ser um número ≥ 0.');
  const u = beta / thetaE;
  return { thetaE, RE: thetaE * DL, u, imagens: posicoesImagens(beta, thetaE), ampliacoes: u > 0 ? ampliacoes(u) : null };
}

/** Menor distância (m) atrás de um corpo de raio R em que a sua lente junta luz vinda de muito longe (o anel de
    Einstein fica fora do corpo): d = R²c²/(4GM). Para o Sol, cerca de 550 UA. */
export function distanciaFocalMinima(M, R) {
  exigirMassa(M);
  if (!(Number.isFinite(R) && R > 0)) throw new RangeError('O raio precisa ser positivo.');
  return R * R * K.c * K.c / (4 * K.G * M);
}
