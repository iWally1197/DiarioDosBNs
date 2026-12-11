/* Diário dos BNs — grandezas exatas da métrica de Schwarzschild (corpo esférico, sem carga e sem rotação).

   Funções em SI (massa em kg, distâncias em m) e, no fim, funções em unidades geométricas (M = 1).
   Referências: Schutz, "A First Course in General Relativity", cap. 11; Carroll, "Spacetime and Geometry", cap. 5;
   Synge (1966) para o tamanho angular da sombra; Flamm (1916) para a superfície embutida.
   Validade: exterior do corpo (vácuo). O interior de estrelas só aparece na superfície embutida, com o modelo de
   densidade uniforme (solução interior de Schwarzschild). */

import { K, exigirMassa, exigirPositivo } from './constantes.js';

export const raioSchwarzschild = (M) => { exigirMassa(M); return 2 * K.G * M / (K.c * K.c); };
export const raioEsferaFotons = (M) => 1.5 * raioSchwarzschild(M);
export const raioISCO = (M) => 3 * raioSchwarzschild(M);
export const raioOrbitaLigadaMarginal = (M) => 2 * raioSchwarzschild(M);
/** Parâmetro de impacto crítico dos fótons, 3√3 GM/c²: também o raio da sombra vista de muito longe. */
export const parametroImpactoCritico = (M) => 1.5 * Math.sqrt(3) * raioSchwarzschild(M);

function foraDoHorizonte(M, r) {
  exigirPositivo(r, 'A distância r');
  const rs = raioSchwarzschild(M);
  if (r <= rs) throw new RangeError('Esta grandeza só existe fora do horizonte de eventos (r > r_s).');
  return rs;
}

/** dτ/dt de um relógio parado em r (observador estático): √(1 − r_s/r). */
export function taxaRelogioEstatico(M, r) {
  const rs = foraDoHorizonte(M, r);
  return Math.sqrt(1 - rs / r);
}
/** dτ/dt de um relógio em órbita circular geodésica em r: √(1 − 3GM/(c²r)); exige r > 3GM/c². */
export function taxaRelogioCircular(M, r) {
  const rs = foraDoHorizonte(M, r);
  if (r <= 1.5 * rs) throw new RangeError('Não há órbita circular para partículas com massa em r ≤ 3GM/c² (esfera de fótons).');
  return Math.sqrt(1 - 1.5 * rs / r);
}
/** Velocidade de uma órbita circular medida por um observador estático no mesmo lugar, em unidades de c. */
export function velocidadeLocalCircular(M, r) {
  const rs = foraDoHorizonte(M, r);
  if (r <= 1.5 * rs) throw new RangeError('Não há órbita circular para partículas com massa em r ≤ 3GM/c².');
  return Math.sqrt(0.5 * rs / (r - rs));
}
/** Desvio para o vermelho gravitacional de luz emitida por fonte estática em r e recebida muito longe. */
export function desvioVermelho(M, r) { return 1 / taxaRelogioEstatico(M, r) - 1; }

/** Escalar de Kretschmann no exterior: 48G²M²/(c⁴r⁶) = 12 r_s²/r⁶ (m⁻⁴). */
export function kretschmannSchwarzschild(M, r) {
  exigirPositivo(r, 'A distância r');
  const rs = raioSchwarzschild(M);
  return 12 * rs * rs / r ** 6;
}
/** Acelerações de maré sobre um objeto de comprimento L (observador estático ou em queda radial):
    estica na direção radial (+2GM L/r³) e comprime nas transversais (−GM L/r³). */
export function mare(M, r, L) {
  exigirMassa(M); exigirPositivo(r, 'A distância r');
  const k = K.G * M * L / r ** 3;
  return { radial: 2 * k, transversal: -k };
}

/** Raio angular da sombra (rad) visto por um observador estático em rObs (Synge 1966). */
export function raioAngularSombra(M, rObs) {
  const rs = foraDoHorizonte(M, rObs);
  const s = (parametroImpactoCritico(M) / rObs) * Math.sqrt(1 - rs / rObs);
  const a = Math.asin(Math.min(1, s));
  return rObs >= 1.5 * rs ? a : Math.PI - a;
}

/**
 * Altura da superfície embutida (paraboloide de Flamm) da seção equatorial espacial, em metros.
 * Exterior: z(r) = 2√(r_s(r − r_s)). Interior de densidade uniforme (raio R > r_s): calota esférica de raio
 * √(R³/r_s), que se une ao exterior em r = R com a mesma inclinação. Para um buraco negro (R ≤ r_s) só existe
 * fora do horizonte. Só a diferença de alturas tem significado; a superfície é uma ferramenta de visualização
 * da geometria do espaço (não do espaço-tempo inteiro).
 */
export function alturaFlamm(M, R, r) {
  if (!(Number.isFinite(r) && r >= 0)) throw new RangeError(`A distância r precisa ser um número maior ou igual a zero (recebido: ${r}).`);
  const rs = raioSchwarzschild(M);
  const ext = (x) => 2 * Math.sqrt(rs * (x - rs));
  if (R <= rs) {
    if (r < rs) throw new RangeError('A superfície embutida do buraco negro só existe fora do horizonte.');
    return ext(r);
  }
  if (r >= R) return ext(r);
  const A = Math.sqrt(R ** 3 / rs);
  return ext(R) - A * (Math.sqrt(1 - rs * r * r / R ** 3) - Math.sqrt(1 - rs / R));
}

/* ---------- unidades geométricas (G = c = M = 1) ---------- */

/** Potencial efetivo de uma partícula com massa: E² = (dr/dτ)² + V(r), V = (1 − 2/r)(1 + L²/r²). */
export const potencialEfetivo = (L, r) => (1 - 2 / r) * (1 + L * L / (r * r));
/** Potencial efetivo dos fótons: 1/b² = (dr/dλ)²/L² + W(r), W = (1 − 2/r)/r². Máximo 1/27 em r = 3. */
export const potencialEfetivoFoton = (r) => (1 - 2 / r) / (r * r);
/** Energia e momento angular por unidade de massa, e Ω = dφ/dt, de órbitas circulares geodésicas (r > 3). */
export function orbitaCircular(r) {
  if (!(r > 3)) throw new RangeError('Órbitas circulares de partículas com massa exigem r > 3GM/c².');
  const k = Math.sqrt(1 - 3 / r);
  return { E: (1 - 2 / r) / k, L: Math.sqrt(r) / k, Omega: r ** -1.5, estavel: r >= 6 };
}

/* ---------- queda radial a partir do repouso (unidades geométricas, M = 1) ----------
   Parametrização da cicloide: r = (r0/2)(1 + cos η), 0 ≤ η ≤ π.
   Tempo próprio (o relógio de quem cai):  τ = √(r0³/8)·(η + sen η)  — a mesma expressão do tempo de Newton.
   Tempo de quem espera muito longe (Misner, Thorne & Wheeler, "Gravitation", eq. 31.10):
     t = 2·ln| (√(r0/2 − 1) + tan(η/2)) / (√(r0/2 − 1) − tan(η/2)) | + 2√(r0/2 − 1)·[η + (r0/4)(η + sen η)]
   que cresce sem limite quando r → 2M: de longe, a queda nunca termina; para quem cai, ela dura um tempo finito. */
const etaQueda = (r0, r) => Math.acos(Math.max(-1, Math.min(1, 2 * r / r0 - 1)));

export function tempoProprioQuedaRadial(r0, r) {
  if (!(r0 > 2)) throw new RangeError('A queda precisa começar fora do horizonte (r0 > 2M).');
  if (!(r >= 0 && r <= r0)) throw new RangeError('É preciso 0 ≤ r ≤ r0.');
  const eta = etaQueda(r0, r);
  return Math.sqrt(r0 ** 3 / 8) * (eta + Math.sin(eta));
}

export function tempoCoordenadoQuedaRadial(r0, r) {
  if (!(r0 > 2)) throw new RangeError('A queda precisa começar fora do horizonte (r0 > 2M).');
  if (!(r > 2 && r <= r0)) throw new RangeError('O tempo de quem está longe só é finito fora do horizonte: é preciso 2M < r ≤ r0.');
  const eta = etaQueda(r0, r), q = Math.sqrt(r0 / 2 - 1), tg = Math.tan(eta / 2);
  return 2 * Math.log(Math.abs((q + tg) / (q - tg))) + 2 * q * (eta + (r0 / 4) * (eta + Math.sin(eta)));
}
